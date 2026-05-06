# Lumiqo — Premium Tuition Centre Discovery & Booking Platform

## Vision
A premium, business-grade mobile app that connects students/parents with verified tuition centres. Three roles: **Super Admin** (platform), **Centre Admin** (manages a centre), **Customer/Student** (browses & books).

Aesthetic: cinematic dark navy + violet + gold, glassmorphism cards, Playfair Display serif headlines + DM Sans body, ambient floating orbs, micro-animations & haptic feedback. Designed to feel like a $50/mo SaaS product.

## Tech Stack
- **Frontend**: React Native (Expo SDK 54) + Expo Router (file-based routing) + Reanimated + expo-blur + expo-haptics + expo-linear-gradient + WebView (OpenStreetMap)
- **Backend**: FastAPI + Motor (MongoDB) + JWT (PyJWT + bcrypt)
- **AI**: Emergent LLM Universal Key (`gpt-4o-mini`) for personalised centre recommendations
- **Auth**: JWT Bearer tokens, AsyncStorage on mobile
- **Storage**: MongoDB; images stored as base64 strings

## Core Features

### Customer
- Premium landing page with cinematic ambient orbs and CTAs
- Browse centres with search, class filter chips (1st–12th Std), centre cards (banner, rating, fee, timing, classes)
- AI Picks — personalised recommendations powered by GPT-4o-mini
- Centre detail with parallax banner, faculty cards, subjects, batches, reviews
- Booking flow: 5 steps (Subject → Class → Batch → Details → Confirm) with progress bar + haptics
- My Bookings with status pills (pending / confirmed / cancelled / completed)
- Map view with centres pinned on a dark-themed Leaflet WebView (no API key)
- Notifications with unread badges
- Reviews with 5-star rating + comment

### Centre Admin
- Dashboard with KPI cards (bookings, confirmed, pending, reviews)
- Centre profile editor (name, tagline, location, fee, timing, classes, subjects, batches, faculty)
- Appointments management (confirm / decline)
- Analytics: 7-day bookings bar chart + by-subject breakdown

### Super Admin
- Platform overview (centres, active centres, bookings, customers, 7-day chart)
- All Centres CRUD (create, suspend/activate, delete)
- All Bookings list with confirm action
- Masters: locations & subjects management

## Backend API Endpoints
All under `/api`:
- `auth/register`, `auth/login`, `auth/me`, `auth/logout`
- `centres` (CRUD + status + mine/owned)
- `bookings` (create, mine, centre/{id}, all, status)
- `reviews` (create, by centre)
- `notifications` (list, read-all)
- `locations`, `subjects` (CRUD)
- `analytics/platform`, `analytics/centre`
- `recommendations` (AI-powered)

## Seed Data
- Super Admin: `superadmin@lumiqo.com` / `lumiqo2025`
- Centre Admin: `centre@lumiqo.com` / `centre2025`
- 8 master locations, 10 master subjects
- No centres are pre-seeded (user requested empty start)

## Premium Extras Implemented
- AI-powered recommendations with reason copy ✅
- Reviews & ratings with star input ✅
- Centre + Platform analytics with bar charts ✅
- In-app notifications with unread badges & glow ✅
- Haptic feedback on tap interactions ✅
- Cinematic ambient orb animations on splash/login ✅
- Glassmorphism + LinearGradient + premium shadows ✅

## Smart Business Enhancement
**AI Picks for You** boosts conversion: students get a curated 3-centre shortlist with explainer copy, increasing booking rate vs. cold browse. Centre admins get analytics insight to spot trends and optimise pricing/timing. Both drive platform stickiness and revenue.

## Test Credentials
See `/app/memory/test_credentials.md`.
