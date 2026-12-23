package services

import (
	"crypto/tls"
	"fmt"
	"log"
	"net"
	"net/smtp"
	"strings"
	"time"

	"gorm.io/gorm"

	"quranic-academy/config"
	"quranic-academy/models"
)

// EmailSender delivers one message. Implementations: log (dev) and SMTP.
type EmailSender interface {
	Send(to, subject, body string) error
}

// LogSender is the dev/default sender: it records the message in the server
// log and reports success, so the outbox drains without an SMTP server.
// Production must set EMAIL_DRIVER=smtp.
type LogSender struct{}

func (LogSender) Send(to, subject, body string) error {
	log.Printf("[email:log] to=%s subject=%q body=%q", to, subject, strings.ReplaceAll(body, "\n", " | "))
	return nil
}

// SMTPSender sends via SMTP using only the standard library.
type SMTPSender struct {
	Host     string
	Port     string
	Username string
	Password string
	From     string
	UseTLS   bool
}

func (s SMTPSender) Send(to, subject, body string) error {
	if s.Host == "" {
		return fmt.Errorf("SMTP_HOST not configured")
	}
	addr := net.JoinHostPort(s.Host, s.Port)
	msg := strings.Join([]string{
		"From: " + s.From,
		"To: " + to,
		"Subject: " + subject,
		"MIME-Version: 1.0",
		"Content-Type: text/plain; charset=UTF-8",
		"",
		body,
	}, "\r\n")
	var auth smtp.Auth
	if s.Username != "" {
		auth = smtp.PlainAuth("", s.Username, s.Password, s.Host)
	}
	if s.UseTLS {
		conn, err := tls.Dial("tcp", addr, &tls.Config{ServerName: s.Host, MinVersion: tls.VersionTLS12})
		if err != nil {
			return err
		}
		client, err := smtp.NewClient(conn, s.Host)
		if err != nil {
			conn.Close()
			return err
		}
		defer client.Close()
		if auth != nil {
			if err := client.Auth(auth); err != nil {
				return err
			}
		}
		if err := client.Mail(s.From); err != nil {
			return err
		}
		if err := client.Rcpt(to); err != nil {
			return err
		}
		w, err := client.Data()
		if err != nil {
			return err
		}
		if _, err := w.Write([]byte(msg)); err != nil {
			return err
		}
		return w.Close()
	}
	return smtp.SendMail(addr, auth, s.From, []string{to}, []byte(msg))
}

// BuildSender selects the email sender from configuration.
func BuildSender(cfg config.Config) EmailSender {
	if strings.EqualFold(cfg.EmailDriver, "smtp") {
		return SMTPSender{Host: cfg.SMTPHost, Port: cfg.SMTPPort, Username: cfg.SMTPUsername, Password: cfg.SMTPPassword, From: cfg.SMTPFrom, UseTLS: cfg.SMTPUseTLS}
	}
	return LogSender{}
}

// NotificationService owns the transactional email outbox. Rows are enqueued
// inside the business transaction (registration, approval, rejection,
// suspension) so a later delivery failure can never leave provisioning in a
// partially-completed state; a background worker retries with backoff.
type NotificationService struct {
	DB          *gorm.DB
	Sender      EmailSender
	MaxAttempts int
}

func (s *NotificationService) maxAttempts() int {
	if s.MaxAttempts > 0 {
		return s.MaxAttempts
	}
	return 5
}

// EnqueueOn inserts an outbox row on the given DB handle (a transaction when
// called mid-business-operation, the plain DB otherwise). Safe to call on a
// nil service (notifications disabled in some tests/embeddings).
func (s *NotificationService) EnqueueOn(db *gorm.DB, to, event, subject, body string, userID, schoolID *uint) error {
	if s == nil || db == nil {
		return nil
	}
	to = strings.TrimSpace(to)
	if to == "" {
		return nil
	}
	row := models.OutboxEmail{ToEmail: to, Subject: subject, Body: body, Event: event, Status: models.OutboxPending, UserID: userID, SchoolID: schoolID}
	return db.Create(&row).Error
}

