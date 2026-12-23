# Consolidation Audit — Node (`backend/`) + Go (`backend-go/`) → One Go Backend

Date: 2026-12-14. Status: audit complete; migration in progress (Stages 3–7 tracked in the task list).

Architecture after consolidation: **one Go/Gin backend (`backend-go/`)**, **one PostgreSQL database**,
existing React frontend unchanged (same dashboards, layout, navigation, en/so/ar).
Handler → Service → Repository → GORM → PostgreSQL. New Go code: simple, concrete, explicit
(if/for loops, direct error checks, small single-purpose functions, comments on business rules).

---

## 1. Files inspected

Node backend (all non-`node_modules` files):
`backend/index.js`, `backend/api/index.js`, `backend/package.json`, `backend/vercel.json`,
`backend/.env.example` (keys only), all of `backend/controllers/*.js` (17),
`backend/routes/*.js` (17), `backend/models/*.js` (17), `backend/middlewares/*.js`,
`backend/helpers/authentication.js`, `backend/lib/*.js` (cloudinary, connectdb, mailer, mongoDb),
`backend/utils/*.js`, `backend/scripts/*.js` (4), `backend/tests/*.js` (4).

Frontend dependencies:
`frontend/src/config/axios.js` (legacy client), `frontend/src/services/platformApi.js` (Go client),
all `frontend/src/store/*.js` legacy stores (auth, students, teachers, classes, attendance,
dailyQuran, exams, subjects, discipline, health, teacherAttendance, fees, familyFee, salaries,
finance, users), `frontend/src/layouts/DashboardLayout.jsx` (role gating),
`frontend/src/App.jsx` (route guards), teacher create/edit components (base64 upload payloads),
health/exam components.

Go backend: `models/models.go`, `routes/routes.go`, `middleware/middleware.go`,
`services/auth_service.go`, `handlers/handlers.go` (cookie helpers), `database/database.go`
(AutoMigrate list), `config/config.go` (field list).

## 2. Node runtime / integrations

