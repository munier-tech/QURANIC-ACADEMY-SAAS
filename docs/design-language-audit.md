# Quranic Academy — Somali Language & Design Audit (pre-change)

## Language audit findings
- `frontend/src/locales/translations.js` (platform/public `so` block): wrong word `gubasho/gubtaa/gubaan` (burning) for login/access (6 places); `Horumaarka` misspelling; `lasoco/lasocon/kadib` spacing; `Waa soo dejinayaa` for Loading; `Dashboard` left in English; broken sentences in `footer_tag`, `faq_a2`, `f_settings_d`, `features_sub`, `about_d`; mixed English labels (`Address-ka`, `Numberka`).
- `frontend/src/context/TeacherLanguageContext.jsx` (genuine dashboard dictionaries, 3 blocks): `…la soo dejinayaa` used for loading everywhere; `Cusbooneysiinaya` misspelled; `Dashboardka`/`dashboard: 'Bogga'`; `Gelinku wuxuu go'aamiyaa…` mistranslated shift description; `Ma jiro profile ardayga lama helin.` garbled; `macalimiin`, `Xalqad`, `code`, `linkga`, `profile-ga`, `madaraska` errors; loading verbs `rarayaa`, `sameynaya`, `Diiwaan gelin`.
- Hardcoded components (`StudentExams`, `AdminReports*`, `CreateDailyQuran`, `HalaqaDailyQuranCreate`): loading strings use `soo dejinayaa`.
- Backend (`backend-go/handlers/*.go`, `services/*.go`): messages largely grammatical; normalize `cusbooneysiiyay` → `cusboonaysiiyay`, `diiwaan geliyay` → `diiwaangeliyay`, incomplete reset message, `tokenka` hyphenation, login-error wording, `salaada kadib` → `salaadda ka dib`. No Go tests assert these strings.
- Arabic/Quranic text untouched.

## Design audit findings
- `frontend/src/index.css`: only theme transition, scrollbars, RTL hacks. No component layer, no shared table/card/input classes.
- `DashboardLayout.jsx` (Admin 23 sections + Teacher): emerald/gold theme, rainbow gradient icon chips (`TONES`), good active indicator; header already glassy.
- `DashboardShell.jsx` (Platform + school platform pages): violet/indigo palette inconsistent with emerald identity; rainbow gradient chips; `bg-gradient-to-br` page background.
- Dashboard homes (`pages/Dashboard.jsx`, `pages/TeacherDashboard.jsx`, `pages/platform/PlatformPages.jsx`): already rounded-2xl cards with rings; stone-50 bases and heavy gradients can be softened/whitened.
- Records tables (`getAllStudents`, `GetAllSubjects`, …): `min-w-full divide-y divide-emerald-100` with per-page utility padding; no shared table treatment.
- Modals: `UserManagement` pattern is a correct solid card inside overlay; `getTeachers` edit is inline (no modal). Global modal polish via shared classes.

## Preservation constraints
Sidebar items/order (Admin 23, Teacher, Platform), routes, APIs, data, auth, and behavior unchanged. Visual changes are className/CSS only.
