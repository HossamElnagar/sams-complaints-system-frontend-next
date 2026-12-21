# SAMS Academic Complaints & AI Dispatch Portal — Frontend Web

> **Frontend Application:** `sams-complaints-system-frontend-next`  
> **Companion Backend:** [sams-complaints-system-backend-nest](https://github.com/HossamElnagar/sams-complaints-system-backend-nest)  
> **Technology Stack:** Next.js 16 (App Router), React 19, Tailwind CSS v4, TypeScript 5, ESLint 9

## Overview

Institutional client portal for the **Sadat Academy for Management Sciences (SAMS)** Academic Complaints & AI Dispatch Portal. Engineered with native Arabic Right-to-Left (`dir="rtl"`, `lang="ar"`) layout, cohesive executive branding, public complaint submission and two-step resolution tracking for students, and multi-role administrative and executive BI portals.

## Directory Layout

```text
src/
├── app/                         # Next.js App Router (pages, layouts, route handlers)
│   ├── layout.tsx               # Global Arabic RTL layout, Readex Pro typography, and metadata
│   ├── page.tsx                 # Public landing page with hero banner, leadership spotlight & intake form
│   ├── login/                   # Dedicated staff authentication portal
│   ├── tickets/
│   │   └── track/               # Public ticket tracking timeline & Two-Step Closure confirmation/reopen flow
│   └── admin/
│       ├── dashboard/           # Role-based central triage, dispatch, landscape preview modal & staff resolution
│       ├── president/           # Executive BI dashboard, branch leaderboard, reopen quality table & escalations
│       ├── branch-scorecard/    # Branch performance scorecard & department drill-down (scoped for Branch Deans)
│       └── system/              # System administrator staff, branch, and department management portal
├── components/
│   ├── layout/                  # Shared institutional header (animated portal nav, SAMS emblem) & footer
│   └── ui/                      # Reusable enterprise UI controls including stationary-emblem SamsLoader
├── features/
│   ├── admin/                   # Dispatch/Resolve modals, system administration UI, auth helpers & API client
│   ├── analytics/               # Executive BI, Branch Scorecard, Reopen Rate analytics & UTF-8 BOM CSV export
│   ├── auth/                    # Staff login flow, session context, and protected route helpers
│   ├── home/                    # Landing hero, academy leadership spotlight, and quick navigation
│   └── tickets/                 # Public complaint submission, tracking lookup, and student closure/reopen flow
public/
├── images/                      # Official brand assets in kebab-case naming
└── favicon.ico                  # Application favicon
```

## Key Product & Security Features

- **Institutional SAMS Design System:** Deep institutional navy (`#0F2942`), pure white surfaces (`#FFFFFF`), neutral slate borders (`#E2E8F0`), and restrained academy gold accents (`#B4975A`) across all tables, KPI cards, modals, and loading states.
- **Public Student Tracking & Two-Step Closure (`/tickets/track`):** Students verify identity via registered contact details to confirm resolution (with 1–5 star rating) or reopen unresolved complaints with mandatory justification. Internal AI advisory details are intentionally omitted from the public tracking view.
- **Central Triage & Operations Dashboard (`/admin/dashboard`):** Database-wide KPI summary cards, cursor-paginated complaints table, central priority triage during dispatch, landscape ticket preview modal with subtle watermarked crest, and role-scoped quick actions.
- **Presidential BI & Branch Scorecard (`/admin/president` & `/admin/branch-scorecard`):** Time-range segmented filtering (`7d / 30d / 90d / All`), interactive nationwide branch comparison table, department-level drill-down scorecard, employee reopen-rate quality indicators, direct presidential escalation queue, and UTF-8 BOM CSV export.
- **Executive Print Layout:** Dedicated `@media print` styling on `/admin/president` and `/admin/branch-scorecard` with institutional headers and official signature blocks without external PDF dependencies.

## Brand Assets

- **Academy Crest Logo:** `public/images/sams-logo.jpeg` — Header, staff login, landscape ticket preview, print headers, and `SamsLoader`.
- **Academy Campus Gate:** `public/images/campus-gate.jpg` — Landing hero background with institutional gradient overlay.
- **Leadership Portrait:** `public/images/president-portrait.jpg` — Leadership spotlight section on the home page.

## Environment Setup

1. Copy the sample environment file:
   ```bash
   cp .env.example .env.local
   ```
2. Configure required environment variables:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | Base URL of the NestJS backend API | `http://localhost:5000` |

## Local Development & Verification

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run TypeScript type check
npx tsc --noEmit

# Run ESLint
npm run lint

# Build for production
npm run build

# Start production server
npm run start
```

## Production Docker Deployment

```bash
# Build production Docker image
docker build -t sams-frontend --build-arg NEXT_PUBLIC_API_BASE_URL=http://localhost:5000 .

# Run container on port 3000
docker run -d -p 3000:3000 --name sams-frontend sams-frontend
```
