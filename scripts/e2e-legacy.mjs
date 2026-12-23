// Legacy (Luqmaan) API E2E suite against a live Go server.
// Exercises the restored Node/Express contract under /api/* exactly as the
// original frontend stores call it: cookie session (qa_refresh), raw Node
// response shapes, string _id identifiers, plus tenant isolation and
// teacher scoping checks.
//
// Usage:
//   E2E_BASE=http://127.0.0.1:8101 node scripts/e2e-legacy.mjs
// Server must be running with a fresh DB and
// SUPERADMIN_PASSWORD=Admin12345 (or set E2E_ADMIN_PASSWORD).
const BASE = (process.env.E2E_BASE || 'http://127.0.0.1:8099').replace(/\/$/, '')
const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD || 'Admin12345'
let failures = 0
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!cond) failures++ }

async function req(method, path, body, token, cookie) {
  const r = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(cookie ? { Cookie: `qa_refresh=${cookie}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await r.text()
  let j = {}
  try { j = JSON.parse(text) } catch { j = { _raw: text } }
  const setCookies = typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || '']
  const refreshCookie = (setCookies || []).map((c) => (c || '').match(/qa_refresh=([^;]*)/)?.[1]).find(Boolean) || ''
  return { status: r.status, j, cookie: refreshCookie }
}
const uniq = (p) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`

// --- Public diagnostics + auth gate -------------------------------------------
let r = await req('GET', '/api/health')
check('GET /api/health', r.status === 200 && r.j.status === 'healthy', `status=${r.status}`)
r = await req('GET', '/api/teachers/get')
check('protected route rejects anonymous', r.status === 401, `status=${r.status}`)

// --- v1: register + approve a school, owner login ------------------------------
const uname = uniq('legown')
const email = `${uname}@test.so`
r = await req('POST', '/api/v1/auth/register', {
  fullName: 'Legacy Owner', username: uname, phoneNumber: '+252612345678', email,
  password: 'Pass12345', schoolName: 'Legacy Madrasa', schoolAddress: '1 Street',
  countryOrRegion: 'Somalia', administrativeArea: 'Puntland', city: 'Garowe',
  schoolPhoneNumber: '+252900000001', schoolEmail: `${uname}@school.so`,
})
check('v1 register 201', r.status === 201, `status=${r.status}`)
const appId = r.j?.data?.application?.id
r = await req('POST', '/api/v1/auth/login', { login: 'superadmin', password: ADMIN_PASS })
const adminToken = r.j?.data?.token
check('superadmin login', r.status === 200 && !!adminToken, `status=${r.status}`)
r = await req('POST', `/api/v1/platform/applications/${appId}/approve`, {}, adminToken)
check('approve application', r.status === 200, `status=${r.status}`)

// --- Legacy login (cookie session) + WhoAmI ------------------------------------
r = await req('POST', '/api/auth/login', { email, password: 'Pass12345' })
check('legacy login 200', r.status === 200, `status=${r.status}`)
check('legacy login user.role is display super_admin', r.j?.user?.role === 'super_admin', `role=${r.j?.user?.role}`)
check('legacy login user._id is string', typeof r.j?.user?._id === 'string')
check('legacy login sets qa_refresh cookie', !!r.cookie)
const ownerCookie = r.cookie
r = await req('GET', '/api/auth/WhoAmI', null, null, ownerCookie)
check('WhoAmI via cookie', r.status === 200 && r.j?.user?.username === uname, `status=${r.status}`)

// --- Classes --------------------------------------------------------------------
r = await req('POST', '/api/classes/create', { name: 'Fasalka 1', level: '1' }, null, ownerCookie)
check('POST /classes/create 201 + classData', r.status === 201 && !!r.j?.classData?._id && !!r.j?.class, `status=${r.status}`)
const classId = r.j?.classData?._id
r = await req('GET', '/api/classes/getAll', null, null, ownerCookie)
check('GET /classes/getAll shape', r.status === 200 && Array.isArray(r.j?.classes), `status=${r.status} n=${r.j?.classes?.length}`)

// --- Teachers -------------------------------------------------------------------
r = await req('POST', '/api/teachers/create', {
  name: 'Macalin Axmed', number: '0611000001', email: 'mt1@leg.so', subject: 'Quran',
  assignedClasses: [classId],
}, null, ownerCookie)
check('POST /teachers/create 201', r.status === 201 && r.j?.teacher?.name === 'Macalin Axmed', `status=${r.status} ${JSON.stringify(r.j).slice(0, 200)}`)
const teacherId = r.j?.teacher?._id

// --- Students -------------------------------------------------------------------
r = await req('POST', '/api/students/create', {
  fullname: 'Arday Cali', age: 10, gender: 'male',
  motherNumber: '0611000002', fatherNumber: '0611000003', classId,
}, null, ownerCookie)
check('POST /students/create 201', r.status === 201 && r.j?.student?.fullname === 'Arday Cali', `status=${r.status} ${JSON.stringify(r.j).slice(0, 200)}`)
const studentId = r.j?.student?._id
r = await req('GET', `/api/students/getId/${studentId}`, null, null, ownerCookie)
check('GET /students/getId populated detail', r.status === 200 && Array.isArray(r.j?.student?.examRecords) && r.j?.student?.class?.name === 'Fasalka 1', `status=${r.status}`)
r = await req('GET', `/api/students/class/${classId}`, null, null, ownerCookie)
check('GET /students/class/:id', r.status === 200 && r.j?.students?.length >= 1, `status=${r.status}`)

// Bulk create (JSON mode)
r = await req('POST', '/api/students/create-multiple', {
  classId,
  students: [{ fullname: 'Arday Faadumo', age: 9, gender: 'female', motherNumber: '0612000002', fatherNumber: '0612000003' }],
}, null, ownerCookie)
check('POST /students/create-multiple JSON', r.status === 201 && r.j?.students?.length === 1, `status=${r.status} ${JSON.stringify(r.j).slice(0, 200)}`)
const student2Id = r.j?.students?.[0]?._id

// --- Subjects (+ broken-frontend alias) -----------------------------------------
r = await req('POST', '/api/subjects/create', { name: 'Quran', code: 'QUR' }, null, ownerCookie)
const subjectId = r.j?.subject?._id || r.j?._id
check('POST /subjects/create superset shape', r.status === 201 && !!subjectId, `status=${r.status}`)
r = await req('GET', `/api/subject/${subjectId}`, null, null, ownerCookie)
check('GET /api/subject/:id alias', r.status === 200 && (r.j?.subject?._id === subjectId), `status=${r.status}`)
r = await req('GET', `/api/api/subject/${subjectId}`, null, null, ownerCookie)
check('GET /api/api/subject/:id (subjectsStore path)', r.status === 200, `status=${r.status}`)

// --- Attendance -------------------------------------------------------------------
r = await req('POST', '/api/attendance/create', {
  classId, date: '2026-09-01',
  students: [{ student: studentId, status: 'present' }, { student: student2Id, status: 'absent' }],
}, null, ownerCookie)
check('POST /attendance/create', r.status === 201 && !!r.j?.attendance, `status=${r.status} ${JSON.stringify(r.j).slice(0, 200)}`)
r = await req('GET', `/api/attendance/get/${classId}/2026-09-01`, null, null, ownerCookie)
check('GET /attendance/get/:classId/:date', r.status === 200 && r.j?.attendance?.students?.length === 2, `status=${r.status}`)
r = await req('GET', '/api/attendance/getAll', null, null, ownerCookie)
check('GET /attendance/getAll (frontend flat)', r.status === 200 && r.j?.attendance?.length >= 2, `status=${r.status} n=${r.j?.attendance?.length}`)

// --- Exams ------------------------------------------------------------------------
const examBody = { studentId, classId, teacher: teacherId, subjectId, examType: 'oral', date: '2026-09-02', obtainedMarks: 8, totalMarks: 10 }
r = await req('POST', '/api/exams/create', examBody, null, ownerCookie)
check('POST /exams/create exam+data keys', r.status === 201 && !!r.j?.exam && !!r.j?.data, `status=${r.status} ${JSON.stringify(r.j).slice(0, 200)}`)
r = await req('POST', '/api/exams/create', examBody, null, ownerCookie)
check('duplicate exam rejected 400', r.status === 400 && r.j?.success === false, `status=${r.status}`)
r = await req('GET', `/api/exams/student/${studentId}/report`, null, null, ownerCookie)
check('GET exam report alias', r.status === 200 && Array.isArray(r.j?.exams), `status=${r.status}`)

// --- Daily Quran ------------------------------------------------------------------
const dailyBody = { studentId, classId, date: '2026-09-03', status: 'gartay', surah: 'Al-Fatiha', fromVerse: '1', toVerse: '7' }
r = await req('POST', '/api/dailyQuran/create', dailyBody, null, ownerCookie)
check('POST /dailyQuran/create', r.status === 201 && r.j?.data?.status === 'gartay', `status=${r.status} ${JSON.stringify(r.j).slice(0, 200)}`)
r = await req('POST', '/api/dailyQuran/create', dailyBody, null, ownerCookie)
check('duplicate daily quran 400 w/ existing data', r.status === 400 && !!r.j?.data, `status=${r.status}`)
r = await req('GET', `/api/dailyQuran/class/${classId}/date/2026-09-03`, null, null, ownerCookie)
check('GET daily class-date statistics', r.status === 200 && !!r.j?.data?.statistics, `status=${r.status} total=${r.j?.data?.statistics?.total}`)
r = await req('GET', `/api/dailyQuran/class/${classId}`, null, null, ownerCookie)
check('GET /dailyQuran/class/:id alias (array data)', r.status === 200 && Array.isArray(r.j?.data), `status=${r.status}`)

// --- Fees / salaries / finance ------------------------------------------------------
r = await req('POST', '/api/fees/create', { studentId, classId, month: 9, year: 2026, amount: 100 }, null, ownerCookie)
check('POST /fees/create 201', r.status === 201 && r.j?.feeRecord?.amount === 100, `status=${r.status} ${JSON.stringify(r.j).slice(0, 200)}`)
r = await req('POST', '/api/fees/create', { studentId, classId, month: 9, year: 2026, amount: 100 }, null, ownerCookie)
check('POST /fees/create duplicate 200', r.status === 200, `status=${r.status}`)
r = await req('GET', '/api/fees/statistics?month=9&year=2026', null, null, ownerCookie)
check('GET /fees/statistics', r.status === 200 && r.j?.statistics?.totalFees >= 1, `status=${r.status}`)
r = await req('POST', '/api/salaries/create', { teacherId, amount: 500, bonus: 50, deductions: 10, month: 9, year: 2026 }, null, ownerCookie)
check('POST /salaries/create totalAmount', r.status === 201 && r.j?.salaryRecord?.totalAmount === 540, `status=${r.status} ${JSON.stringify(r.j).slice(0, 200)}`)
r = await req('GET', '/api/finance/summary?month=9&year=2026', null, null, ownerCookie)
check('GET /finance/summary', r.status === 200 && !!r.j?.summary, `status=${r.status}`)
r = await req('GET', '/api/finance/yearly-breakdown?year=2026', null, null, ownerCookie)
check('GET /finance/yearly-breakdown', r.status === 200 && r.j?.yearlyBreakdown?.monthlyBreakdown?.length === 12, `status=${r.status}`)

// --- Family fees ------------------------------------------------------------------
r = await req('POST', '/api/family-fees/create', {
  familyName: 'Qoyska Cali', month: 9, year: 2026, totalAmount: 200, paidAmount: 200,
  students: [studentId, student2Id],
}, null, ownerCookie)
check('POST /family-fees/create', r.status === 201 && !!r.j?.familyFee, `status=${r.status} ${JSON.stringify(r.j).slice(0, 300)}`)
const familyFeeId = r.j?.familyFee?._id
r = await req('GET', '/api/family-fees/statistics?month=9&year=2026', null, null, ownerCookie)
check('GET /family-fees/statistics (dispatcher static wins)', r.status === 200 && !!r.j?.statistics, `status=${r.status}`)
r = await req('GET', `/api/family-fees/${familyFeeId}`, null, null, ownerCookie)
check('GET /family-fees/:id', r.status === 200 && r.j?.familyFee?._id === familyFeeId, `status=${r.status}`)

// --- Halaqas / lessons / discipline / health --------------------------------------
r = await req('POST', '/api/halaqas/create', { name: 'Xalqada Hormuud', teacher: teacherId, students: [studentId] }, null, ownerCookie)
check('POST /halaqas/create', r.status === 201 && !!(r.j?.halaqa || r.j?._id), `status=${r.status} ${JSON.stringify(r.j).slice(0, 300)}`)
const halaqaId = r.j?.halaqa?._id || r.j?._id
r = await req('GET', '/api/halaqas/getAll', null, null, ownerCookie)
check('GET /halaqas/getAll bare array', r.status === 200 && Array.isArray(r.j) && r.j.length >= 1, `status=${r.status}`)
r = await req('POST', '/api/lesson-records/subcis', { halaqaId, date: '2026-09-04', subci: { title: 'Casharka 1' } }, null, ownerCookie)
check('POST /lesson-records/subcis', r.status === 201 && !!r.j?._id, `status=${r.status} ${JSON.stringify(r.j).slice(0, 300)}`)
r = await req('GET', `/api/lesson-records/halaqa/${halaqaId}`, null, null, ownerCookie)
check('GET /lesson-records/halaqa/:id bare array', r.status === 200 && Array.isArray(r.j), `status=${r.status}`)
r = await req('POST', '/api/discipline/create', { student: studentId, date: '2026-09-04', type: 'late', description: 'Daahitaan' }, null, ownerCookie)
check('POST /discipline/create bare record', r.status === 201 && !!r.j?._id, `status=${r.status} ${JSON.stringify(r.j).slice(0, 300)}`)
r = await req('GET', '/api/discipline/getAll', null, null, ownerCookie)
check('GET /discipline/getAll bare array', r.status === 200 && Array.isArray(r.j), `status=${r.status}`)
r = await req('POST', '/api/health/create', { studentId, date: '2026-09-04', condition: 'qandho', treated: true, note: 'daawo' }, null, ownerCookie)
check('POST /health/create', r.status === 201 && !!r.j?.healthRecord, `status=${r.status} ${JSON.stringify(r.j).slice(0, 300)}`)
r = await req('GET', `/api/health/getStudent/${studentId}`, null, null, ownerCookie)
check('GET /health/getStudent/:id', r.status === 200 && Array.isArray(r.j?.studentHealthRecords), `status=${r.status}`)

// --- Teacher attendance (both mounts) ----------------------------------------------
r = await req('POST', '/api/teachersAttendance/create', { teacherId, date: '2026-09-04', status: 'present' }, null, ownerCookie)
check('POST /teachersAttendance/create data key', r.status === 201 && !!r.j?.data, `status=${r.status} ${JSON.stringify(r.j).slice(0, 300)}`)
const taId = r.j?.data?._id
r = await req('PUT', '/api/teacher-attendance/update', { id: taId, status: 'late' }, null, ownerCookie)
check('PUT /teacher-attendance/update body-id', r.status === 200 && r.j?.data?.status === 'late', `status=${r.status} ${JSON.stringify(r.j).slice(0, 300)}`)
r = await req('GET', '/api/teachersAttendance/get?date=2026-09-04', null, null, ownerCookie)
check('GET /teachersAttendance/get?date=', r.status === 200 && Array.isArray(r.j?.data), `status=${r.status}`)

// --- Teacher account: scoped reads, blocked mutations ------------------------------
r = await req('POST', '/api/auth/signUp', { username: `${uname}t`, password: 'Pass12345', email: 'mt1@leg.so', role: 'teacher' }, null, ownerCookie)
check('owner creates teacher login user', r.status === 201 && r.j?.user?.role === 'teacher', `status=${r.status} ${JSON.stringify(r.j).slice(0, 300)}`)
r = await req('POST', '/api/auth/login', { email: 'mt1@leg.so', password: 'Pass12345' })
const teacherCookie = r.cookie
check('teacher legacy login', r.status === 200 && !!teacherCookie, `status=${r.status}`)
r = await req('GET', '/api/classes/getAll', null, null, teacherCookie)
check('teacher sees assigned classes only', r.status === 200 && r.j?.classes?.some((c) => c._id === classId), `status=${r.status} n=${r.j?.classes?.length}`)
r = await req('POST', '/api/students/create', { fullname: 'Blocked', motherNumber: '1', fatherNumber: '2', classId }, null, teacherCookie)
check('teacher cannot create students (403)', r.status === 403, `status=${r.status}`)

// --- Tenant isolation ---------------------------------------------------------------
const uname2 = uniq('legown2')
r = await req('POST', '/api/v1/auth/register', {
  fullName: 'Other Owner', username: uname2, phoneNumber: '+252612345679', email: `${uname2}@test.so`,
  password: 'Pass12345', schoolName: 'Other Madrasa', schoolAddress: '2 Street',
  countryOrRegion: 'Somalia', administrativeArea: 'Puntland', city: 'Garowe',
  schoolPhoneNumber: '+252900000002', schoolEmail: `${uname2}@school.so`,
})
const app2 = r.j?.data?.application?.id
r = await req('POST', `/api/v1/platform/applications/${app2}/approve`, {}, adminToken)
r = await req('POST', '/api/auth/login', { email: `${uname2}@test.so`, password: 'Pass12345' })
const otherCookie = r.cookie
r = await req('GET', `/api/students/getId/${studentId}`, null, null, otherCookie)
check('cross-tenant student read blocked', r.status === 404, `status=${r.status}`)

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL LEGACY E2E CHECKS PASSED')
process.exit(failures ? 1 : 0)
