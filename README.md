# Hospital Management Web

[![CI](https://github.com/euzghe/hospital-management-web/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/euzghe/hospital-management-web/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?logo=jsonwebtokens&logoColor=white)
![Last commit](https://img.shields.io/github/last-commit/euzghe/hospital-management-web)

A full-stack hospital appointment system with three roles: **patients** book appointments, **doctors** manage their schedule and patient records, and **admins** manage staff, approve leave and view statistics.

**Stack:** React 19 · Vite · React Router · Recharts · jsPDF — Node.js · Express — MySQL 8 — JWT · bcrypt

![Admin overview](docs/screenshots/admin-overview.png)

## Features

- **Patient:** register, book an appointment with a doctor by specialization, date and free time slot; view and cancel appointments; see prescriptions and test results.
- **Doctor:** daily schedule, look up a patient's history by national ID (TC), write notes and prescriptions, mark appointments completed, request leave.
- **Admin:** create doctor accounts, approve or reject leave requests, appointment and specialization statistics, doctor performance, activity log, PDF reports.

## Screenshots

| Doctor: weekly calendar | Doctor: appointment detail |
|---|---|
| ![Doctor weekly calendar](docs/screenshots/doctor-calendar.png) | ![Appointment detail with patient profile](docs/screenshots/doctor-appointment-detail.png) |
| **Patient: appointments** | **Patient: medical report** |
| ![Patient appointments](docs/screenshots/patient-appointments.png) | ![Patient medical report](docs/screenshots/patient-report.png) |

## Engineering notes

Some problems I found and fixed while reviewing the original course project:

- **Double booking under concurrency.** The booking endpoint checked "is this slot free?" and then inserted, so two requests arriving within milliseconds could both pass the check. I reproduced it with a script that sends 20 parallel bookings for the same slot (**3 succeeded**), then added a unique index in MySQL on a generated column that is only set for *scheduled* appointments. Cancelled slots can be booked again, and the same test now gives **1 success and 19 × HTTP 409**. See [`server/migrations/001_one_active_appointment_per_slot.sql`](server/migrations/001_one_active_appointment_per_slot.sql) and [`server/scripts/double-booking-test.js`](server/scripts/double-booking-test.js).
- **Privilege escalation at registration.** The role was taken from the request body, so anyone could register as an admin. Now only patients can self-register; doctor and admin accounts require an admin token (401 without a token, 403 with a non-admin token).
- **Patient record access.** Any logged-in patient could read another patient's history by TC number. These endpoints are now restricted to doctors and admins. Checked by [`server/scripts/security-check.sh`](server/scripts/security-check.sh).
- **Wrong-doctor bug.** The frontend sent a doctor's *user* id while the backend matched it against both `doctors.id` and `doctors.user_id`, so a booking could land on a different doctor. Everything now uses `doctors.id`.
- **Secrets.** Database credentials and the JWT secret moved from source code to `server/.env`, and were removed from the git history.
- Database error details are logged on the server instead of being sent to the client.

## Continuous integration

Every push runs [GitHub Actions](.github/workflows/ci.yml) on a fresh MySQL 8 database: it builds the frontend, loads `schema.sql`, creates the first admin, has the admin add a doctor, and then runs the security check and the 20-request double-booking test. The badge is green only if all of them pass.

## Getting started

Requirements: Node.js 20+, MySQL 8.

```bash
git clone https://github.com/euzghe/hospital-management-web.git
cd hospital-management-web
npm install
```

**1. Database**

```bash
mysql -u root -p -e "CREATE DATABASE seng429_db"
mysql -u root -p seng429_db < schema.sql
```

**2. Configuration**

```bash
cp server/.env.example server/.env
```

Fill in `DB_PASSWORD` and set `JWT_SECRET` to a long random value:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**3. First admin account** (the registration form only creates patients)

```bash
cd server
node scripts/create-admin.js admin@example.com <a-strong-password>
```

**4. Run**

```bash
# terminal 1 — API on http://localhost:5001
cd server && node server.js

# terminal 2 — frontend on http://localhost:5173
npm run dev
```

Log in as the admin, add doctors from the admin panel, and register a patient from the sign-up page.

## Scripts (run from `server/`)

| Command | What it does |
|---|---|
| `node scripts/create-admin.js <email> <password>` | Creates an admin in an empty database |
| `node scripts/set-password.js <email> <password>` | Resets a user's password |
| `node scripts/run-migration.js <file.sql>` | Applies a migration |
| `node scripts/dump-schema.js` | Regenerates `schema.sql` from the live database |
| `node scripts/double-booking-test.js` | Concurrency test: 20 parallel bookings for one slot |
| `bash scripts/security-check.sh` | Checks registration and record-access rules |
