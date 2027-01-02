package config

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

// backendEnvPath locates this module's environment file when the server is
// launched from the repository root or a directory below the Go module.
func backendEnvPath(cwd string) string {
	isBackend := func(dir string) bool {
		data, err := os.ReadFile(filepath.Join(dir, "go.mod"))
		if err != nil {
			return false
		}
		first, _, _ := strings.Cut(string(data), "\n")
		return strings.TrimSpace(first) == "module quranic-academy"
	}
	for dir := cwd; ; dir = filepath.Dir(dir) {
		if isBackend(dir) {
			return filepath.Join(dir, ".env")
		}
		child := filepath.Join(dir, "backend-go")
		if isBackend(child) {
			return filepath.Join(child, ".env")
		}
		if parent := filepath.Dir(dir); parent == dir {
			return ""
		}
	}
}

type Config struct {
	Port               string
	DatabaseURL        string // postgres DSN; empty => sqlite fallback (local dev/tests only)
	DBDriver           string // "postgres" | "sqlite"
	SQLitePath         string
	JWTSecret          string
	JWTExpiryHours     int  // legacy fallback for access-token lifetime
	AccessTokenMinutes int  // short-lived access token (default 15)
	RefreshTokenDays   int  // refresh session lifetime (default 30)
	CookieSecure       bool // SECURE_COOKIES=true in production (HTTPS)
	CORSOrigins        string
	SuperAdminEmail    string
	SuperAdminUser     string
	SuperAdminPass     string
	SuperAdminName     string
	SuperAdminReset    bool // SUPERADMIN_RESET_PASSWORD=true (bootstrap CLI only): rotate existing super-admin password
	// Email / notifications (outbox worker sender)
	EmailDriver  string // "log" (default dev) | "smtp"
	SMTPHost     string
	SMTPPort     string
	SMTPUsername string
	SMTPPassword string
	SMTPFrom     string
	SMTPUseTLS   bool
	// UploadDir is where legacy file uploads (teacher pictures/certificates)
	// are stored on disk and served at /uploads. Default: ./uploads
	UploadDir string
	// WhatsApp / Meta Cloud API (outbound notifications only)
	WhatsAppEnabled             bool
	WhatsAppAccessToken        string
	WhatsAppPhoneNumberID      string
	WhatsAppBusinessAccountID  string
	WhatsAppAPIVersion         string
	WhatsAppSupportPhoneNumber  string
	WhatsAppSupportDisplayNumber string
}

func Load() Config {
	_ = godotenv.Load()
	if cwd, err := os.Getwd(); err == nil {
		if path := backendEnvPath(cwd); path != "" {
			_ = godotenv.Load(path)
		}
	}
	_ = godotenv.Load("../.env")
	get := func(k, def string) string {
		if v := os.Getenv(k); v != "" {
			return v
		}
		return def
	}
	exp, _ := strconv.Atoi(get("JWT_EXPIRY_HOURS", "24"))
	if exp <= 0 {
		exp = 24
	}
	accessMin, _ := strconv.Atoi(get("ACCESS_TOKEN_MINUTES", ""))
	if accessMin <= 0 {
		// Short-lived by default; explicit JWT_EXPIRY_HOURS still honored for
		// backwards compatibility with existing deployments/tests.
		if _, set := os.LookupEnv("JWT_EXPIRY_HOURS"); set {
			accessMin = exp * 60
		} else {
			accessMin = 15
		}
	}
	refreshDays, _ := strconv.Atoi(get("REFRESH_TOKEN_DAYS", "30"))
	if refreshDays <= 0 {
		refreshDays = 30
	}
	boolEnv := func(k string, def bool) bool {
		v := get(k, "")
		if v == "" {
			return def
		}
		b, err := strconv.ParseBool(v)
		if err != nil {
			return def
		}
		return b
	}
	driver := get("DB_DRIVER", "")
	dbURL := get("DATABASE_URL", "")
	if driver == "" {
		if dbURL != "" {
			driver = "postgres"
		} else {
			driver = "sqlite"
		}
	}
	return Config{
		Port:               get("PORT", "8099"),
		DatabaseURL:        dbURL,
		DBDriver:           driver,
		SQLitePath:         get("SQLITE_PATH", "quranic_academy.db"),
		JWTSecret:          get("JWT_SECRET", "dev-change-me-in-production"),
		JWTExpiryHours:     exp,
		AccessTokenMinutes: accessMin,
		RefreshTokenDays:   refreshDays,
		CookieSecure:       boolEnv("SECURE_COOKIES", false),
		CORSOrigins:        get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"),
		SuperAdminEmail:    get("SUPERADMIN_EMAIL", get("SUPER_ADMIN_EMAIL", "admin@quranicacademy.so")),
		SuperAdminUser:     get("SUPERADMIN_USERNAME", get("SUPER_ADMIN_USERNAME", "superadmin")),
		SuperAdminPass:     get("SUPERADMIN_PASSWORD", get("SUPER_ADMIN_PASSWORD", "")),
		SuperAdminName:     get("SUPERADMIN_NAME", get("SUPER_ADMIN_NAME", "Platform Super Admin")),
		SuperAdminReset:    boolEnv("SUPERADMIN_RESET_PASSWORD", false),
		EmailDriver:        get("EMAIL_DRIVER", "log"),
		SMTPHost:           get("SMTP_HOST", ""),
		SMTPPort:           get("SMTP_PORT", "587"),
		SMTPUsername:       get("SMTP_USERNAME", ""),
		SMTPPassword:       get("SMTP_PASSWORD", ""),
		SMTPFrom:           get("SMTP_FROM", "no-reply@quranicacademy.so"),
		SMTPUseTLS:         boolEnv("SMTP_TLS", true),
		UploadDir:                   get("UPLOAD_DIR", "uploads"),
		WhatsAppEnabled:             boolEnv("WHATSAPP_ENABLED", false),
		WhatsAppAccessToken:        get("WHATSAPP_ACCESS_TOKEN", ""),
		WhatsAppPhoneNumberID:      get("WHATSAPP_PHONE_NUMBER_ID", ""),
		WhatsAppBusinessAccountID:  get("WHATSAPP_BUSINESS_ACCOUNT_ID", ""),
		WhatsAppAPIVersion:         get("WHATSAPP_API_VERSION", "v20.0"),
		WhatsAppSupportPhoneNumber: get("WHATSAPP_SUPPORT_PHONE_NUMBER", ""),
		WhatsAppSupportDisplayNumber: get("WHATSAPP_SUPPORT_DISPLAY_NUMBER", ""),
	}
}
