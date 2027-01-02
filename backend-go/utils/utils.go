package utils

import (
	crand "crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math"
	mrand "math/rand"
	"net/mail"
	"regexp"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

func HashPassword(p string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(p), 12)
	return string(b), err
}
func CheckPassword(hash, p string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(p)) == nil
}

// RoundMoney rounds a monetary amount to exactly two decimal places (cents).
// Money columns are NUMERIC(14,2), but the Go side uses float64 for JSON
// compatibility, so every money write must pass through RoundMoney to stop
// floating-point drift (e.g. 0.1 + 0.2 = 0.30000000000000004) from being
// stored or accumulated in fees, salaries and finance totals.
func RoundMoney(v float64) float64 {
	return math.Round(v*100) / 100
}

type Claims struct {
	UserID   uint   `json:"userId"`
	Role     string `json:"role"`
	SchoolID *uint  `json:"schoolId,omitempty"`
	jwt.RegisteredClaims
}

func SignToken(secret string, userID uint, role string, schoolID *uint, expiryHours int) (string, error) {
	return SignTokenWithDuration(secret, userID, role, schoolID, time.Duration(expiryHours)*time.Hour)
}

func SignTokenWithDuration(secret string, userID uint, role string, schoolID *uint, ttl time.Duration) (string, error) {
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	// JTI enables immediate revocation of individual access tokens on logout.
	jti := make([]byte, 16)
	if _, err := crand.Read(jti); err != nil {
		return "", err
	}
	claims := Claims{
		UserID: userID, Role: role, SchoolID: schoolID,
		RegisteredClaims: jwt.RegisteredClaims{
			ID:        hex.EncodeToString(jti),
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(ttl)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			Subject:   fmt.Sprintf("%d", userID),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(secret))
}

// NewRefreshToken returns a high-entropy opaque refresh token (never stored raw).
func NewRefreshToken() (string, error) {
	var buf [32]byte
	if _, err := crand.Read(buf[:]); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf[:]), nil
}

func NewFamilyID() (string, error) {
	var buf [16]byte
	if _, err := crand.Read(buf[:]); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf[:]), nil
}

// HashToken is the stored representation of a refresh token.
func HashToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func ParseToken(secret, tokenStr string) (*Claims, error) {
	tok, err := jwt.ParseWithClaims(tokenStr, &Claims{}, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method")
		}
		return []byte(secret), nil
	})
	if err != nil {
		return nil, err
	}
	if c, ok := tok.Claims.(*Claims); ok && tok.Valid {
		return c, nil
	}
	return nil, fmt.Errorf("invalid token")
}

var (
	phoneRe    = regexp.MustCompile(`^[+0-9][0-9\s\-()]{6,19}$`)
	usernameRe = regexp.MustCompile(`^[A-Za-z0-9_]{3,32}$`)
)

func ValidEmail(e string) bool {
	if len(e) > 254 {
		return false
	}
	_, err := mail.ParseAddress(e)
	return err == nil
}
func ValidPhone(p string) bool    { return p == "" || phoneRe.MatchString(strings.TrimSpace(p)) }
func ValidUsername(u string) bool { return usernameRe.MatchString(u) }

func ValidPassword(p string) (bool, string) {
	if len(p) < 8 {
		return false, "password must be at least 8 characters"
	}
	hasLetter, hasDigit := false, false
	for _, r := range p {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') {
			hasLetter = true
		}
		if r >= '0' && r <= '9' {
			hasDigit = true
		}
	}
	if !hasLetter || !hasDigit {
		return false, "password must contain letters and numbers"
	}
	return true, ""
}

func Slugify(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	var b strings.Builder
	lastDash := false
	for _, r := range s {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
			lastDash = false
		} else if !lastDash && b.Len() > 0 {
			b.WriteByte('-')
			lastDash = true
		}
	}
	out := strings.Trim(b.String(), "-")
	if len(out) > 100 {
		out = out[:100]
	}
	if out == "" {
		out = "school"
	}
	return out
}

func NewApplicationRef() string {
	var buf [3]byte
	_, _ = crand.Read(buf[:])
	suffix := fmt.Sprintf("%X%X%X", buf[0], buf[1], buf[2])
	return fmt.Sprintf("QA-%d-%s", time.Now().Year(), suffix)
}

func RandomSuffix() string { return fmt.Sprintf("%d", 1000+mrand.Intn(9000)) }

// UnixMilliToTime converts a millisecond timestamp to time.Time
func UnixMilliToTime(ms int64) time.Time {
	return time.UnixMilli(ms)
}

// ShouldUploadProfilePicture mirrors the Node helper: returns true only for
// fresh data URLs (data:image/...) or blob: URLs. Plain URLs and the
// placeholder "lama keenin sawir" are false.
func ShouldUploadProfilePicture(value string) bool {
	if value == "" {
		return false
	}
	v := strings.TrimSpace(value)
	if v == "lama keenin sawir" {
		return false
	}
	return strings.HasPrefix(v, "data:image/") || strings.HasPrefix(v, "blob:")
}

// ---- HTTP helpers ---------------------------------------------------------

func Err(c *gin.Context, status int, code, msg string) {
	c.JSON(status, gin.H{"error": gin.H{"code": code, "message": msg}})
}
func ErrFields(c *gin.Context, status int, fields map[string]string) {
	c.JSON(status, gin.H{"error": gin.H{"code": "validation_error", "message": "validation failed", "fields": fields}})
}
func OK(c *gin.Context, status int, data interface{}) {
	c.JSON(status, gin.H{"data": data})
}
