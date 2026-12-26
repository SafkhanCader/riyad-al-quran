# Riyad al-Quran

Quran and Islamic studies classes for primary, secondary and adult students, for Badiudeen Abdul Samed.

- **Frontend:** React, TypeScript, Tailwind CSS, Vite
- **Backend:** Python FastAPI, SQLAlchemy, Alembic
- **Database:** SQLite on your computer, PostgreSQL when live

You need **Python 3.11 or newer** and **Node.js 20.19 or newer**.

## Run it locally

Use two terminals, both starting in this folder.

### Terminal 1: backend

Windows (PowerShell):

```powershell
cd backend
py -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
copy .env.example .env
.venv\Scripts\python -m app.setup --demo
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

Mac or Linux:

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
cp .env.example .env
.venv/bin/python -m app.setup --demo
.venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

Setup prints the admin email and a generated password **once**. Copy it. To make a new one:
`python -m app.setup --reset-admin-password`

`--demo` adds sample class times and a sample family. Leave it out for a clean start.

### Terminal 2: frontend

```bash
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. The admin panel is at <http://localhost:5173/admin>.

Emails are not sent locally. They are written to `backend/outbox` so you can read them.

## Check the code

```bash
cd backend
.venv/bin/python -m pytest        # Windows: .venv\Scripts\python -m pytest
cd ../frontend
npm run build
```

## Before launch: details to add in the admin panel

1. **Teachers:** Badiudeen's photo, title and biography
2. **Settings:** public email, phone and address
3. **Timetable:** real class times and links
4. **Prayer times:** check jamaat and Jumu'ah times (they hide themselves after 31 days)
5. Ask Badiudeen to read every article and the Safeguarding, Privacy and Terms pages. They make promises on his behalf.

## Put it online

Netlify serves the website and passes `/api` and `/uploads` to Railway.
Railway runs the API from the `Dockerfile`, with PostgreSQL and a volume at `/data`.
Set the same `API_SIGNATURE_TOKEN` on both.

## How it is organised

```text
backend/app/
  api/        public, sign-in, family account and admin routes
  core/       settings, database, security, permissions
  services/   booking rules, prayer times, email, uploads, editable settings
  data/       Finchley Mosque calendar, stored in GMT
  models.py   database tables
  schemas.py  what each form may contain
  setup.py    first-run setup
backend/tests/      booking, privacy, security and prayer-time tests
frontend/src/
  pages/      public, account and admin pages
  components/ shared interface, prayer dial, patterns
  lib/        API client, dates, types
```

## Decisions worth knowing

- **Places cannot be double-booked.** A place is claimed in one database statement, and tests race six families for one place.
- **The first class is free per student.** If it is cancelled in time, the next booking becomes free.
- **No payments on the site.** Badiudeen arranges fees himself and marks each booking as paid.
- **Brothers and sisters are separate.** The server refuses a booking for the wrong group.
- **Prayer times** come from the mosque's 2026 calendar and follow British Summer Time in every year. Use Corrections in the admin panel if a new calendar differs.
- **Adding teachers:** create a profile, then choose them in the timetable. Teachers do not have their own sign-in yet.
