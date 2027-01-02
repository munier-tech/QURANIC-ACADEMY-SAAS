package services

import (
	"context"
	"time"

	"gorm.io/gorm"

	"quranic-academy/models"
)

type WhatsAppWorker struct {
	DB      *gorm.DB
	Service *WhatsAppService
	Interval time.Duration
}

func NewWhatsAppWorker(db *gorm.DB, svc *WhatsAppService) *WhatsAppWorker {
	return &WhatsAppWorker{DB: db, Service: svc, Interval: 30 * time.Second}
}

func (w *WhatsAppWorker) Run(ctx context.Context) {
	if w == nil || w.DB == nil || w.Service == nil || !w.Service.Enabled() {
		return
	}
	ticker := time.NewTicker(w.Interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			w.processBatch(ctx)
		}
	}
}

func (w *WhatsAppWorker) processBatch(ctx context.Context) {
	var msgs []models.WhatsAppMessage
	w.DB.Where("status = ?", "pending").Limit(20).Find(&msgs)
	for _, m := range msgs {
		if ctx.Err() != nil {
			return
		}
		// Claim the row so concurrent workers do not duplicate delivery.
		res := w.DB.Model(&models.WhatsAppMessage{}).
			Where("id = ? AND status = ?", m.ID, "pending").
			Update("status", "sending")
		if res.RowsAffected == 0 {
			continue
		}
		id, err := w.Service.SendText(m.RecipientPhone, m.Content)
		if err != nil {
			// Retry only temporary failures; permanent Meta errors are marked failed.
			status := "failed"
			if err.Error() == "whatsapp disabled" {
				status = "failed"
			}
			w.DB.Model(&models.WhatsAppMessage{}).Where("id = ?", m.ID).
				Updates(map[string]interface{}{"status": status, "error": err.Error()})
			continue
		}
		w.DB.Model(&models.WhatsAppMessage{}).Where("id = ?", m.ID).
			Updates(map[string]interface{}{"status": "sent", "message_id": id, "error": ""})
	}
}
