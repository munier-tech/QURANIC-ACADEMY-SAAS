package middleware

import (
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"quranic-academy/config"
	"quranic-academy/models"
	"quranic-academy/repositories"
	"quranic-academy/services"
	"quranic-academy/utils"
)

const (
	CtxUserID      = "userId"
	CtxUser        = "authUser"
	CtxRole        = "userRole"
	CtxSchoolID    = "schoolId"
	CtxLegacyActor = "legacyActor"
)

// Authenticate loads the user fresh from the DB on EVERY request, so role,
// school membership and account status are never trusted from the token
// or the frontend. JWT only proves identity. Revoked access tokens (logout)
// are rejected immediately instead of waiting for JWT expiry.
func Authenticate(cfg config.Config, users *repositories.UserRepo, sessions *repositories.SessionRepo) gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		if !strings.HasPrefix(h, "Bearer ") {
			utils.Err(c, http.StatusUnauthorized, "unauthorized", "missing bearer token")
			c.Abort()
			return
		}
		claims, err := utils.ParseToken(cfg.JWTSecret, strings.TrimSpace(strings.TrimPrefix(h, "Bearer ")))
		if err != nil {
			utils.Err(c, http.StatusUnauthorized, "unauthorized", "invalid or expired token")
			c.Abort()
			return
		}
		if sessions.IsAccessTokenRevoked(claims.ID) {
			utils.Err(c, http.StatusUnauthorized, "unauthorized", "session revoked; sign in again")
			c.Abort()
			return
		}
		user, err := users.ByID(claims.UserID)
		if err != nil {
			utils.Err(c, http.StatusUnauthorized, "unauthorized", "user not found")
			c.Abort()
			return
		}
		if !user.LoginEnabled {
			utils.Err(c, http.StatusForbidden, "forbidden", "login is disabled for this account")
			c.Abort()
			return
		}
		c.Set(CtxUserID, user.ID)
		c.Set(CtxUser, user)
		c.Set(CtxRole, user.Role.Name)
		if user.SchoolID != nil {
			c.Set(CtxSchoolID, *user.SchoolID)
		}
		c.Next()
	}
}

func RequirePlatformAdmin() gin.HandlerFunc {
	return func(c *gin.Context) {
		role, _ := c.Get(CtxRole)
		if role != models.RolePlatformSuperAdmin {
			utils.Err(c, http.StatusForbidden, "forbidden", "platform super admin access required")
			c.Abort()
			return
		}
		c.Next()
	}
}

// RequireActiveTenant: caller must belong to an active school with an active
// account. Pending/rejected/suspended users are blocked here.
func RequireActiveTenant() gin.HandlerFunc {
	return func(c *gin.Context) {
		user, _ := c.Get(CtxUser)
		u, _ := user.(*models.User)
		if u == nil || u.SchoolID == nil || u.School == nil {
			utils.Err(c, http.StatusForbidden, "no_tenant", "no school tenant assigned to this account")
			c.Abort()
			return
		}
		if u.AccountStatus != models.AccountActive {
			utils.Err(c, http.StatusForbidden, "account_not_active", "account is not active (status: "+u.AccountStatus+")")
			c.Abort()
			return
		}
		if u.School.Status != models.SchoolActive {
			utils.Err(c, http.StatusForbidden, "school_suspended", "school is suspended")
			c.Abort()
			return
		}
		c.Next()
	}
}

func RequireSchoolAdminRoles() gin.HandlerFunc {
	return func(c *gin.Context) {
		role, _ := c.Get(CtxRole)
		switch role.(string) {
		case models.RoleSchoolOwner, models.RoleSchoolAdmin, models.RoleSchoolAdministrator:
			c.Next()
		default:
			utils.Err(c, http.StatusForbidden, "forbidden", "school owner/admin access required")
			c.Abort()
		}
	}
}

// RequireSchoolOwnerOnly: caller must hold the primary school_owner role.
// Excludes teacher and the legacy school_admin alias so sensitive directory
// data (emails/phone numbers) is never exposed beyond school owners.
func RequireSchoolOwnerOnly() gin.HandlerFunc {
	return func(c *gin.Context) {
		role, _ := c.Get(CtxRole)
		if role != models.RoleSchoolOwner {
			utils.Err(c, http.StatusForbidden, "forbidden", "school owner access required")
			c.Abort()
			return
		}
		c.Next()
	}
}

// RequireSchoolUserManager allows the owner and additional school administrators
// to manage the school directory. It deliberately excludes the legacy
// school_admin alias so existing restricted accounts cannot gain new access.
func RequireSchoolUserManager() gin.HandlerFunc {
	return func(c *gin.Context) {
		role, _ := c.Get(CtxRole)
		switch role.(string) {
		case models.RoleSchoolOwner, models.RoleSchoolAdministrator:
			c.Next()
		default:
			utils.Err(c, http.StatusForbidden, "forbidden", "school owner or administrator access required")
			c.Abort()
		}
	}
}

