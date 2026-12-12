# MMMUT Attendance

A full-stack, responsive, animated attendance tracker built for students of **M.M.M. University of Technology, Gorakhpur** (B.Tech 1st Year, Even Sem 2026-27).

## Features

- **Student Authentication**: Sign up with full name, 10-digit mobile number, email, department (`CED, CSED, EED, ECED, ECE(IOT), MED, IT, BBA, MCA, B.Pharm, ITCA`), section (`A/B`), lab batch (`P1/P2`), and tutorial batch (`T1/T2`). Log in with mobile or email, toggle password visibility, and reset forgotten passwords.
- **Batch-Filtered Timetable**: Automatically filters classes to match your department, section, lab batch, and tutorial batch. Multi-period practicals count as a single entry. Sundays show a rest-day screen.
- **Today Attendance Sheet**: Auto-detects today's weekday and classes, supports Present / Absent / Cancelled / Not marked states, bulk marking (`All Present`, `All Absent`, `All Cancelled`), day notes (e.g. `"Holiday - Fest"`), and seamless updates (`Save Attendance` -> `Update Attendance`).
- **History & Backdated Editing**: Interactive color-coded calendar (green = all present, yellow = mixed, red = mostly absent, grey = cancelled/holiday) and filterable list view (by month, subject, status). Click any date to inspect or mark/edit backdated attendance.
- **Percentage & 75% Advisor**: Overall animated circular progress ring, donut distribution chart, cumulative trend line chart, subject-wise cards/table with colour coding (`>=75%` green, `65-75%` yellow, `<65%` red), and exact `"Classes you can skip"` / `"Classes you must attend"` calculations (with cancelled classes excluded).
- **Dashboard & Extras**: Live countdown to the next upcoming class, streak counter, achievement badges, motivational quotes, confetti celebration above 90%, PDF/CSV report export, Dark/Light theme toggle, PWA installability, and optional daily browser reminders.

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide Icons, jsPDF, canvas-confetti
- **Backend**: Node.js, Express, SQLite (`node:sqlite`), JWT (`jsonwebtoken`), `bcryptjs`

## Folder Structure

```text
├── package.json              # Root scripts (install:all, dev, seed, build)
├── client/                   # React + Vite + Tailwind frontend
│   ├── public/               # PWA manifest, service worker, icon
│   └── src/
│       ├── components/       # Layout, AnimatedBackground, CircularProgressRing, Skeletons
│       ├── context/          # AuthContext, ThemeContext, ToastContext
│       ├── lib/              # API client, constants, PDF/CSV export
│       └── pages/            # Auth, Dashboard, Today, History, Percentage, Timetable, Profile
└── server/                   # Node.js + Express + SQLite API
    ├── seed/timetable.json   # Admin-friendly timetable seed file
    └── src/
        ├── db/database.js    # SQLite schema initialization
        ├── middleware/       # JWT auth middleware
        ├── routes/           # auth, timetable, attendance endpoints
        └── scripts/          # seedTimetable.js importer
```

## Local Setup

1. **Install dependencies** (from the project root):
   ```bash
   npm run install:all
   ```

2. **Configure environment variables**:
   `server/.env` is pre-configured for local development. You can customize it from `server/.env.example`:
   ```env
   PORT=5000
   JWT_SECRET=your_secret_key
   JWT_EXPIRES_IN=30d
   DB_PATH=./data/mmmut_attendance.db
   CLIENT_URL=http://localhost:5173
   ```

3. **Seed timetable data** (auto-runs on first server start, or run manually):
   ```bash
   npm run seed
   ```
   To clear and re-seed from scratch:
   ```bash
   node server/src/scripts/seedTimetable.js --reset
   ```

4. **Start both backend and frontend**:
   ```bash
   npm run dev
   ```
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:5000

## Importing Your Full Timetable

All **20 MMMUT Even Sem 2026-27 schedules** (`CED Sec A/B`, `CSED Sec A/B/C/D`, `ChED Sec A`, `EED Sec A/B`, `ECED Sec A/B/C`, `ECE(IOT) Sec A`, `MED Sec A/B`, `BBA Sec A/B`, `B.Pharm Sec A`, and `IT Sec A/B` — 577 entries total) are pre-parsed and seeded in `server/seed/timetable.json`.

To re-parse from `server/seed/raw_timetable.csv` or add entries manually:

```bash
node server/src/scripts/importCsvTimetable.js
node server/src/scripts/seedTimetable.js --reset
```
