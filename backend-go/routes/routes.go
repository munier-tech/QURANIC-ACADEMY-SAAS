package routes

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"quranic-academy/config"
	"quranic-academy/handlers"
	"quranic-academy/middleware"
	"quranic-academy/models"
	"quranic-academy/repositories"
	"quranic-academy/services"
)

func Setup(cfg config.Config, h *handlers.Handler, users *repositories.UserRepo, legacyAuth *services.LegacyAuthService, sessions *repositories.SessionRepo) *gin.Engine {
	r := gin.Default()
	r.Use(middleware.CORS(cfg))

	// ---- Legacy Node API (/api/*) -------------------------------------------
	// Faithful restoration of the original Express mounts/paths used by the
	// Luqmaan dashboards. Mixed static/param segments are served by per-resource
	// dispatch handlers (the /*rest catch-all) because Gin rejects static and
	// wildcard siblings under the same parent.
	legacy := r.Group("/api")
	legacy.Use(middleware.CORS(cfg))

	// Public diagnostics, mirroring Node's GET / and GET /health.
	r.GET("/api", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message":   "School Management System API is running!",
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		})
	})
	r.GET("/api/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":    "healthy",
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		})
	})

	ownerAdmin := middleware.RequireLegacyRole(models.RolePlatformSuperAdmin, models.RoleSchoolOwner, models.RoleSchoolAdmin)
	// School financial endpoints: platform_super_admin is excluded on purpose.
	// Platform administration is separate from school operations; a platform
	// admin receives no school-level financial access (fees, family fees,
	// salaries, finance) in any tenant.
	schoolOwnerAdmin := middleware.RequireLegacyRole(models.RoleSchoolOwner, models.RoleSchoolAdmin)
	schoolOwnerOnly := middleware.RequireLegacyRole(models.RoleSchoolOwner)

	// Public auth endpoints (no auth required)
	legacyAuthGroup := legacy.Group("/auth")
	legacyAuthGroup.POST("/signUp", h.LegacySignUp)
	legacyAuthGroup.POST("/login", h.LegacyLogin)
	legacyAuthGroup.POST("/forgot-password", h.LegacyForgotPassword)
	legacyAuthGroup.POST("/forgotPassword", h.LegacyForgotPassword)
	legacyAuthGroup.POST("/reset-password", h.LegacyResetPassword)
	legacyAuthGroup.POST("/resetPassword", h.LegacyResetPassword)

	// Protected legacy routes - require legacy auth (Bearer or qa_refresh cookie)
	legacyProtected := legacy.Group("/")
	legacyProtected.Use(middleware.LegacyAuthenticate(cfg, users, legacyAuth, sessions))
	legacyProtected.Use(middleware.NoCache())

	legacyProtected.POST("/auth/logout", h.LegacyLogout)
	legacyProtected.GET("/auth/WhoAmI", h.LegacyWhoAmI)
	legacyProtected.GET("/auth/me", h.LegacyMe)
	// legacyProtected.GET("/auth", ownerAdmin, h.LegacyListUsers)
	// legacyProtected.GET("/auth/", ownerAdmin, h.LegacyListUsers)
	legacyProtected.PUT("/auth/update/:userId", h.LegacyUpdateUser)
	legacyProtected.DELETE("/auth/delete/:userId", ownerAdmin, h.LegacyDeleteUser)
	// LUQMAAN auth profile/devices (owner/school_admin admin-equivalent + self)
	legacyProtected.PUT("/auth/profile", h.LegacyUpdateOwnProfile)
	legacyProtected.PUT("/auth/change-password", h.LegacyChangeOwnPassword)
	legacyProtected.GET("/auth/sessions", h.LegacyOwnSessions)
	legacyProtected.GET("/auth/users/:id/devices", h.LegacyUserDevices)
	legacyProtected.GET("/auth/users/:id/devices/:deviceId/history", h.LegacyDeviceHistory)
	legacyProtected.DELETE("/auth/users/:id/devices/:deviceId", h.LegacyRevokeDevice)
	legacyProtected.DELETE("/auth/users/:id/sessions", schoolOwnerAdmin, h.LegacyRevokeAllUserSessions)
	legacyProtected.PUT("/auth/users/:id/login-enabled", schoolOwnerAdmin, h.LegacySetLoginEnabled)
	legacyProtected.PUT("/auth/users/:id/password", schoolOwnerAdmin, h.LegacyAdminResetPassword)
	// // Owner-only teacher creation (UserManagement modal); school comes
	// from the authenticated owner, role is forced to teacher server-side.
	legacyProtected.POST("/auth/signUpAs", h.LegacySignUpAsHandler)

	// Teachers (Node teacherRoute)
	legacyProtected.GET("/teachers/get", h.LegacyListTeachers)
	legacyProtected.GET("/teachers/getId/:teacherId", h.LegacyGetTeacher)
	legacyProtected.POST("/teachers/create", ownerAdmin, h.LegacyCreateTeacher)
	legacyProtected.PUT("/teachers/update/:teacherId", ownerAdmin, h.LegacyUpdateTeacher)
	legacyProtected.DELETE("/teachers/delete/:teacherId", ownerAdmin, h.LegacyDeleteTeacher)

	// Students (Node studentsRoute dispatcher: /create, /create-multiple,
	// /getAll, /getId/:id, /class/:classId, /update/:id, /delete/:id,
	// /:studentId/:classId, fee endpoints)
	studentsGroup := legacyProtected.Group("/students")
	studentsGroup.GET("", h.LegacyStudentsDispatch)
	studentsGroup.GET("/*rest", h.LegacyStudentsDispatch)
	studentsGroup.POST("/*rest", h.LegacyStudentsDispatch)
	studentsGroup.PUT("/*rest", h.LegacyStudentsDispatch)
	studentsGroup.PATCH("/*rest", h.LegacyStudentsDispatch)
	studentsGroup.DELETE("/*rest", h.LegacyStudentsDispatch)

	// Classes (Node classRoute dispatcher: /create, /getAll, /getId/:id,
	// /getAttendance/:id, /getStudents/:classId + frontend /:id/students,
	// /update/:id, /delete/:id, student assign/remove, assign-teacher)
	classesGroup := legacyProtected.Group("/classes")
	classesGroup.GET("", h.LegacyClassesDispatch)
	classesGroup.GET("/*rest", h.LegacyClassesDispatch)
	classesGroup.POST("/*rest", h.LegacyClassesDispatch)
	classesGroup.PUT("/*rest", h.LegacyClassesDispatch)
	classesGroup.DELETE("/*rest", h.LegacyClassesDispatch)

	// Subjects (Node subjectsRoute; /subject/:id alias used by subjectsStore)
	subjectsGroup := legacyProtected.Group("/subjects")
	subjectsGroup.GET("", h.LegacySubjectsDispatch)
	subjectsGroup.GET("/*rest", h.LegacySubjectsDispatch)
	subjectsGroup.POST("/*rest", h.LegacySubjectsDispatch)
	subjectsGroup.PUT("/*rest", h.LegacySubjectsDispatch)
	subjectsGroup.DELETE("/*rest", h.LegacySubjectsDispatch)
	subjectsGroup.PATCH("/*rest", h.LegacySubjectsDispatch)
	subjectAliasGroup := legacyProtected.Group("/subject")
	subjectAliasGroup.GET("", h.LegacySubjectsDispatch)
	subjectAliasGroup.GET("/*rest", h.LegacySubjectsDispatch)
	// subjectsStore prepends "/api" onto the "/api" axios baseURL, producing
	// /api/api/subject/:id — support that literal path as well.
	subjectDoubleGroup := legacyProtected.Group("/api/subject")
	subjectDoubleGroup.GET("", h.LegacySubjectsDispatch)
	subjectDoubleGroup.GET("/*rest", h.LegacySubjectsDispatch)

	// Attendance (Node attendanceRoute + frontend flat list/detail)
	legacyProtected.POST("/attendance/create", h.LegacyCreateAttendance)
	legacyProtected.GET("/attendance/get/:classId/:date", h.LegacyGetAttendanceDay)
	legacyProtected.GET("/attendance/getAll", h.LegacyListAttendanceFlat)
	legacyProtected.GET("/attendance/getById/:attendanceId", h.LegacyGetAttendanceRow)
	legacyProtected.PUT("/attendance/update/:attendanceId", h.LegacyUpdateAttendance)
	legacyProtected.DELETE("/attendance/delete/:attendanceId", h.LegacyDeleteAttendance)

	legacyProtected.POST("/attendance/individual", h.LegacyAttendanceIndividual)
	legacyProtected.POST("/attendance/bulk-create", h.LegacyAttendanceBulkCreate)
	legacyProtected.GET("/attendance/class/:classId", h.LegacyClassAttendance)
	legacyProtected.GET("/attendance/student/:studentId", h.LegacyStudentAttendance)
	legacyProtected.GET("/attendance/report/class/:classId", h.LegacyAttendanceClassReport)
	legacyProtected.GET("/attendance/report/student/:studentId", h.LegacyAttendanceStudentReport)
	studentFeesGroup := legacyProtected.Group("/student-fees")
	studentFeesGroup.GET("", h.LegacyStudentFeesDispatch)
	studentFeesGroup.GET("/*rest", h.LegacyStudentFeesDispatch)
	studentFeesGroup.POST("/*rest", h.LegacyStudentFeesDispatch)
	studentFeesGroup.PUT("/*rest", h.LegacyStudentFeesDispatch)
	studentFeesGroup.DELETE("/*rest", h.LegacyStudentFeesDispatch)
	lessonReportGroup := legacyProtected.Group("/lesson-records/report")
	lessonReportGroup.GET("", h.LegacyLessonReportsDispatch)
	lessonReportGroup.GET("/*rest", h.LegacyLessonReportsDispatch)

	// Exams (Node examRouter dispatcher: legacy single-student endpoints
	// /create, /createClassExam, /student, /classExams, /student/:id/report,
	// /update/:id, /delete/:id plus LUQMAAN module exams: /, /draft,
	// /:id, /:id/results, /:id/publish, /:id/status, /report/class|student)
	examsGroup := legacyProtected.Group("/exams")
	examsGroup.GET("", h.LegacyModuleExamsDispatch)
	examsGroup.GET("/*rest", h.LegacyModuleExamsDispatch)
	examsGroup.POST("/*rest", h.LegacyModuleExamsDispatch)
	examsGroup.PUT("/*rest", h.LegacyModuleExamsDispatch)
	examsGroup.PATCH("/*rest", h.LegacyModuleExamsDispatch)
	examsGroup.DELETE("/*rest", h.LegacyModuleExamsDispatch)

	// Fees (Node feeRoute; school owner/school_admin only — no platform)
	legacyProtected.POST("/fees/create", schoolOwnerAdmin, h.LegacyCreateFee)
	legacyProtected.POST("/fees/create-class", schoolOwnerAdmin, h.LegacyCreateClassFees)
	legacyProtected.GET("/fees/getAll", schoolOwnerAdmin, h.LegacyListFees)
	legacyProtected.GET("/fees/students/class/:classId", schoolOwnerAdmin, h.LegacyFeeStudentsByClass)
	legacyProtected.GET("/fees/student/:studentId", schoolOwnerAdmin, h.LegacyStudentFees)
	legacyProtected.PUT("/fees/update/:feeId", schoolOwnerAdmin, h.LegacyUpdateFee)
	legacyProtected.DELETE("/fees/delete/:feeId", schoolOwnerAdmin, h.LegacyDeleteFee)
	legacyProtected.GET("/fees/statistics", schoolOwnerAdmin, h.LegacyFeeStatistics)

	// Family fees (Node familyFeeRoute dispatcher; school owner/school_admin only)
	familyFeesGroup := legacyProtected.Group("/family-fees")
	familyFeesGroup.Use(schoolOwnerAdmin)
	familyFeesGroup.GET("", h.LegacyFamilyFeesDispatch)
	familyFeesGroup.GET("/*rest", h.LegacyFamilyFeesDispatch)
	familyFeesGroup.POST("/*rest", h.LegacyFamilyFeesDispatch)
	familyFeesGroup.PUT("/*rest", h.LegacyFamilyFeesDispatch)
	familyFeesGroup.DELETE("/*rest", h.LegacyFamilyFeesDispatch)

	// Salaries (Node salaryRoute; school owner only — no platform)
	legacyProtected.POST("/salaries/create", schoolOwnerOnly, h.LegacyCreateSalary)
	legacyProtected.POST("/salaries/create-all", schoolOwnerOnly, h.LegacyCreateAllSalaries)
	legacyProtected.GET("/salaries/teachers", schoolOwnerOnly, h.LegacyTeachersWithSalary)
	legacyProtected.GET("/salaries/getAll", schoolOwnerOnly, h.LegacyListSalaries)
	legacyProtected.GET("/salaries/teacher/:teacherId", schoolOwnerOnly, h.LegacyTeacherSalaries)
	legacyProtected.PUT("/salaries/update/:salaryId", schoolOwnerOnly, h.LegacyUpdateSalary)
	legacyProtected.DELETE("/salaries/delete/:salaryId", schoolOwnerOnly, h.LegacyDeleteSalary)
	legacyProtected.GET("/salaries/statistics", schoolOwnerOnly, h.LegacySalaryStatistics)

	// Finance (Node financeRoute superAdminRoute = legacy super_admin, i.e.
	// school_owner; platform_super_admin has no school finance access)
	legacyProtected.POST("/finance/create", schoolOwnerOnly, h.LegacyCreateFinance)
	legacyProtected.POST("/finance/generate-monthly", schoolOwnerOnly, h.LegacyGenerateMonthlyFinance)
	legacyProtected.GET("/finance/getAll", schoolOwnerOnly, h.LegacyListFinance)
	legacyProtected.GET("/finance/get/:financeId", schoolOwnerOnly, h.LegacyGetFinance)
	legacyProtected.GET("/finance/summary", schoolOwnerOnly, h.LegacyFinanceSummary)
	legacyProtected.GET("/finance/yearly-breakdown", schoolOwnerOnly, h.LegacyFinanceYearly)
	legacyProtected.GET("/finance/dashboard", schoolOwnerAdmin, h.LegacyFinanceDashboard)
	legacyProtected.GET("/reports/debts", schoolOwnerAdmin, h.LegacyDebtReport)
	legacyProtected.GET("/admin/reports/debts", schoolOwnerAdmin, h.LegacyDebtReport)

	// Halaqas (Node halaqaRoute dispatcher)
	halaqasGroup := legacyProtected.Group("/halaqas")
	halaqasGroup.GET("", h.LegacyHalaqasDispatch)
	halaqasGroup.GET("/*rest", h.LegacyHalaqasDispatch)
	halaqasGroup.POST("/*rest", h.LegacyHalaqasDispatch)
	halaqasGroup.PUT("/*rest", h.LegacyHalaqasDispatch)
	halaqasGroup.DELETE("/*rest", h.LegacyHalaqasDispatch)

	// Daily Quran (Node dailyQuranRoute dispatcher)
	dailyGroup := legacyProtected.Group("/dailyQuran")
	dailyGroup.GET("", h.LegacyDailyQuranDispatch)
	dailyGroup.GET("/*rest", h.LegacyDailyQuranDispatch)
	dailyGroup.POST("/*rest", h.LegacyDailyQuranDispatch)
	dailyGroup.PUT("/*rest", h.LegacyDailyQuranDispatch)
	dailyGroup.DELETE("/*rest", h.LegacyDailyQuranDispatch)

	// Lesson records (Node lessonRecordRoute)
	legacyProtected.POST("/lesson-records/quran", h.LegacyCreateQuranLesson)
	legacyProtected.GET("/lesson-records/quran/class/:classId", h.LegacyListQuranLessons)
	legacyProtected.POST("/lesson-records/subcis", h.LegacyCreateSubciLesson)
	legacyProtected.GET("/lesson-records/halaqa/:halaqaId", h.LegacyListHalaqaLessons)
	legacyProtected.PUT("/lesson-records/update/:id", h.LegacyUpdateLesson)
	legacyProtected.DELETE("/lesson-records/delete/:id", h.LegacyDeleteLesson)

	// Discipline (Node disciplineRoute dispatcher)
	disciplineGroup := legacyProtected.Group("/discipline")
	disciplineGroup.GET("", h.LegacyDisciplineDispatch)
	disciplineGroup.GET("/*rest", h.LegacyDisciplineDispatch)
	disciplineGroup.POST("/*rest", h.LegacyDisciplineDispatch)
	disciplineGroup.PUT("/*rest", h.LegacyDisciplineDispatch)
	disciplineGroup.DELETE("/*rest", h.LegacyDisciplineDispatch)

	// Health (Node healthRouter)
	legacyProtected.POST("/health/create", h.LegacyCreateHealth)
	legacyProtected.GET("/health/getAll", h.LegacyListHealth)
	legacyProtected.GET("/health/getStudent/:studentId", h.LegacyStudentHealth)
	legacyProtected.PUT("/health/update/:healthId", h.LegacyUpdateHealth)
	legacyProtected.DELETE("/health/delete/:healthId", h.LegacyDeleteHealth)

	// Teacher attendance (Node teachersAttendanceRoute + frontend
	// /teacher-attendance alias; owner/school_admin only)
	for _, prefix := range []string{"/teachersAttendance", "/teacher-attendance"} {
		ta := legacyProtected.Group(prefix)
		ta.Use(ownerAdmin)
		ta.POST("/create", h.LegacyCreateTeacherAttendance)
		ta.GET("/get", h.LegacyListTeacherAttendance)
		ta.GET("/get/:date", h.LegacyTeacherAttendanceByDate)
		ta.PUT("/update", h.LegacyUpdateTeacherAttendance)
		ta.PUT("/update/:id", h.LegacyUpdateTeacherAttendance)
		ta.DELETE("/delete", h.LegacyDeleteTeacherAttendance)
		ta.DELETE("/delete/:id", h.LegacyDeleteTeacherAttendance)
	}

	// ---- Integrated LUQMAAN modules (Admin dashboard / settings / finance) ----
	// Dashboard + settings (Node dashboardRoutes/systemSettingRoutes)
	dashboardGroup := legacyProtected.Group("/dashboard")
	dashboardGroup.Use(schoolOwnerAdmin)
	dashboardGroup.GET("/*rest", h.LegacyDashboardDispatch)
	legacyProtected.GET("/settings/language", h.LegacyGetLanguage)
	legacyProtected.PUT("/settings/language", h.LegacyUpdateLanguage)
	legacyProtected.GET("/settings/school-profile", h.LegacyGetSchoolProfile)
	legacyProtected.PUT("/settings/school-profile", h.LegacyUpdateSchoolProfile)
	legacyProtected.GET("/settings/exam-settings", schoolOwnerAdmin, h.LegacyGetExamSettings)
	legacyProtected.PUT("/settings/exam-settings", schoolOwnerAdmin, h.LegacyUpdateExamSettings)

	academicYearsGroup := legacyProtected.Group("/academic-years")
	academicYearsGroup.Use(func(c *gin.Context) {
		if c.Request.Method == http.MethodGet {
			c.Next()
			return
		}
		schoolOwnerAdmin(c)
	})
	academicYearsGroup.GET("", h.LegacyAcademicYearsDispatch)
	academicYearsGroup.GET("/*rest", h.LegacyAcademicYearsDispatch)
	academicYearsGroup.POST("", h.LegacyAcademicYearsDispatch)
	academicYearsGroup.POST("/*rest", h.LegacyAcademicYearsDispatch)
	academicYearsGroup.PUT("/*rest", h.LegacyAcademicYearsDispatch)
	academicYearsGroup.DELETE("/*rest", h.LegacyAcademicYearsDispatch)

	paymentAccountsGroup := legacyProtected.Group("/payment-accounts")
	paymentAccountsGroup.Use(schoolOwnerAdmin)
	paymentAccountsGroup.GET("", h.LegacyPaymentAccountsDispatch)
	paymentAccountsGroup.GET("/*rest", h.LegacyPaymentAccountsDispatch)
	paymentAccountsGroup.POST("", h.LegacyPaymentAccountsDispatch)
	paymentAccountsGroup.POST("/*rest", h.LegacyPaymentAccountsDispatch)
	paymentAccountsGroup.PUT("/*rest", h.LegacyPaymentAccountsDispatch)
	paymentAccountsGroup.PATCH("/*rest", h.LegacyPaymentAccountsDispatch)
	paymentAccountsGroup.DELETE("/*rest", h.LegacyPaymentAccountsDispatch)

	legacyProtected.GET("/exchange-rates", schoolOwnerAdmin, h.LegacyExchangeRates)
	legacyProtected.POST("/exchange-rates", schoolOwnerAdmin, h.LegacyExchangeRates)
	legacyProtected.GET("/currencies", schoolOwnerAdmin, h.LegacyCurrencies)
	legacyProtected.POST("/currencies", schoolOwnerAdmin, h.LegacyCurrencies)

	expensesGroup := legacyProtected.Group("/expenses")
	expensesGroup.Use(schoolOwnerAdmin)
	expensesGroup.GET("", h.LegacyExpensesDispatch)
	expensesGroup.GET("/*rest", h.LegacyExpensesDispatch)
	expensesGroup.POST("", h.LegacyExpensesDispatch)
	expensesGroup.POST("/*rest", h.LegacyExpensesDispatch)
	expensesGroup.PUT("/*rest", h.LegacyExpensesDispatch)
	expensesGroup.PATCH("/*rest", h.LegacyExpensesDispatch)

	// ---- Integrated LUQMAAN modules Batch B (terms/exams/higaad/quran/tasks/activities) ----
	termsGroup := legacyProtected.Group("/terms")
	termsGroup.GET("", h.LegacyTermsDispatch)
	termsGroup.GET("/*rest", h.LegacyTermsDispatch)
	termsGroup.POST("", h.LegacyTermsDispatch)
	termsGroup.POST("/*rest", h.LegacyTermsDispatch)
	termsGroup.PUT("/*rest", h.LegacyTermsDispatch)
	termsGroup.DELETE("/*rest", h.LegacyTermsDispatch)

	examFormatsGroup := legacyProtected.Group("/exam-formats")
	examFormatsGroup.GET("", h.LegacyExamFormatsDispatch)
	examFormatsGroup.GET("/*rest", h.LegacyExamFormatsDispatch)
	examFormatsGroup.POST("", h.LegacyExamFormatsDispatch)
	examFormatsGroup.POST("/*rest", h.LegacyExamFormatsDispatch)
	examFormatsGroup.PUT("/*rest", h.LegacyExamFormatsDispatch)
	examFormatsGroup.DELETE("/*rest", h.LegacyExamFormatsDispatch)

	monthlyExamsGroup := legacyProtected.Group("/monthly-exams")
	monthlyExamsGroup.GET("", h.LegacyMonthlyExamsDispatch)
	monthlyExamsGroup.GET("/*rest", h.LegacyMonthlyExamsDispatch)
	monthlyExamsGroup.POST("", h.LegacyMonthlyExamsDispatch)
	monthlyExamsGroup.POST("/*rest", h.LegacyMonthlyExamsDispatch)
	monthlyExamsGroup.PUT("/*rest", h.LegacyMonthlyExamsDispatch)

	holidaysGroup := legacyProtected.Group("/holidays")
	holidaysGroup.GET("", h.LegacyHolidaysDispatch)
	holidaysGroup.GET("/*rest", h.LegacyHolidaysDispatch)
	holidaysGroup.POST("", h.LegacyHolidaysDispatch)
	holidaysGroup.POST("/*rest", h.LegacyHolidaysDispatch)
	holidaysGroup.PUT("/*rest", h.LegacyHolidaysDispatch)
	holidaysGroup.PATCH("/*rest", h.LegacyHolidaysDispatch)
	holidaysGroup.DELETE("/*rest", h.LegacyHolidaysDispatch)

	higaadGroup := legacyProtected.Group("/higaad")
	higaadGroup.GET("", h.LegacyHigaadDispatch)
	higaadGroup.GET("/*rest", h.LegacyHigaadDispatch)
	higaadGroup.POST("/*rest", h.LegacyHigaadDispatch)
	higaadGroup.PUT("/*rest", h.LegacyHigaadDispatch)
	higaadGroup.DELETE("/*rest", h.LegacyHigaadDispatch)

	quranCompletionGroup := legacyProtected.Group("/quran-completion")
	quranCompletionGroup.GET("", h.LegacyQuranCompletionDispatch)
	quranCompletionGroup.GET("/*rest", h.LegacyQuranCompletionDispatch)
	quranCompletionGroup.POST("", h.LegacyQuranCompletionDispatch)
	quranCompletionGroup.POST("/*rest", h.LegacyQuranCompletionDispatch)
	quranCompletionGroup.PUT("/*rest", h.LegacyQuranCompletionDispatch)
	quranCompletionGroup.DELETE("/*rest", h.LegacyQuranCompletionDispatch)

	quranStoppedGroup := legacyProtected.Group("/quran-stopped")
	quranStoppedGroup.GET("", h.LegacyQuranStoppedDispatch)
	quranStoppedGroup.GET("/*rest", h.LegacyQuranStoppedDispatch)
	quranStoppedGroup.POST("", h.LegacyQuranStoppedDispatch)
	quranStoppedGroup.POST("/*rest", h.LegacyQuranStoppedDispatch)
	quranStoppedGroup.PUT("/*rest", h.LegacyQuranStoppedDispatch)
	quranStoppedGroup.PATCH("/*rest", h.LegacyQuranStoppedDispatch)

	tasksGroup := legacyProtected.Group("/tasks")
	tasksGroup.Use(schoolOwnerAdmin)
	tasksGroup.GET("", h.LegacyTasksDispatch)
	tasksGroup.GET("/*rest", h.LegacyTasksDispatch)
	tasksGroup.POST("/*rest", h.LegacyTasksDispatch)
	tasksGroup.PUT("/*rest", h.LegacyTasksDispatch)
	tasksGroup.PATCH("/*rest", h.LegacyTasksDispatch)
	tasksGroup.DELETE("/*rest", h.LegacyTasksDispatch)

	activitiesGroup := legacyProtected.Group("/activities")
	activitiesGroup.GET("", h.LegacyActivitiesDispatch)
	activitiesGroup.GET("/*rest", h.LegacyActivitiesDispatch)
	activitiesGroup.POST("", h.LegacyActivitiesDispatch)
	activitiesGroup.POST("/*rest", h.LegacyActivitiesDispatch)
	activitiesGroup.PUT("/*rest", h.LegacyActivitiesDispatch)
	activitiesGroup.DELETE("/*rest", h.LegacyActivitiesDispatch)

	// Uploaded profile pictures / certificates. Files are content-verified
	// before storage; serve them with nosniff so browsers cannot upgrade
	// them to active content (HTML/SVG/script).
	uploadsFS := http.StripPrefix("/uploads/", http.FileServer(http.Dir(cfg.UploadDir)))
	serveUpload := func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		uploadsFS.ServeHTTP(c.Writer, c.Request)
	}
	r.GET("/uploads/*filepath", serveUpload)
	r.HEAD("/uploads/*filepath", serveUpload)

	v1 := r.Group("/api/v1")
	// Public
	v1.GET("/public/locations", h.Locations)
	v1.GET("/public/features", h.Features)
	v1.GET("/whatsapp/webhook", h.WhatsAppWebhook)
	v1.POST("/whatsapp/webhook", h.WhatsAppWebhook)
	v1.GET("/public/application-status/:reference", h.ApplicationStatus)

	// Auth (rate-limited)
	auth := v1.Group("/auth")
	auth.POST("/register", middleware.RateLimit(5, time.Minute), h.Register)
	auth.POST("/login", middleware.RateLimit(10, time.Minute), h.Login)
	auth.POST("/refresh", middleware.RateLimit(30, time.Minute), h.Refresh)
	auth.GET("/me", middleware.Authenticate(cfg, users, sessions), h.Me)
	auth.POST("/logout", h.Logout)

	// Platform super admin
	platform := v1.Group("/platform")
	platform.Use(middleware.Authenticate(cfg, users, sessions), middleware.RequirePlatformAdmin())
	platform.GET("/dashboard", h.PlatformDashboard)
	platform.GET("/applications", h.ListApplications)
	platform.GET("/applications/:id", h.GetApplication)
	platform.POST("/applications/:id/under-review", h.UnderReviewApplication)
	platform.POST("/applications/:id/approve", h.ApproveApplication)
	platform.POST("/applications/:id/reject", h.RejectApplication)
	platform.GET("/schools", h.ListSchools)
	platform.GET("/schools/:id", h.GetSchool)
	platform.POST("/schools/:id/suspend", h.SuspendSchool)
	platform.POST("/schools/:id/activate", h.ActivateSchool)
	platform.GET("/users", h.PlatformUsers)
	platform.GET("/plans", h.PlatformPlans)
	platform.POST("/plans", h.CreatePlan)
	platform.PUT("/plans/:id", h.UpdatePlan)
	platform.POST("/plans/:id/deactivate", h.DeactivatePlan)
	platform.GET("/subscriptions", h.PlatformSubscriptions)
	platform.GET("/schools/:id/subscription", h.GetSchoolSubscription)
	platform.PUT("/schools/:id/subscription", h.UpdateSchoolSubscription)
	platform.GET("/audit-logs", h.AuditLogs)
	platform.GET("/whatsapp/messages", middleware.RequirePlatformAdmin(), h.GetWhatsAppMessages)

	// School tenant (owner/admin/teacher — tenant resolved from DB user row)
	school := v1.Group("/school")
	school.Use(middleware.Authenticate(cfg, users, sessions), middleware.RequireActiveTenant())
	school.Use(middleware.NoCache())
	school.GET("/dashboard", h.SchoolDashboard)
	school.GET("/profile", h.SchoolProfile)
	school.PUT("/profile", h.UpdateSchoolProfile)
	school.GET("/users", middleware.RequireSchoolUserManager(), h.SchoolUsers)
	school.POST("/users", middleware.RequireSchoolUserManager(), h.CreateSchoolUser)
	school.PATCH("/users/:id", middleware.RequireSchoolUserManager(), h.UpdateSchoolUser)
	school.PUT("/users/:id", middleware.RequireSchoolUserManager(), h.UpdateSchoolUser)
	school.DELETE("/users/:id", middleware.RequireSchoolUserManager(), h.DeactivateSchoolUser)
	school.GET("/subscription", h.SchoolSubscription)
	school.GET("/settings", h.SchoolSettings)
	school.GET("/teachers", h.ListTeachers)
	school.POST("/teachers", middleware.RequireSchoolAdminRoles(), h.CreateTeacher)
	school.GET("/students", h.ListStudents)
	school.GET("/students/:id", h.GetStudent)
	school.POST("/students", middleware.RequireSchoolAdminRoles(), h.CreateStudent)
	school.PUT("/students/:id", h.UpdateStudent)
	school.DELETE("/students/:id", h.DeleteStudent)
	school.GET("/classes", h.ListClasses)
	school.POST("/classes", h.CreateClass)
	school.PUT("/classes/:id", h.UpdateClass)
	school.DELETE("/classes/:id", h.DeleteClass)
	school.GET("/attendance", h.ListAttendance)
	school.POST("/attendance", h.MarkAttendance)
	school.GET("/quran", h.ListQuranRecords)
	school.POST("/quran", h.CreateQuranRecord)
	school.GET("/reports", h.SchoolReports)

	school.GET("/branches", h.ListBranches)
	school.GET("/branches/:id", h.GetBranch)
	school.POST("/branches", h.CreateBranch)
	school.PUT("/branches/:id", h.UpdateBranch)
	school.DELETE("/branches/:id", h.DeleteBranch)
	school.POST("/branches/:id/toggle", h.ToggleBranch)

	// Teacher alias group (same tenant-scoped handlers; services restrict by assignment)
	teacher := v1.Group("/teacher")
	teacher.Use(middleware.Authenticate(cfg, users, sessions), middleware.RequireActiveTenant())
	teacher.Use(middleware.NoCache())
	teacher.GET("/dashboard", h.SchoolDashboard)
	teacher.GET("/classes", h.ListClasses)
	teacher.GET("/students", h.ListStudents)
	teacher.GET("/attendance", h.ListAttendance)
	teacher.POST("/attendance", h.MarkAttendance)
	teacher.GET("/quran", h.ListQuranRecords)
	teacher.POST("/quran", h.CreateQuranRecord)
	teacher.GET("/reports", h.SchoolReports)

	r.NoRoute(func(c *gin.Context) {
		c.JSON(404, gin.H{
			"message":   "Route " + c.Request.URL.Path + " not found",
			"error":     "Not found",
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		})
	})

	return r
}
