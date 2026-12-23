# Quranic Academy SaaS

**A Multi-Tenant Quranic School Management Platform**

Quranic Academy is a modern SaaS platform designed to help Quranic schools manage their academic, administrative, and daily operational activities through one centralized system.

The platform supports multiple schools, role-based access control, student and teacher management, Quranic learning records, attendance, examinations, financial management, and reporting.

---

## Overview

Quranic Academy provides schools with digital tools to organize their daily operations, manage educational activities, monitor student progress, and coordinate teachers and administrators.

The platform follows a multi-tenant architecture, ensuring that each school operates within its own authorized data environment.

### User Roles

| Role | Description |
|---|---|
| `platform_super_admin` | Platform-level administration and school management. |
| `school_owner` | School administrator responsible for managing their institution. Displayed as Admin. |
| `teacher` | Teacher responsible for assigned academic and student activities. |

Each role has its own access permissions. School data is protected through backend authorization and tenant isolation.

---

## Features and Modules

Quranic Academy includes the following management modules:

### Academic Management
- **Students Management** – Manage student profiles, registration, enrollment, and student records.
- **Teachers Management** – Manage teacher accounts and information.
- **Classes Management** – Organize classes and student assignments.
- **Subjects Management** – Manage subjects and academic allocations.
- **Higaad** – Manage Higaad learning activities.
- **Daily Quran** – Record and monitor daily Quran learning progress.
- **Tahdiid** – Manage Quranic memorization and related learning records.
- **Subcis** – Manage student lesson and recitation records.
- **Tahdiid-Hingaad** – Manage related Quranic learning activities.
- **Examinations** – Manage individual and class examinations.
- **Monthly Examinations** – Manage monthly examination activities and results.

### Student and School Administration
- **Attendance** – Record and monitor student attendance.
- **Student Affairs** – Manage student-related administrative matters.
- **Discipline** – Maintain student discipline records.
- **Class Activities** – Manage classroom activities.
- **Holidays** – Manage school holidays and related schedules.
- **Tasks and Planning** – Organize administrative tasks and planning.

### Financial Management
- **Fee Management** – Manage student fees and fee-related records.
- **Finance** – Manage school financial information and transactions, subject to role permissions.

### Administration and Monitoring
- **Dashboard** – View important school information and operational summaries.
- **Reports** – Access school reports and performance information.
- **User Management** – Manage authorized system users.
- **Settings** – Configure application and school settings.

---

## Technology Stack

Quranic Academy uses a Go-based backend and a React-based frontend.

### Backend

- **Go** – Backend programming language.
- **Gin** – HTTP web framework.
- **GORM** – Object-relational mapper.
- **PostgreSQL** – Relational database.
- **JWT** – Authentication and session security, according to the implemented authentication system.

### Frontend

- **React** – User interface library.
- **Vite** – Frontend development and build tool.
- **JavaScript** – Application programming language.
- **Tailwind CSS** – Utility-first styling framework.
- **React Router** – Application routing.
- **Zustand** – State management.
- **Axios** – HTTP client.
- **Lucide React** – Icons.
- **Recharts** – Data visualization.

---

## Architecture

The application follows a frontend/backend architecture:

```text
QURANIC-ACADEMY-TSQ/
│
├── backend/
│   ├── Go application
│   ├── Gin HTTP server
│   ├── API handlers and routes
│   ├── Business logic and services
│   ├── GORM models
│   ├── Authentication and middleware
│   └── PostgreSQL integration
│
├── frontend/
│   ├── React application
│   ├── Vite configuration
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── services/
│   │   ├── store/
│   │   └── utils/
│   └── public/
│
└── README.md
```

*Note: This is a high-level architectural overview. Refer to the actual repository for the complete directory structure.*

---

## Getting Started

### Prerequisites

Install the following development tools:

- Go (version required by the backend `go.mod`).
- Node.js and npm.
- PostgreSQL.
- Git.
- Visual Studio Code (optional).

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd QURANIC-ACADEMY-TSQ
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd backend
```

Download Go dependencies:

```bash
go mod download
```

Configure the backend environment variables using the project's environment configuration.

Ensure PostgreSQL is running and the application has access to the configured database.

### 3. Start the Backend

Run the Go application using its configured entry point.

The backend development server is configured to use:

```text
http://localhost:8099
```

### 4. Configure the Frontend

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

### 5. Start the Frontend

```bash
npm run dev
```

The frontend development application is available at:

```text
http://localhost:5173
```

---

## API and Backend

The Go backend provides the application's API endpoints and handles:

- Authentication and authorization.
- User and role management.
- School and tenant isolation.
- Student and teacher operations.
- Academic and Quranic learning records.
- Attendance and examination records.
- Financial operations.
- Reports and administrative functionality.

The development configuration uses the following API-related paths:

```text
/api
/api/v1
/uploads
```

The frontend uses the Vite development proxy to communicate with the backend where configured.

For exact endpoint names, request payloads, and response structures, refer to the backend's registered Gin routes and handlers.

---

## Security and Data Protection

Security is an important part of Quranic Academy.

The application includes:

- Role-based access control.
- Protected API endpoints.
- School-level tenant isolation.
- Password security.
- Authentication and session management.
- Logout and session revocation.
- Inactive-student validation.
- Backend request validation.
- Protected response caching policies.

Authorization must be enforced by the backend, not just by hiding frontend navigation elements.

---

## Database

Quranic Academy uses PostgreSQL as its primary relational database.

GORM is used for database operations and model management.

The database stores application information such as:

- Schools.
- Users and roles.
- Students.
- Teachers.
- Classes.
- Subjects.
- Attendance.
- Quranic learning records.
- Examination records.
- Fees and financial records.
- Administrative records.

**Important:** Existing application data must be preserved during development, maintenance, and deployment. Database resets or destructive operations must not be performed without explicit authorization and a verified backup.

---

## Testing and Build

### Backend

From the backend directory:

```bash
go build ./...
go vet ./...
go test ./...
```

### Frontend

From the frontend directory:

```bash
npm run build
```

These commands help verify compilation, static analysis, automated tests, and production frontend builds.

---

## Project Configuration

Keep sensitive configuration outside source control.

Examples of sensitive configuration include:

- PostgreSQL connection credentials.
- JWT secrets.
- Authentication configuration.
- Deployment environment variables.

Use environment-specific configuration and never commit real passwords, private keys, tokens, or production credentials.

---

## Project Goals

Quranic Academy aims to provide Quranic schools with a reliable digital management platform that supports:

1. Efficient school administration.
2. Organized student and teacher management.
3. Better monitoring of Quranic learning progress.
4. Accurate attendance and examination records.
5. Centralized administrative and financial management.
6. Secure multi-school operations.
7. Accessible and responsive user experiences.

---

## License

Refer to the repository's LICENSE file for licensing information.

---

**Quranic Academy SaaS**

*Modernizing Quranic School Management Through Technology.*