// RateLimit: simple per-IP fixed-window limiter for sensitive endpoints.
func RateLimit(limit int, window time.Duration) gin.HandlerFunc {
	type bucket struct {
		count int
		reset time.Time
	}
	var mu sync.Mutex
	buckets := map[string]*bucket{}
	return func(c *gin.Context) {
		ip := c.ClientIP()
		key := ip + "|" + c.FullPath()
		mu.Lock()
		b, ok := buckets[key]
		now := time.Now()
		if !ok || now.After(b.reset) {
			buckets[key] = &bucket{count: 1, reset: now.Add(window)}
		} else {
			b.count++
			if b.count > limit {
				mu.Unlock()
				utils.Err(c, http.StatusTooManyRequests, "rate_limited", "too many requests, please try again shortly")
				c.Abort()
				return
			}
		}
		mu.Unlock()
		c.Next()
	}
}

func CORS(cfg config.Config) gin.HandlerFunc {
	allowed := map[string]bool{}
	for _, o := range strings.Split(cfg.CORSOrigins, ",") {
		allowed[strings.TrimSpace(o)] = true
	}
	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		if allowed[origin] {
			c.Header("Access-Control-Allow-Origin", origin)
			c.Header("Access-Control-Allow-Credentials", "true")
			c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization")
			c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		}
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

func CurrentUser(c *gin.Context) *models.User {
	u, _ := c.Get(CtxUser)
	user, _ := u.(*models.User)
	return user
}
func CurrentSchoolID(c *gin.Context) uint {
	id, _ := c.Get(CtxSchoolID)
	v, _ := id.(uint)
	return v
}

// LegacyAuthenticate loads the user for legacy /api/* routes.
// It accepts either an access token (Authorization: Bearer) or the HttpOnly refresh cookie (qa_refresh).
// On success it sets CtxLegacyActor with a LegacyActor for service-layer authorization.
func LegacyAuthenticate(cfg config.Config, users *repositories.UserRepo, legacyAuth *services.LegacyAuthService, sessions *repositories.SessionRepo) gin.HandlerFunc {
	return func(c *gin.Context) {
		var user *models.User
		var err error

		// Try Authorization header first
		h := c.GetHeader("Authorization")
		if strings.HasPrefix(h, "Bearer ") {
			token := strings.TrimSpace(strings.TrimPrefix(h, "Bearer "))
			claims, parseErr := utils.ParseToken(cfg.JWTSecret, token)
			if parseErr == nil {
				if sessions.IsAccessTokenRevoked(claims.ID) {
					utils.Err(c, http.StatusUnauthorized, "unauthorized", "session revoked; sign in again")
					c.Abort()
					return
				}
				user, err = users.ByID(claims.UserID)
			}
		}

		// Fallback to refresh cookie (legacy auth uses cookie-based sessions)
		if user == nil {
			raw, cookieErr := c.Cookie("qa_refresh")
			if cookieErr == nil && raw != "" {
				user, _, err = legacyAuth.ValidateRefreshToken(raw)
			}
		}

		if user == nil || err != nil {
			utils.Err(c, http.StatusUnauthorized, "unauthorized", "invalid or expired session")
			c.Abort()
			return
		}
		if !user.LoginEnabled {
			utils.Err(c, http.StatusForbidden, "forbidden", "login is disabled for this account")
			c.Abort()
			return
		}

		// Build legacy actor for service-layer authorization
		actor := services.LegacyActor{
			User:     user,
			SchoolID: 0,
		}
		if user.SchoolID != nil {
			actor.SchoolID = *user.SchoolID
		}
		c.Set(CtxLegacyActor, actor)
		c.Set(CtxUserID, user.ID)
		c.Set(CtxUser, user)
		c.Set(CtxRole, user.Role.Name)
		if user.SchoolID != nil {
			c.Set(CtxSchoolID, *user.SchoolID)
		}
		c.Next()
	}
}

// RequireLegacyRole allows access only if the legacy actor's role matches one of the allowed roles.
func RequireLegacyRole(allowed ...string) gin.HandlerFunc {
	allowedSet := make(map[string]struct{}, len(allowed))
	for _, r := range allowed {
		allowedSet[r] = struct{}{}
	}
	return func(c *gin.Context) {
		val, exists := c.Get(CtxLegacyActor)
		if !exists {
			utils.Err(c, http.StatusUnauthorized, "unauthorized", "no legacy actor")
			c.Abort()
			return
		}
		actor, ok := val.(services.LegacyActor)
		if !ok || actor.User == nil {
			utils.Err(c, http.StatusUnauthorized, "unauthorized", "invalid legacy actor")
			c.Abort()
			return
		}
		if _, ok := allowedSet[actor.User.Role.Name]; !ok {
			utils.Err(c, http.StatusForbidden, "forbidden", "insufficient permissions")
			c.Abort()
			return
		}
		c.Next()
	}
}

// NoCache sets Cache-Control: no-store on authenticated responses so browsers
// never serve stale protected pages via Back/Forward navigation.
func NoCache() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store, no-cache, must-revalidate, private")
		c.Header("Pragma", "no-cache")
		c.Header("Expires", "0")
		c.Next()
	}
}
