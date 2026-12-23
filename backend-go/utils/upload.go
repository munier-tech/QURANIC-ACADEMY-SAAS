package utils

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"quranic-academy/config"
)

// SaveUploadedFile writes a multipart file to cfg.UploadDir and returns the
// web-accessible path (e.g. "/uploads/teachers/profile_123.jpg").
// The directory is created if missing.
func SaveUploadedFile(cfg config.Config, file io.Reader, subdir, suggestedName string) (string, error) {
	dir := filepath.Join(cfg.UploadDir, subdir)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	ext := filepath.Ext(suggestedName)
	if ext == "" {
		ext = ".bin"
	}
	base := strings.TrimSuffix(filepath.Base(suggestedName), ext)
	// Make it unique with a timestamp
	name := fmt.Sprintf("%s_%d%s", base, time.Now().UnixNano(), ext)
	path := filepath.Join(dir, name)
	out, err := os.Create(path)
	if err != nil {
		return "", err
	}
	defer out.Close()
	if _, err := io.Copy(out, file); err != nil {
		return "", err
	}
	return "/uploads/" + subdir + "/" + name, nil
}

// DeleteFileIfExists removes a file previously saved via SaveUploadedFile
// given its web path (e.g. "/uploads/teachers/profile_123.jpg").
func DeleteFileIfExists(cfg config.Config, webPath string) error {
	if webPath == "" || !strings.HasPrefix(webPath, "/uploads/") {
		return nil
	}
	rel := strings.TrimPrefix(webPath, "/uploads/")
	abs := filepath.Join(cfg.UploadDir, rel)
	if _, err := os.Stat(abs); os.IsNotExist(err) {
		return nil
	}
	return os.Remove(abs)
}
