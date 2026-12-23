// Quranic Academy API E2E suite (live server, seeded fresh DB expected).
// Usage:  E2E_BASE=http://127.0.0.1:8099/api/v1 node scripts/e2e.mjs
// Server must have SUPER_ADMIN_PASSWORD=Admin12345 (or set E2E_ADMIN_PASSWORD).
const BASE = process.env.E2E_BASE || 'http://127.0.0.1:8099/api/v1'
const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD || 'Admin12345'
let failures = 0
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!cond) failures++ }

async function req(method, path, body, token, cookie) {
  const r = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(cookie ? { Cookie: `qa_refresh=${cookie}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const j = await r.json().catch(() => ({}))
  const setCookies = typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [r.headers.get('set-cookie') || '']
  const refreshCookie = (setCookies || []).map((c) => (c || '').match(/qa_refresh=([^;]*)/)?.[1]).find(Boolean) || ''
  const rawSetCookie = (setCookies || []).find((c) => (c || '').startsWith('qa_refresh=')) || ''
  return { status: r.status, j, refreshCookie, rawSetCookie }
}

// --- Locations ---------------------------------------------------------------
let r = await req('GET', '/public/locations')
const countries = r.j?.data?.countries || []
check('locations endpoint', r.status === 200 && countries.length === 2, `status=${r.status} countries=${countries.map((c) => c.name)}`)
const somalia = countries.find((c) => c.name === 'Somalia')
check('Puntland is area of Somalia (not country)', !!somalia?.areas?.find((a) => a.name === 'Puntland'))
check('Somaliland cities count 14', countries.find((c) => c.name === 'Somaliland')?.areas[0]?.cities?.length === 14)

// --- Registration A ----------------------------------------------------------
const regA = { fullName: 'Owner A', username: 'owner_a', phoneNumber: '+252612345678', email: 'owner.a@test.so', password: 'Pass12345', schoolName: 'Madrasa A', schoolAddress: '1 Street A', countryOrRegion: 'Somalia', administrativeArea: 'Puntland', city: 'Garowe', schoolPhoneNumber: '+252900000001', schoolEmail: 'madrasa.a@test.so' }
r = await req('POST', '/auth/register', regA)
check('register A 201', r.status === 201, `status=${r.status}`)
const refA = r.j?.data?.application?.reference
check('application reference issued', !!refA, refA)

r = await req('POST', '/auth/register', { ...regA, username: 'other_name' })
check('duplicate email rejected', r.status >= 400, `status=${r.status}`)

// Pending owner: login works (status page), tenant/platform blocked.
r = await req('POST', '/auth/login', { login: 'owner_a', password: 'Pass12345' })
const tokenPending = r.j?.data?.token
check('pending owner can login (to status page)', r.status === 200 && !!tokenPending, `status=${r.status}`)
r = await req('GET', '/school/dashboard', null, tokenPending)
check('pending owner BLOCKED from school dashboard', r.status === 403, `status=${r.status}`)
r = await req('GET', '/platform/dashboard', null, tokenPending)
check('pending owner BLOCKED from platform', r.status === 403, `status=${r.status}`)

// --- Super admin approval ----------------------------------------------------
r = await req('POST', '/auth/login', { login: 'superadmin', password: ADMIN_PASS })
const adminToken = r.j?.data?.token
check('superadmin login', r.status === 200 && !!adminToken, `status=${r.status} role=${r.j?.data?.user?.role}`)

r = await req('GET', '/platform/applications?status=pending', null, adminToken)
const appA = (r.j?.data?.applications || []).find((a) => a.reference === refA)
check('superadmin sees pending application', !!appA, `count=${r.j?.data?.applications?.length}`)

r = await req('POST', `/platform/applications/${appA.id}/approve`, {}, adminToken)
const schoolAId = r.j?.data?.school?.id
check('approve A', r.status === 200 && !!schoolAId, `status=${r.status} slug=${r.j?.data?.school?.schoolSlug}`)

r = await req('POST', `/platform/applications/${appA.id}/approve`, {}, adminToken)
check('re-approve idempotent (same school)', r.status === 200 && r.j?.data?.school?.id === schoolAId, `school=${r.j?.data?.school?.id}`)

r = await req('POST', '/auth/login', { login: 'owner_a', password: 'Pass12345' })
const tokenA = r.j?.data?.token
check('owner A login after approval, active', r.status === 200 && r.j?.data?.user?.accountStatus === 'active' && r.j?.data?.user?.schoolId === schoolAId)
r = await req('GET', '/school/dashboard', null, tokenA)
check('owner A school dashboard OK', r.status === 200 && r.j?.data?.totalStudents === 0, `status=${r.status}`)
r = await req('GET', '/platform/dashboard', null, tokenA)
check('school owner BLOCKED from platform', r.status === 403, `status=${r.status}`)

// --- Teacher / class / student in A ------------------------------------------
r = await req('POST', '/school/teachers', { fullName: 'Teacher A', username: 'teacher_a', email: 'teacher.a@test.so', phoneNumber: '+252612345679', password: 'Teach12345', subject: 'Quran' }, tokenA)
check('create teacher A', r.status === 201, `status=${r.status}`)
const teacherAId = r.j?.data?.teacher?.id
r = await req('POST', '/auth/login', { login: 'teacher_a', password: 'Teach12345' })
const tokenTeacherA = r.j?.data?.token
check('teacher A login', !!tokenTeacherA && r.j?.data?.user?.role === 'teacher')

r = await req('POST', '/school/classes', { name: 'Class A1', level: 'Beginner', teacherId: teacherAId, isActive: true }, tokenA)
check('create class A', r.status === 201, `status=${r.status}`)
const classAId = r.j?.data?.class?.id

r = await req('POST', '/school/students', { fullName: 'Student A1', age: 10, gender: 'female', classId: classAId, motherNumber: '+252611111111', fatherNumber: '+252622222222', status: 'active' }, tokenA)
check('create student A', r.status === 201, `status=${r.status}`)
const studentAId = r.j?.data?.student?.id

r = await req('POST', '/school/students', { fullName: 'Smuggle', schoolId: 9999, status: 'active' }, tokenA)
check('frontend schoolId ignored on create', r.j?.data?.student?.schoolId === schoolAId, `schoolId=${r.j?.data?.student?.schoolId}`)

r = await req('POST', '/teacher/attendance', { studentId: studentAId, date: '2026-12-14', status: 'present' }, tokenTeacherA)
check('teacher marks own student attendance', r.status === 200, `status=${r.status}`)
r = await req('POST', '/teacher/quran', { studentId: studentAId, surah: 'Al-Fatiha', ayahFrom: '1', ayahTo: '7', type: 'sabaq', date: '2026-12-14' }, tokenTeacherA)
check('teacher creates quran record (201 Created)', r.status === 201, `status=${r.status}`)

// --- School B + tenant isolation ---------------------------------------------
const regB = { ...regA, fullName: 'Owner B', username: 'owner_b', email: 'owner.b@test.so', schoolName: 'Madrasa B', city: 'Hargeisa', countryOrRegion: 'Somaliland', administrativeArea: 'Somaliland' }
r = await req('POST', '/auth/register', regB)
check('register B', r.status === 201, `status=${r.status}`)
const refB = r.j?.data?.application?.reference
r = await req('GET', '/platform/applications?status=pending', null, adminToken)
const appB = (r.j?.data?.applications || []).find((a) => a.reference === refB)
r = await req('POST', `/platform/applications/${appB.id}/approve`, {}, adminToken)
const schoolBId = r.j?.data?.school?.id
check('approve B distinct tenant', !!schoolBId && schoolBId !== schoolAId, `B=${schoolBId} A=${schoolAId}`)
r = await req('POST', '/auth/login', { login: 'owner_b', password: 'Pass12345' })
const tokenB = r.j?.data?.token
r = await req('POST', '/school/students', { fullName: 'Student B1', age: 9, status: 'active' }, tokenB)
const studentBId = r.j?.data?.student?.id
check('create student B', r.status === 201 && !!studentBId)

r = await req('GET', `/school/students/${studentBId}`, null, tokenA)
check('A cannot READ B student (404)', r.status === 404, `status=${r.status}`)
r = await req('PUT', `/school/students/${studentBId}`, { fullName: 'HACKED' }, tokenA)
check('A cannot UPDATE B student (404)', r.status === 404, `status=${r.status}`)
r = await req('DELETE', `/school/students/${studentBId}`, null, tokenA)
check('A cannot DELETE B student (404)', r.status === 404, `status=${r.status}`)
r = await req('GET', '/school/students', null, tokenTeacherA)
check('teacher A sees only own-class students', r.status === 200 && r.j?.data?.students?.length === 1 && r.j?.data?.students?.[0]?.id === studentAId, `count=${r.j?.data?.students?.length}`)
r = await req('GET', '/teacher/dashboard', null, tokenTeacherA)
const recentNames = (r.j?.data?.recentStudents || []).map((s) => s.fullName)
check('teacher dashboard recentStudents scoped to own students', r.status === 200 && recentNames.length === 1 && recentNames[0] === 'Student A1', `recent=${JSON.stringify(recentNames)}`)
r = await req('GET', `/school/students/${studentBId}`, null, tokenB)
check('B student untouched after A attacks', r.status === 200 && r.j?.data?.student?.fullName === 'Student B1', `name=${r.j?.data?.student?.fullName}`)

// --- Rejection flow ------------------------------------------------------------
const regC = { ...regA, fullName: 'Owner C', username: 'owner_c', email: 'owner.c@test.so', schoolName: 'Madrasa C' }
r = await req('POST', '/auth/register', regC); const refC = r.j?.data?.application?.reference
r = await req('GET', '/platform/applications?status=pending', null, adminToken)
const appC = (r.j?.data?.applications || []).find((a) => a.reference === refC)
r = await req('POST', `/platform/applications/${appC.id}/reject`, { reason: 'Incomplete documents' }, adminToken)
check('reject C with reason', r.status === 200 && r.j?.data?.application?.status === 'rejected', `status=${r.status}`)
r = await req('POST', '/auth/login', { login: 'owner_c', password: 'Pass12345' })
r = await req('GET', '/school/dashboard', null, r.j?.data?.token)
check('rejected owner BLOCKED from dashboard', r.status === 403, `status=${r.status}`)

r = await req('GET', `/public/application-status/${refA}`)
check('public status lookup A=approved', r.status === 200 && r.j?.data?.application?.status === 'approved', `status=${r.j?.data?.application?.status}`)

// --- Refresh-token security ----------------------------------------------------
r = await req('POST', '/auth/login', { login: 'owner_a', password: 'Pass12345' })
const cookie1 = r.refreshCookie
check('login sets HttpOnly qa_refresh cookie', !!cookie1 && /HttpOnly/i.test(r.rawSetCookie), `set-cookie=${r.rawSetCookie ? 'present' : 'missing'}`)
check('access token differs from refresh token', !!r.j?.data?.token && r.j?.data?.token !== cookie1)

r = await req('POST', '/auth/refresh', {}, null, cookie1)
const cookie2 = r.refreshCookie
check('refresh rotates token', r.status === 200 && !!cookie2 && cookie2 !== cookie1 && !!r.j?.data?.token, `status=${r.status}`)
r = await req('GET', '/auth/me', null, r.j?.data?.token)
check('rotated access token works on /me', r.status === 200 && r.j?.data?.user?.username === 'owner_a', `status=${r.status}`)

r = await req('POST', '/auth/refresh', {}, null, cookie1)
check('reused (rotated-out) refresh token rejected 401', r.status === 401, `status=${r.status}`)
r = await req('POST', '/auth/refresh', {}, null, cookie2)
check('reuse detection revokes whole family (401)', r.status === 401, `status=${r.status}`)
r = await req('POST', '/auth/refresh', {})
check('refresh without cookie rejected 401', r.status === 401, `status=${r.status}`)

// Logout revocation
r = await req('POST', '/auth/login', { login: 'owner_a', password: 'Pass12345' })
const cookieL = r.refreshCookie
r = await req('POST', '/auth/logout', {}, null, cookieL)
check('logout succeeds', r.status === 200, `status=${r.status}`)
r = await req('POST', '/auth/refresh', {}, null, cookieL)
check('refresh after logout rejected 401', r.status === 401, `status=${r.status}`)

// --- Suspension ----------------------------------------------------------------
r = await req('POST', '/auth/login', { login: 'owner_b', password: 'Pass12345' })
const cookieB = r.refreshCookie
r = await req('POST', `/platform/schools/${schoolBId}/suspend`, {}, adminToken)
check('suspend B', r.status === 200 && r.j?.data?.school?.status === 'suspended', `status=${r.status}`)
r = await req('GET', '/school/dashboard', null, tokenB)
check('suspended B owner BLOCKED from dashboard', r.status === 403, `status=${r.status}`)
r = await req('POST', '/auth/refresh', {}, null, cookieB)
check('suspended B refresh token revoked (401)', r.status === 401, `status=${r.status}`)
r = await req('POST', `/platform/schools/${schoolBId}/activate`, {}, adminToken)
check('reactivate B', r.status === 200, `status=${r.status}`)
r = await req('POST', '/auth/login', { login: 'owner_b', password: 'Pass12345' })
const tokenB2 = r.j?.data?.token
r = await req('GET', '/school/dashboard', null, tokenB2)
check('reactivated B owner regains access via fresh login', r.status === 200, `status=${r.status}`)

console.log(failures === 0 ? '\nALL E2E CHECKS PASSED' : `\n${failures} FAILURES`)
process.exit(failures ? 1 : 0)
