# Lumiqo — Tuition Management & Discovery Platform

## Vision
Centralized mobile platform where:
- **Super Admin** controls institute onboarding (issues credentials)
- **Institutes** manage students, admissions, attendance, fees, timetable, notes, reports
- **Parents** track every aspect of their child's journey
- **Customers/Students** discover institutes and request admission
- **No credential is ever visible** after the one-time creation moment
- **No online payments** — fee tracking is fully manual

## Tech Stack
- React Native Expo (SDK 54) + Expo Router + Reanimated + expo-blur + expo-haptics + expo-linear-gradient + react-native-webview (Leaflet map)
- FastAPI + Motor (MongoDB) + JWT (PyJWT + bcrypt)
- AI Recommendations via Emergent LLM (`gpt-4o-mini`)
- 4 roles: `super_admin`, `centre_admin`, `customer`, `parent`

## Core System Flow
1. Super Admin creates an institute and issues centre admin credentials (one-time card)
2. Centre Admin signs in → builds full institute profile
3. Student/parent **either**:
   - **Online path**: discovers institute on app → submits **Request Admission** → centre admin accepts → student profile + parent login auto-created
   - **Offline path**: institute taps **Add Student & Issue Parent Login** in Students tab → parent credentials issued instantly
4. Parent signs in → tracks attendance, fees, timetable, notes, report cards from a single dashboard

## Feature Set (all live)

### Discovery (Customer)
- Search by subject/location/text, class chips (1st–12th), AI Picks recommendations
- Centre detail with banner, faculty, batches, reviews, profile_completeness pill
- Map view (Leaflet), Distance / Nearest-first sort via `POST /api/centres/nearby`
- "Open in Google Maps" link on each centre

### Admission System (NEW)
- `POST /api/admissions` — anyone can submit; logged-in users get bookings linked
- `GET /api/admissions/centre` — institute pending/all queue
- `PATCH /api/admissions/{id}/status` accept → returns one-time `parent_credentials`
- Pre-admission chat: `POST/GET /api/admissions/{id}/messages` between requester and centre

### Centre Admin Console (10 tabs)
Overview · Profile · **Admissions** · Bookings · Students · Attendance · Fees · **Timetable** · **Notes** · Analytics. Plus exports (CSV) for students, attendance and fees.

### Parent Dashboard (NEW)
- Live banner of institute + Google Maps link
- 30-day attendance summary (present/absent)
- Current month fee status (paid / pending) + amount
- Weekly timetable
- Subject-wise notes with full document detail screen
- Report cards (marks per subject, attendance %, remarks)
- Multi-child switcher when one parent owns multiple students

### Security
- No credential visibility — parent credentials shown ONCE then unrecoverable; only **resettable** by centre admin (refresh icon next to student row, returns new password once)
- Self-registration restricted to `customer` role
- Activity logs (`/api/activity`) for super admin
- Role-based 401 / 403 across every endpoint

### Smart Notifications
- Auto on key events: new admission, status change, new booking
- Manual sweep `POST /api/admin/run-notifications` (super admin) issues fee-due reminders and absence alerts to parents

### Profile Completeness
- 15-field score on every centre, surfaced on list + detail, drives ranking
- Centre admins see their score in `/api/centres/{id}/completeness`

## Backend
1500-line `server.py`, MongoDB collections: users, centres, bookings, reviews, notifications, locations, subjects, students, attendance, fees, admissions, adm_messages, timetable, notes, reports, activity. Indexes for hot lookups.

## Verification
- **Iteration 1**: 48/48 ✅
- **Iteration 2**: 71/71 ✅ (no regressions)
- **Iteration 3**: 106/106 ✅ (35 new tests + 71 regression)
- AI recommendations endpoint integrates live with Emergent LLM
- Parent flows verified end-to-end (offline + online admission paths)

## Test Credentials
- Super Admin: `superadmin@lumiqo.com` / `lumiqo2025`
- Demo Centre Admin: `centre@lumiqo.com` / `centre2025`
- Customer: register fresh in-app
- Parent: receives credentials from centre admin (one-time card)

## What's Deferred (post-launch)
- Image uploader UI for centre banner/logo (backend already accepts base64)
- Note file uploads via the document picker (backend already supports `file_b64` field)
- Post-admission parent ↔ institute chat (admission chat is the channel today)
- Real-time push (current implementation uses in-app notification center)
