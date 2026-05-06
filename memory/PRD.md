# Lumiqo — Premium Tuition Centre Discovery & Booking Platform

## Vision
Premium, business-grade mobile platform connecting students/parents with verified tuition centres. Three roles: **Super Admin** (platform owner), **Centre Admin** (manages a single centre), **Customer/Student** (browses & books).

## Tech Stack
- **Frontend**: React Native (Expo SDK 54), Expo Router, Reanimated, expo-blur, expo-haptics, expo-linear-gradient, react-native-webview (Leaflet map)
- **Backend**: FastAPI + Motor (MongoDB) + JWT (PyJWT + bcrypt)
- **AI**: Emergent Universal LLM Key (`gpt-4o-mini`) for centre recommendations
- **Auth**: JWT Bearer tokens, AsyncStorage on mobile

## Role-Based Access (Iteration 2 lockdown)
- **Super Admin** is seeded only — cannot be self-registered.
- **Centre Admin** accounts are issued ONLY by the Super Admin via the in-app "Admins" tab. Self-registration as centre_admin returns 403.
- **Customer** is the only role allowed via the public Sign Up flow. Browsing without an account is supported via "Browse as Student".

## Customer Flow
- Cinematic landing → role-based login OR browse as student
- Discover screen with class chips (1st–12th Std), search, AI Picks, centre cards
- Centre detail with parallax banner, faculty, batches, reviews
- 5-step booking wizard (Subject → Class → Batch → Details → Confirm)
- My Bookings with status pills, Map view, Notifications, Profile, write Review

## Centre Admin Console (7 tabs)
- **Overview** — KPI cards + recent appointments
- **Profile** — full centre profile editor (name, tagline, location, fee, timing, classes, subjects, batches, faculty)
- **Appointments** — confirm / decline customer bookings
- **Students** — roster CRUD (name, contact, class, subject, monthly fee)
- **Attendance** — per-day toggle in front of each student name with Present/Absent/Total summary
- **Fees** — per-month toggle (Paid / Due) with Collected / Pending / Paid count summary
- **Analytics** — 7-day bookings bar chart + by-subject breakdown

## Super Admin Console (5 tabs)
- **Overview** — platform stats + 7-day chart + recent bookings
- **Centres** — CRUD (create unowned centres, suspend/activate, delete)
- **Admins** — issue centre admin credentials (name + email + password) + assign to an unowned centre. Issued credentials are displayed once for sharing
- **Bookings** — all bookings list with confirm action
- **Masters** — locations & subjects manager

## Backend API (selected new in iter 2)
- `POST/GET/DELETE /api/admin/centre-admins` — super-admin only
- `POST/GET /api/students`, `DELETE /api/students/{id}` — centre-admin only, scoped to their centre, cascades attendance/fees on delete
- `POST /api/attendance` (upsert by student_id+date), `GET /api/attendance?date=YYYY-MM-DD`
- `POST /api/fees` (upsert by student_id+month), `GET /api/fees?month=YYYY-MM`
- One-centre-per-admin enforced on `POST /api/centres`
- Reviews now upsert (one review per user per centre, latest rating wins)

## Premium Polish
- Cinematic ambient orbs, glassmorphism cards, premium gold/violet gradients
- Haptic feedback on attendance & fees toggles, AI picks, button presses
- Status colour pills (green/orange/red/violet) for bookings, fees and attendance summaries
- Date-bar with "Today" / "This Month" quick chips for attendance & fees screens

## Seed Data
- `superadmin@lumiqo.com` / `lumiqo2025` (super_admin)
- `centre@lumiqo.com` / `centre2025` (demo centre_admin, no centre linked)
- 8 master locations, 10 master subjects (no centres pre-seeded)

## Verification Status
- Iteration 1: **48/48 backend tests** PASSED
- Iteration 2: **71/71 backend tests** PASSED (no regressions, all new endpoints verified)
- AI Recommendations endpoint hits real Emergent LLM live
- Authorization matrix verified (401 / 403) across all roles
- See `/app/memory/test_credentials.md` for credentials and flow walkthrough.
