# Quranic Academy — Go API

Go + Gin + GORM + PostgreSQL multi-tenant platform API.

## Run (PostgreSQL)

```powershell
$env:DATABASE_URL="host=localhost user=postgres password=... dbname=quranic_academy port=5432 sslmode=disable"
$env:JWT_SECRET="long-random-secret"
$env:SUPERADMIN_PASSWORD="..."
go run ./cmd/server
```

Without `DATABASE_URL` the server falls back to a local SQLite file
(`quranic_academy.db`) for development/tests only — production must use PostgreSQL.

## Super Admin bootstrap

The platform Super Admin is created idempotently (bcrypt-hashed password from
environment, `platform_super_admin` role, no school tenant) either by the
bootstrap CLI or automatically at server startup:

```powershell
# .env (backend-go/.env): DATABASE_URL, SUPERADMIN_NAME, SUPERADMIN_EMAIL,
# SUPERADMIN_USERNAME, SUPERADMIN_PASSWORD
go run ./cmd/bootstrap-superadmin   # creates if absent; reruns are no-ops

# Secure password reset (rotates only; account/role unchanged):
$env:SUPERADMIN_PASSWORD="<new-password>"
$env:SUPERADMIN_RESET_PASSWORD="true"
go run ./cmd/bootstrap-superadmin
```

Log in at `<frontend>/login` with the configured email or username; the
Super Admin dashboard is at `<frontend>/platform/dashboard`.

## Architecture

`Handler → Service → Repository (concrete GORM structs) → PostgreSQL`

Tenant isolation: `school_id` is resolved from the authenticated user row in
the database on every request — never from client input. All school-owned
queries are scoped by `school_id`; cross-tenant IDs return 404.

## Tests

```powershell
go test ./...
```