- Express 5 + Mongoose (MongoDB Atlas via `MONGO_URI`), JWT cookie auth, bcryptjs (cost 12).
- Env keys (`.env.example`): `PORT`, `NODE_ENV`, `MONGO_URI`, `ACCESS_TOKEN_SECRET`,
  `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `FRONTEND_URL`.
  (`backend/.env` also sets SMTP keys used by `lib/mailer.js`; values never printed here.)
- `backend/api/index.js` is a Vercel serverless adapter (CORS + per-invocation DB connect).
- File uploads: multer memory storage (images/PDF ≤ 5 MB) for teachers; students bulk import
  parses an uploaded `.xlsx` (≤ 10 MB) with the `xlsx` package **server-side**.
  Profile pictures/certificates are sent **by the frontend as base64 data URLs in JSON**
  (`createTeachers.jsx`: “Send JSON instead of FormData”) and uploaded to **Cloudinary**
  (folders `teachers/profiles`, `teachers/certificates`; old files destroyed on update/delete).
- Email: nodemailer SMTP env (`SMTP_HOST/PORT/USER/PASS`, `EMAIL_FROM`) or “not configured”.
  Password-reset only.
- **No background jobs / cron exist.** `redis`, `express-rate-limit`, `express-fileupload`
  are declared dependencies but **unused** in code (verified by grep). Finance “monthly
  generation” is a manual endpoint, not a job.
- Scripts: `backfill_halaqa_owner.js` (one-off owner backfill),
  `rehashLegacyPasswords.js` (hashes plaintext passwords), `check_finance*.js` (diagnostics).
- Node tests (`node:test`, 4 files): class-student dedupe, daily-Quran date normalization,
  profile-picture upload predicate, student roster dedupe — covered by equivalent Go tests.

## 3. Authentication & authorization (Node behavior to preserve)

- `POST /api/auth/signUp`: requires username/password/email/role; unique email (lowercased);
  role `teacher` requires an existing Teacher profile with the same email (populates
  `assignedClasses`); data-URL profile picture → Cloudinary; issues `accessToken` cookie
  (HttpOnly, JWT `{userId}`, **1-year** expiry, `SameSite=Lax` dev / `None`+Secure prod);
  stores token on the user; 201 `{message, user}` where user = `{_id, username, email, role, profilePicture[, assignedClasses]}`.
- `POST /api/auth/login`: email case-insensitive; **plaintext fallback**
  (`user.password === password` accepted — legacy rows may be unhashed);
  same cookie + `{message, user}` shape.
- `GET /api/auth/WhoAmI` (protected): same user shape; teachers get `assignedClasses`.
- `protectedRoute`: reads `accessToken` **cookie**; verifies JWT; loads user from DB;
  for teachers also loads the Teacher profile **by email** (`req.teacher`, with classes).
  Expired → 401, invalid → 403, missing user → 401 (+clear cookie).
- `adminRoute`: role `admin` or super. `superAdminRoute`: role `super_admin`/`superAdmin`.
  Finance endpoints require super — and the legacy UI gates Finance menu/pages to
  `superAdminOnly` (`DashboardLayout.jsx`). In the legacy single-school app the school
  owner account was therefore a `super_admin`.
- `POST /api/auth/logout` (protected): clears cookie.
- `GET /api/auth/` (protected, any role): lists **all** users. `PUT /api/auth/update/:userId`,
  `DELETE /api/auth/delete/:userId` (protected, no role check in Node).
- `forgot-password`: 32-byte token, SHA-256 stored, 1 h expiry; emails reset link
  `<origin>/reset-password?token=…`; **always returns `resetLink` in the JSON body**
  (frontend displays/uses it). `reset-password`: rejects passwords < 6 chars.
- `changePassword` exists in the controller but is **not routed** (dead code).

### Unified role mapping (legacy view ↔ Go roles)

| Go role | Legacy role in `/api/auth/*` responses + guards |
|---|---|
| `platform_super_admin` | `super_admin` (platform UI uses `/api/v1`, unaffected) |
| `school_owner` | `super_admin` (preserves legacy Finance gating exactly) |
| `school_admin` | `admin` |
| `teacher` | `teacher` |

Exactly three primary roles exist in Go; no new roles are created. Legacy `student` role
creation is rejected in the unified system (no student login exists).

### Intentional security deviations (documented, Node behavior was unsafe in multi-tenant)

1. Public `signUp` no longer lets an anonymous caller create a school `super_admin`.
   Unauthenticated sign-up is allowed only for `teacher` when a Teacher profile with that
   email already exists in a school (tenant taken from the profile — same rule as Node).
   Admin/owner creation requires an authenticated owner/admin of that same school, or
   happens via the SaaS application approval flow.
2. `accessToken` cookie now carries the short-lived Go access JWT (default 15 min);
   the existing `qa_refresh` HttpOnly rotation cookie silently renews it in the legacy
   middleware, so sessions behave the same to users with Go-grade security.
3. User list/update/delete are school-scoped (platform super admin: all). Teachers may
   update only their own profile fields (not role).
4. Plaintext-password fallback kept **only** as a login-time upgrade path: a correct
   plaintext legacy password logs in once and is immediately re-hashed with bcrypt.

## 4. Endpoint inventory (Node) and Go target

All Node endpoints are implemented in Go under the **same `/api/...` paths and same
request/response shapes** (`_id` is the numeric id as a string; populated refs are nested
objects exactly like Mongoose `populate`). Frontend base URL stays `/api`.

| Area | Node endpoints (behavior summary) | Go compat |
|---|---|---|
| Auth | `POST signUp/login/forgot-password/reset-password/logout`, `GET /` (list), `GET WhoAmI`, `PUT update/:userId`, `DELETE delete/:userId` | Same paths/shapes; cookies unified (see §3) |
| Teachers | `POST create` (base64 profile/certificate → storage, validates assignedClasses exist), `GET get`, `GET getId/:teacherId`, `PUT update/:teacherId` (replaces files, destroys old), `DELETE delete/:teacherId` | Same + multipart file fields also accepted; files stored under `UPLOAD_DIR` (default `uploads/`), served at `/uploads/...`; Cloudinary env vars no longer needed |
| Students | `POST create` (unique fullname globally, class roster sync), `POST create-multiple` (JSON list **or** `.xlsx` upload; per-row errors collected; dup check by name+class), `GET getAll`, `GET getId/:studentId` (populates exams/discipline/health/class), `PUT update/:studentId` (class roster sync), `DELETE delete/:studentId`, `POST /:studentId/:classId` assign, `PATCH track-fee/:studentId` (paid **increments**), `GET fee-status/:studentId`, `PATCH update-fee/:studentId`, `DELETE reset-fee/:studentId`, `GET class/:classId` (**public in Node — no auth middleware**) | Same; `GET class/:classId` now authenticated + tenant-scoped (security fix); Excel parsed by small stdlib XLSX reader (`backend-go/utils/xlsx.go`) |
| Classes | `POST create` (name unique, 409), `GET getAll` (teachers: only assigned; deduped-roster write-back), `GET getId/:classId` (teacher access check 403), `PUT update/:classId`, `DELETE delete/:classId`, `POST /:studentId/:classId` assign, `DELETE /:studentId/:classId` remove, `GET getAttendance/:classId`, `GET getStudents/:classId` | Same; roster derived from `students.class_id` (single source of truth, dedupe automatic) |
| Attendance | `POST create` (class-day document, validates students + status), `GET get/:classId/:date`, `PUT update/:attendanceId`, `DELETE delete/:attendanceId` | Same shapes; stored row-per-student, grouped by (class, date) on read |
| Teacher attendance | `POST create`, `GET get?from&to&teacherId`, `GET get/:date`, `PUT update`, `DELETE delete` (all admin-only) | Same + `:id` variants |
| Subjects | `POST create` (unique name), `GET /` public, `GET /:subjectId` public, `PUT update/:subjectId`, `DELETE delete/:subjectId` | Same paths; reads now require auth + tenant scope (see deviations) |
| Exams | `POST create` (validations: marks range, no future date, year format, auto academic year Aug–Jul), `POST createClassExam` (bulk per class), `POST student` (by year), `POST classExams` (filters, 404s), `PATCH update/:examId`, `DELETE delete/:examId` | Same + computed academic year identical |
| Discipline | CRUD; create also links into student record | Same |
| Health | CRUD (controller fields `condition/treated/note` — note the Mongoose schema declares different fields, so Node silently dropped them; Go stores the frontend's fields) | Same API, fields actually persisted |
| Halaqas | CRUD + `POST /:id/students`, `DELETE /:id/students/:studentId`; teachers see/own only theirs; name unique | Same |
| Lesson records | `POST quran`, `GET quran/class/:classId?month&year`, `POST subcis` (owner check), `GET halaqa/:halaqaId`, `PUT update/:id`, `DELETE delete/:id` | Same; performances stored as JSON |
| Daily Quran | `POST create` (one/day/student, Somali statuses `gartay/garan waayay/majoogo` + en), `POST create/bulk` (upsert semantics + summary), `GET today/:classId`, `GET class/:classId/date/:date` (full roster incl. absent), `GET student/:studentId?startDate&endDate` (+statistics), `PUT update/:id`, `DELETE delete/:id`, `DELETE delete/bulk {ids}` (teacher ownership enforced) | Same; legacy embedded `students[0]` input normalized to single-student rows |
| Fees | `POST create` (upsert by student+month+year, finance sync), `POST create-class`, `GET students/class/:classId?month&year`, `GET getAll`, `GET student/:studentId`, `PUT update/:feeId` (finance delta sync), `DELETE delete/:feeId`, `GET statistics` | Same; finance figures recomputed from source rows (see §6) |
| Family fees | `POST create` (students list, ≤15, unique family+month+year, finance sync), `GET getAll`, `GET /:id`, `PUT update/:id`, `PUT payment/:id`, `DELETE delete/:id`, `GET statistics` — **Node bug:** `/statistics` is registered after `/:id`, so it is unreachable; the Mongoose schema also lacks the controller's fields (`students`, `totalAmount`, `paidAmount`…), so Node dropped them. Go implements the controller/frontend-intended shape and registers `statistics` correctly | Same intended API |
| Salaries | `POST create` (unique teacher+month+year; total = amount+bonus−deductions), `POST create-all`, `GET teachers?month&year`, `GET getAll`, `GET teacher/:teacherId`, `PUT update/:salaryId`, `DELETE delete/:salaryId`, `GET statistics`; finance sync on every mutation | Same |
| Finance | `POST create` (manual row), `POST generate-monthly` (aggregate fees/salaries → income/expenses/debt/counts), `GET getAll`, `GET get/:financeId`, `GET summary?month&year`, `GET yearly-breakdown?year` (all super-admin) | Same; super-admin = legacy super (school owner / platform SA) |

### Frontend-called endpoints that Node never implemented (implemented in Go, frontend untouched)

- Attendance: `GET getAll`, `GET getById/:id`, `GET class/:classId`, `GET student/:studentId`,
  `GET report/class/:classId?startDate&endDate`, `GET report/student/:studentId`,
  `POST bulk-create {records}` (records: `{student|studentId, classId|class, date, status, note}` →
  returns `{attendance}` grouped class-day documents).
- Classes: `GET /:id/students`, `POST /:classId/assign-teacher/:teacherId`, `DELETE /:classId/students/:studentId` (alias of Node remove).
- Exams: `GET /student/:studentId/report?academicYear` (same payload as `POST student`).
- DailyQuran: `GET /test` → `{success:true}` probe used by `dailyQuranStore` on mount.
- TeacherAttendance update/delete aliases under `/teacher-attendance/...` (frontend path) and id-in-body.

### Frontend bugs fixed (1-line each, documented)

- `subjectsStore.js`: `` `/api/subject/${id}` `` combined with baseURL `/api` → `/api/api/subject/...`.
  Fixed to `/subjects/${id}`.
- (No other frontend changes. Legacy axios baseURL remains `/api`; Vite proxy for `/api` is removed
  after verification — same-origin requests hit Go directly.)

## 5. Models: Node (Mongo) → Go (Postgres/GORM)

Existing Go models are reused where they overlap; legacy-only entities get new tables.
Every school-owned table carries `school_id` (tenant isolation). Numeric PKs; compat JSON
exposes `id` as string `_id`. Each migrated table has a nullable unique `legacy_id`
(Mongo ObjectId string) so the migration tool is idempotent.

| Node model | Go model | Notes |
|---|---|---|
| User | `users` (+`profile_picture`, `reset_password_token_hash`, `reset_password_expires_at`, `legacy_id`) | Role via existing `roles` table |
| Teachers | `teachers` (+`profile_picture`, `certificate`, `legacy_id`) + `teacher_classes` join | `number` → existing `phone`; `assignedClasses` = join rows |
| Student | `students` (+`fee_total`, `fee_paid`, `legacy_id`) | Node `class` ref → `class_id`; `examRecords/disciplineReports/healthRecords` arrays dropped (queries by FK) |
| Class | `classes` (existing) | Node `students[]`/`attendance[]` arrays dropped — derived by FK |
| Attendance | `attendance` (existing, +`note`) | Read-compat groups rows into class-day documents |
| DailyQuran | **new** `daily_quran_records` | Distinct from Go `quran_records` (sabaq/sabqi/manzil) used by `/api/v1/school/quran` |
| Subject | **new** `subjects` | Unique (school, name) |
| Exam | **new** `exams` | `teacher` may be a user (class-exam) or teacher profile; populated compat merges both |
| Discipline | **new** `discipline_records` | |
| Health | **new** `health_records` | Stores `condition/treated/notes/health_status` |
| TeacherAttendance | **new** `teacher_attendance` | |
| Fee | **new** `fee_records` | Unique (school, student, month, year) |
| FamilyFee | **new** `family_fees` + `family_fee_students` | Intended controller shape (see §4) |
| Salary | **new** `salaries` | `total_amount` computed server-side |
| Finance | **new** `finance_records` | Unique (school, month, year) for the auto row; manual rows allowed (`is_auto_generated`) |
| Halaqa | **new** `halaqas` + `halaqa_students` | `owner` = user id (teacher isolation preserved) |
| LessonRecord | **new** `lesson_records` | Embedded `quran`/`subci`/`studentPerformances` → columns + JSON text |

Foreign keys: GORM associations like the existing Go tenant models. No DB reset anywhere:
AutoMigrate is additive (`CreateTable`/`AddColumn` only in practice).

## 6. Business-logic decisions

- **Finance sync:** Node incrementally mutated a Finance row on every fee/salary/family-fee
  change (drift-prone; two `check_finance` diagnostic scripts exist because of it).
  Go **recomputes** the month row from source records inside the same transaction
  (`income` = paid fees + paid family portions, `expenses` = salary totals,
  `debt` = unpaid fees + family remainders, counts likewise). Same outward values,
  no drift. Manual `AddFinance` rows (`isAutoGenerated=false`) are preserved as-is and
  included in `summary` the same way Node did.
- **Class roster:** `students.class_id` is the single source of truth (Node kept a mirrored
  array that needed dedupe write-backs — its tests cover the symptoms).
- **Teacher access:** a teacher's classes = `teacher_classes` join (legacy `assignedClasses`);
  platform class creation may also set `classes.teacher_id`. Legacy checks (403 for unassigned
  class, halaqa ownership, daily-Quran class ownership) are reimplemented in the service layer.
- **Daily Quran date handling:** `YYYY-MM-DD` normalized to midnight (Node `normalizeDate`
  semantics + its test), duplicate-per-day checks, bulk upsert with `new/updated/skipped/errors`
  summary — identical responses.
- **Exams:** academic year = Aug–Jul rollover (`month >= Aug → Y/Y+1`), future-date and
  marks validations, class-bulk requires every student to belong to the class.
- **Student create-multiple:** manual JSON mode and XLSX mode; XLSX columns accepted in
  English/Somali headers exactly as Node (`Student Name/Magaca`, `Mother Number/Hooyo`, …);
  per-row errors collected; duplicate = same fullname in same class.
- **Files:** base64 data URLs (and multipart files) are written to `UPLOAD_DIR`
  (env `UPLOAD_DIR`, default `./uploads`), served read-only at `/uploads/...`.
  Replacing a teacher picture/certificate deletes the previous local file
  (Cloudinary `destroy` equivalent). Update/delete of teacher also removes files.
- **Passwords:** bcrypt verify accepts Node `$2a$` hashes; plaintext legacy rows are
  upgraded on first successful login. New passwords always bcrypt (cost 12 via existing util).

## 7. Data migration (Mongo → Postgres), controlled & reversible

Tool: `backend-go/cmd/migrate-legacy` (dry-run default; `--apply` to write).
Input: a JSON snapshot exported from Mongo (one-off Node snippet in
`docs/legacy-mongo-export.mjs`, run **before** `backend/` is deleted, with the backend's
own mongoose models — read-only). Target school: `--school-id` (existing approved school)
or created from `--school-name` etc. Mapping: users→`users` (legacy role → Go role per §3,
password hash copied verbatim, plaintext re-hashed), teachers/students/classes/subjects/
exams/fees/salaries/family-fees/finance/discipline/health/teacher-attendance/halaqas/
lesson-records/daily-quran with FK remapping via `legacy_id`. Idempotent: re-running skips
rows whose `legacy_id` already exists. Rollback = the tool only ever inserts rows with
`legacy_id` set inside one transaction per collection batch; deleting by `legacy_id`
patterns is documented in the runbook. Production Mongo is never written by the tool.

## 8. Verification plan (Stage 6)

- `go test ./...`, `go vet ./...`, frontend `npm run build`, ESLint on changed files.
- Go integration tests (`legacy_test.go`): legacy login cookie flow + WhoAmI role mapping,
  student/teacher/class CRUD + roster sync, attendance create/read/update, daily-Quran bulk,
  exams, fees→finance sync, salary→finance sync, cross-tenant 404s, teacher 403s,
  platform-SA 403 on platform routes from legacy endpoints, XLSX bulk import, data-URL upload.
- `scripts/e2e-legacy.mjs`: live HTTP regression against a QA Go server (SQLite temp DB),
  same style as `scripts/e2e.mjs` (48/48 platform checks must still pass).
- Browser: legacy login + students/classes/attendance/daily-Quran pages render against Go
  (before: Node-backed where reachable; after: Go). Dashboards/layout unchanged.
- Only then: delete `backend/`, remove Node proxy + root Node scripts, update docs.

## 9. Outstanding / known limitations

- Live data migration against the production Mongo/Postgres pair must be run by the owner
  with real credentials (exports are never committed). Tool is fixture-verified.
- Cloudinary-hosted existing picture URLs in migrated rows keep working as external URLs.
- `GET /api/students/class/:classId` and subject reads were public in Node; Go requires
  authentication (documented security fix, frontend always sends credentials).
