# Quranic Academy — Multi-Tenant Platform (Phases 1–7 foundation)

## Architecture

```
Handler → Service → Repository (concrete GORM structs) → PostgreSQL
```

- **Backend:** `backend-go/` — Go, Gin, GORM, PostgreSQL (SQLite fallback only for
  local dev/tests via `DB_DRIVER=sqlite`), JWT (HS256), bcrypt (cost 12), godotenv.
- **Frontend:** `frontend/` — React (JavaScript only), Vite, Tailwind, React Router,
  Axios, Zustand, Lucide, Recharts. i18n: Somali (default) / English / Arabic (RTL),
  211 keys per language, persisted in `localStorage['qa-lang']`.
- **Legacy:** the single-school LUQMAAN system remains intact at `/legacy-login` and
  its existing routes (`/dashboard`, `/students`, …). The Node backend (`backend/`,
  port 4000) is only used by those legacy pages.

## Tenant model

Shared DB, shared tables, `school_id` on every tenant-owned row
(users, teachers, students, classes, attendance, quran records, school settings).
The tenant is resolved **from the authenticated user row re-loaded from the DB on
every request** (`middleware.Authenticate`) — never from client input. All
tenant queries are scoped by `school_id`; cross-tenant IDs return 404.
Super-admin provisioning is transactional and idempotent (re-approval returns the
existing school, never a duplicate).

Core models: `User`, `School`, `SchoolApplication`, `Role`, `Permission` +
`RolePermission`, `Teacher`, `Class`, `Student`, `Attendance`, `QuranRecord`,
`SchoolSetting`, `AuditLog`.

Application lifecycle: `pending → under_review → approved (tenant provisioned) | rejected`,
plus `suspended` for schools. Pending/rejected/suspended accounts are blocked by
`RequireActiveTenant` middleware (403).

Locations are centralized in `backend-go/locations/locations.go` and served at
`GET /api/v1/public/locations` (frontend falls back to `frontend/src/constants/locations.js`).
Somalia / Somaliland are countries; Puntland is an administrative area of Somalia.
An “Other / Not Listed” city option is always allowed.

## API (implemented)

Public: `GET /public/locations`, `GET /public/features`,
`GET /public/application-status/:reference`
Auth: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`
Platform (super-admin only): `GET /platform/dashboard`,
`GET /platform/applications[/:id]`, `POST …/approve|reject|under-review`,
`GET /platform/schools[/:id]`, `POST /platform/schools/:id/suspend|activate`,
`GET /platform/users`, `GET /platform/audit-logs`
School + Teacher (tenant-scoped; teachers restricted to assigned classes):
`GET …/dashboard|reports`, students CRUD, teachers list/create (school only),
classes CRUD (teacher read-only), attendance list/mark, quran list/create,
`GET|PUT /school/profile` (school only), `GET /school/users|settings`

## Frontend routes

Public: `/`, `/features`, `/how-it-works`, `/about`, `/contact`, `/register`,
`/application-submitted`, `/application-status`, `/login`
Platform: `/platform/dashboard|applications|schools|users|audit-logs`
School: `/school/dashboard|students|teachers|classes|attendance|quran|reports|settings`
Teacher: `/teacher/dashboard|classes|students|attendance|quran|reports`
Legacy: `/legacy-login` + existing LUQMAAN routes.

Route guards only navigate; all authorization is enforced by the Go API.

Product screenshots on the landing page are real captures from the running app
(`frontend/public/screenshots/`: school/teacher/platform dashboards, students,
quran, reports, attendance, classes).

## Super Admin access

- **Login URL:** `<frontend>/login` → redirects to `<frontend>/platform/dashboard`
- **Identity (defaults, all env-configurable):** email `admin@quranicacademy.so`,
  username `superadmin`, name `Platform Super Admin`, role
  `platform_super_admin`, no school tenant. Either email or username works.
- **No pre-existing account was found** in the inspected project (no `.env`,
  no configured `DATABASE_URL`, no DB file) — you supply the password via
  `SUPERADMIN_PASSWORD` in `backend-go/.env` (legacy `SUPER_ADMIN_PASSWORD`
  also accepted). It is bcrypt-hashed (cost 12) and never logged or returned.
- **Bootstrap (idempotent):**

  ```powershell
  cd backend-go
  # set DATABASE_URL + SUPERADMIN_* in .env (see .env.example)
  go run ./cmd/bootstrap-superadmin
  ```

  Rerunning never duplicates the account and never overwrites the password.
  Server startup runs the same create-if-absent check.
- **Reset password securely:** set a new `SUPERADMIN_PASSWORD` plus
  `SUPERADMIN_RESET_PASSWORD=true`, then run the same CLI. Rotation only;
  role/tenant/audit history untouched. Never change it by editing the DB hash
  by hand.
- Verified: email + username login, platform routes 200 for Super Admin,
  403 for school owner and teacher, exactly one Super Admin after reruns
  (`TestBootstrapIdempotentAndReset`, `TestPlatformRouteAccessByRole`, live
  CLI + API + browser checks, full `scripts/e2e.mjs` 48/48).

## Run locally

```powershell
# Backend (PostgreSQL)
cd backend-go
$env:DATABASE_URL="host=localhost user=postgres password=... dbname=quranic_academy port=5432 sslmode=disable"
$env:JWT_SECRET="<long-random-secret>"
$env:SUPERADMIN_PASSWORD="<initial super-admin password>"
go run ./cmd/server        # :8099

