# AssetSphere — Intelligent Organization Operations Platform

> **One Platform. Smarter Organizations.**

Phase 1 frontend foundation built with **React**, **Vite**, **Tailwind CSS v4**, **React Router**, **Lucide React**, and **Recharts**.

## Current Scope

Only two production-style screens are implemented in this milestone:

1. **Login Page (`/login`)** — Split-screen enterprise layout with form validation, password visibility toggle, remember-me option, forgot-password preview dialog, organization registration info dialog, and clearly labeled temporary demo access.
2. **Main Organization Dashboard (`/dashboard`)** — Dark navy collapsible sidebar, top navigation bar with global search (`Ctrl/Cmd + K`), tenant selector, notification panel, profile dropdown, 6 KPI summary cards, Organization Intelligence (transparent rule-based demo scoring), 4 interactive Recharts visualizations, filterable recent activities, and interactive pending approvals with undo support.

All other sidebar routes render a clean **Coming Soon** placeholder ready for phased implementation.

## Temporary Demo Notice

- Authentication in this phase is a **clearly labeled temporary development/demo session**. No real passwords are stored or checked in frontend code.
- All metrics, charts, notifications, and insights are **synthetic demonstration data** isolated inside `src/data/demoData.js`.
- No live AI/ML model runs in the frontend; the **Organization Readiness Score** and recommendations use transparent weighted rules.

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Future Backend Integration

Copy `.env.example` to `.env.local` and configure `VITE_API_BASE_URL` when the **Node.js / Express + PostgreSQL (Prisma)** backend is ready. All network contracts are prepared under `src/services/`.