func (s *NotificationService) Enqueue(to, event, subject, body string, userID, schoolID *uint) error {
	if s == nil {
		return nil
	}
	return s.EnqueueOn(s.DB, to, event, subject, body, userID, schoolID)
}

// ProcessPending attempts delivery of due rows once each. Returns sent/failed counts.
func (s *NotificationService) ProcessPending(limit int) (int, int) {
	if s == nil || s.Sender == nil || s.DB == nil {
		return 0, 0
	}
	if limit <= 0 {
		limit = 20
	}
	now := time.Now()
	var rows []models.OutboxEmail
	s.DB.Where("status = ? AND (next_retry_at IS NULL OR next_retry_at <= ?)", models.OutboxPending, now).
		Order("id ASC").Limit(limit).Find(&rows)
	sent, failed := 0, 0
	for i := range rows {
		row := &rows[i]
		err := s.Sender.Send(row.ToEmail, row.Subject, row.Body)
		row.Attempts++
		if err == nil {
			row.Status = models.OutboxSent
			row.LastError = ""
			row.SentAt = &now
			row.NextRetryAt = nil
			sent++
		} else {
			row.LastError = err.Error()
			failed++
			if row.Attempts >= s.maxAttempts() {
				row.Status = models.OutboxFailed
				row.NextRetryAt = nil
			} else {
				row.Status = models.OutboxPending
				backoff := time.Duration(1<<row.Attempts) * time.Minute // 2m, 4m, 8m, 16m...
				next := now.Add(backoff)
				row.NextRetryAt = &next
			}
		}
		s.DB.Save(row)
	}
	return sent, failed
}

// StartWorker drains the outbox on an interval until stopped.
func (s *NotificationService) StartWorker(interval time.Duration, done <-chan struct{}) {
	if interval <= 0 {
		interval = 15 * time.Second
	}
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	// Drain once at startup (e.g. rows queued while the server was down).
	s.ProcessPending(50)
	for {
		select {
		case <-ticker.C:
			s.ProcessPending(20)
		case <-done:
			return
		}
	}
}

// ---- Message templates ------------------------------------------------------

func RegistrationReceivedEmail(name, school, reference string) (string, string) {
	subject := "Quranic Academy — application received"
	body := fmt.Sprintf("Salaam %s,\n\nYour Quranic Academy school application has been received.\nSchool: %s\nApplication reference: %s\nStatus: pending review by the platform team.\nYou can track your application with this reference after logging in.\n\nQuranic Academy", name, school, reference)
	return subject, body
}

func ApplicationApprovedEmail(name, school string) (string, string) {
	subject := "Quranic Academy — school approved"
	body := fmt.Sprintf("Salaam %s,\n\nYour school application has been approved.\nSchool: %s\nYour school dashboard is now active. Sign in with your account to manage your school.\n\nQuranic Academy", name, school)
	return subject, body
}

func ApplicationRejectedEmail(name, school, reason string) (string, string) {
	subject := "Quranic Academy — application decision"
	body := fmt.Sprintf("Salaam %s,\n\nThank you for applying to Quranic Academy.\nSchool: %s\nYour application was not approved at this time.\nReason: %s\nYou may contact the platform team if you wish to reapply after addressing this.\n\nQuranic Academy", name, school, reason)
	return subject, body
}

func SchoolSuspendedEmail(name, school string) (string, string) {
	subject := "Quranic Academy — school suspended"
	body := fmt.Sprintf("Salaam %s,\n\nYour school account on Quranic Academy has been suspended by the platform team.\nSchool: %s\nDashboard access is paused until the platform reactivates the school.\n\nQuranic Academy", name, school)
	return subject, body
}

func SchoolReactivatedEmail(name, school string) (string, string) {
	subject := "Quranic Academy — school reactivated"
	body := fmt.Sprintf("Salaam %s,\n\nYour school account on Quranic Academy has been reactivated.\nSchool: %s\nSign in to access your school dashboard again.\n\nQuranic Academy", name, school)
	return subject, body
}