# Frontend
cd ..\frontend
$env:VITE_GO_API_TARGET="http://127.0.0.1:8099"   # default
npm run dev                # :5173 ; /api/v1 -> Go, /api/* -> legacy Node :4000
```

## Verification performed

- `go test ./...` — PASS (registration validation, pending/rejected blocking,
  idempotent approval + tenant isolation, teacher scoping + suspension, locations).
- `go vet ./...` — PASS.
- `npm run build` — PASS (baseline build was failing on a missing
  `DateRangeFilter` component and broken landing-page import paths; both fixed).
- `eslint` on all new platform frontend files — PASS (legacy files have
  pre-existing lint errors unrelated to this work).
- Live API E2E (35 assertions, SQLite QA instance): 34 PASS + 1 script-expectation
  mismatch (Quran-record creation correctly returns 201, script expected 200).
  Verified: duplicate-email rejection, pending blocked from dashboards/platform,
  transactional approval, idempotent re-approval, client-supplied `schoolId`
  ignored, teacher own-class-only scope, cross-tenant read/update/delete → 404,
  rejection with reason, suspension blocking, reactivation.
- Browser QA (headless Chromium): landing/register/login render; UI registration
  submitted → application-submitted with reference; UI logins for owner, teacher,
  super-admin land on correctly scoped dashboards with real DB counts; Arabic
  sets `dir=rtl`. Console shows only the legacy Node probe
  (`/api/auth/WhoAmI` → 500) when the legacy backend is not running — expected
  and handled gracefully.

## Hardening (refresh tokens, email outbox, legacy independence)

- **Access tokens:** short-lived JWTs (default 15 min, `ACCESS_TOKEN_MINUTES`),
  held only in frontend memory by `frontend/src/services/platformApi.js`.
- **Refresh tokens:** opaque, SHA-256-hashed in `refresh_sessions`, delivered
  solely as an HttpOnly `qa_refresh` cookie (`Path=/api/v1/auth`, `SameSite=Lax`,
  `Secure` when `SECURE_COOKIES=true`). The frontend Axios interceptor silently
  rotates on 401. Rotation is per-token-family: reusing a rotated token revokes
  the whole family (reuse detection + audit log). Logout and school suspension
  revoke sessions server-side; refresh re-verifies account/school status.
  Nothing auth-related is stored in `localStorage`.
- **Email outbox:** `outbox_emails` rows are written inside the same transaction
  as registration / approval / rejection (with reason) / suspension /
  reactivation (`services/notification_service.go`). A worker retries with
  exponential backoff (max 5 attempts); delivery failure never rolls back
  provisioning. `EMAIL_DRIVER=log|smtp` with `SMTP_*` env settings.
- **Legacy independence:** the platform never calls the legacy Node backend.
  `App.jsx` only probes legacy auth on legacy routes; no platform component
  imports the legacy axios/auth store. Verified in the browser: zero
  `/api/auth/WhoAmI` failures on platform pages (only expected anonymous
  `/auth/refresh` 401 probes).
- **Teacher dashboard scoping:** teacher aggregates (counts, charts, recent
  students) are restricted to assigned-class students in the backend
  (UI unchanged).
- E2E: `node scripts/e2e.mjs` (48 checks incl. refresh security) — all passing
  against a live server. Quran-record creation correctly returns **201**.

## Known limitations / next phase

- Parent notifications are labelled “Upcoming” on the landing page (not yet built).
- Email defaults to the log driver until SMTP is configured in production
  (`EMAIL_DRIVER=smtp`); messages are queued/delivered via the outbox either way.
- Port 8080 was occupied on the QA machine by an unrelated service, so live
  verification used port 18080 with `VITE_GO_API_TARGET` pointing at it.
