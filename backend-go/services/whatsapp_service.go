package services

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"quranic-academy/config"
)

type WhatsAppService struct {
	Cfg    config.Config
	Client *http.Client
}

func NewWhatsAppService(cfg config.Config) *WhatsAppService {
	return &WhatsAppService{Cfg: cfg, Client: &http.Client{Timeout: 15 * time.Second}}
}

func (s *WhatsAppService) Enabled() bool {
	return s.Cfg.WhatsAppEnabled && s.Cfg.WhatsAppAccessToken != "" && s.Cfg.WhatsAppPhoneNumberID != ""
}

func (s *WhatsAppService) SendText(to, body string) (string, error) {
	if !s.Enabled() {
		return "", fmt.Errorf("whatsapp disabled")
	}
	url := fmt.Sprintf("https://graph.facebook.com/%s/%s/messages", s.Cfg.WhatsAppAPIVersion, s.Cfg.WhatsAppPhoneNumberID)
	payload := map[string]interface{}{
		"messaging_product": "whatsapp",
		"to":                to,
		"type":              "text",
		"text":              map[string]string{"body": body},
	}
	b, _ := json.Marshal(payload)
	req, _ := http.NewRequest("POST", url, bytes.NewReader(b))
	req.Header.Set("Authorization", "Bearer "+s.Cfg.WhatsAppAccessToken)
	req.Header.Set("Content-Type", "application/json")
	resp, err := s.Client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 400 {
		return "", fmt.Errorf("whatsapp api error: %s", string(raw))
	}
	var out struct {
		Messages []struct {
			ID string `json:"id"`
		} `json:"messages"`
	}
	_ = json.Unmarshal(raw, &out)
	if len(out.Messages) > 0 {
		return out.Messages[0].ID, nil
	}
	return "", nil
}
