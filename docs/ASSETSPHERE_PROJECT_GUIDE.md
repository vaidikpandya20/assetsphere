# AssetSphere — MCA Final-Semester Project & Deployment Guide

**Tagline:** *One Platform. Smarter Organizations.*

## 1. What Is AssetSphere?
AssetSphere is a multi-tenant **Organization Operations SaaS Platform** that unifies workforce management (employees, attendance, leaves), IT asset lifecycle management (inventory, assignments, maintenance, support tickets), role-based governance (8 roles, immutable audit logs), and an interactive **3D Organizational Digital Twin** backed by live MongoDB data.

## 2. Problem It Solves & Objectives
- **Problem:** Organizations commonly manage employees, leave requests, laptops, support tickets, and approvals across disconnected spreadsheets and tools, creating visibility gaps and security risks.
- **Objectives:**
  1. Provide a single, simple, role-specific workspace for every employee, manager, admin, and auditor.
  2. Enforce strict multi-tenant isolation so no organization can access another organization's data.
  3. Record every sensitive change automatically with UTC timestamps and a tamper-resistant SHA-256 audit hash chain.
  4. Visualize real organizational structure and dependencies using an interactive 3D Digital Twin and Relationship Graph.

## 3. Technology Stack
| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 7, Tailwind CSS v4, React Router 7, Lucide Icons, Recharts 3, Three.js (lazy-loaded) |
| Backend | Node.js, Express 4 (ESM REST API), Zod validation, Helmet, CORS, Rate Limiting |
| Auth & Security | Argon2id password hashing (`@node-rs/argon2`), HTTP-only session cookies, double-submit `X-CSRF-Token` |
| Database | MongoDB 8.3.2 (`mongodb` Node.js driver v8.0.0; 24 collections) |

## 4. Two Isolated Design Systems
- **Organization / User Portal (`/app/*`, role dashboards, `/login`, `/register/*`):** Warm Ivory (`#F5F3E9`), Soft Sage (`#DCE5D5`), Forest Green (`#526B46`), Dark Green (`#344832`), Earthy Accent (`#A77B52`), with subtle 3D card depth.
- **Super Admin Portal (`/super-admin/*`):** Isolated Obsidian Black (`#111214`), Charcoal (`#171719` / `#202124`), and Crimson (`#8F1D2C` / `#B3263A`) strictly scoped under `.sa-theme`.

## 5. Eight User Roles & Portal Routing
| Role | Primary Route | Access Scope |
| --- | --- | --- |
| `SUPER_ADMIN` | `/super-admin/dashboard` | Platform-wide; can seamlessly open `/app/dashboard` via audited `POST /api/v1/auth/portal-switch` (same session, no second password). |
| `ORGANIZATION_OWNER` | `/owner/dashboard` | Own organization executive overview, subscriptions, invites, modules. |
| `ORGANIZATION_ADMIN` | `/organization-admin/dashboard` | Own organization branches, departments, leaves, invitations. |
| `HR_MANAGER` | `/hr/dashboard` | Employees CRUD, attendance logs, leave approvals, department distribution. |
| `IT_ASSET_MANAGER` | `/it-assets/dashboard` | IT assets CRUD, atomic allocate/return, maintenance, IT tickets. |
| `DEPARTMENT_MANAGER` | `/department-manager/dashboard` | Team tasks, leave approvals, team roster. |
| `EMPLOYEE` | `/employee/dashboard` | Self-service check-in/out, assigned assets, apply leave, tasks, IT tickets. |
| `AUDITOR` | `/auditor/dashboard` | Strictly read-only inspection & CSV export (`403` on all mutations). |

Unassigned **Individual Users** (registered via `/register/individual`) have `organizationId: null` and land on `/individual/dashboard` with zero fake organization data until they join via a valid administrator invitation code.

## 6. MongoDB Collections (24 Live Collections)
`organizations`, `organization_locations`, `departments`, `designations`, `users`, `roles`, `permissions`, `user_roles`, `invitations`, `authentication_sessions`, `audit_logs`, `platform_settings`, `database_backups`, `permission_history`, `employees`, `assets`, `assetAllocations`, `attendance`, `leaves`, `maintenance`, `supportTickets`, `tasks`, `notifications`, `subscriptions`.

## 7. Security Architecture
- Argon2id password hashing (never plaintext in DB or frontend).
- HTTP-only session cookies + `X-CSRF-Token` validation on state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
- Server-side `requireAuth`, `requireSuperAdminOnly`, `requirePermission`, and `organizationId` tenant scoping on every protected endpoint.
- Brute-force lockout (5 failed attempts → 15-minute lock) + rate limiting.
- Append-only SHA-256 hash-chained `audit_logs` and `permission_history`.
- Database Center redacts sensitive fields (`passwordHash`, `tokenHash`, `csrfTokenHash`) and blocks edits/deletes on immutable collections.

## 8. 3D Organizational Digital Twin
Built with **Three.js** (`SpatialGraphCanvas.jsx`), lazy-loaded so ordinary dashboards stay fast:
- **Shapes Legend:** Tower = Organization HQ, Pavilion = Branch, Hex Deck = Department, Avatar = Employee, Monitor = IT Asset, Diamond = Maintenance / Ticket / Task.
- **Colors:** Green = Healthy, Amber = Medium Risk, Red = High Risk.
- **Controls:** Drag to rotate, scroll to zoom, hover for quick tooltip, click any object to highlight connected ripple dependencies & open its real MongoDB details, or switch to **Table Fallback**.
- **Honest Empty State:** When `0` records exist in MongoDB, displays an interactive wireframe blueprint stage instead of inventing fake data.

## 9. Accurate Feature Status
| Feature | Status |
| --- | --- |
| Common Login (Email / Username / Admin ID) | Implemented & Tested |
| Individual User Registration + Join by Invite | Implemented & Tested |
| Organization Registration (Tab A) | Implemented & Tested |
| Super Admin Password-Free Portal Switch (`/app/dashboard` ↔ `/super-admin/dashboard`) | Implemented & Tested |
| All 8 Role Dashboards & Backend RBAC | Implemented & Tested |
| Super Admin Portal (Orgs, Users, Roles 16×7 Matrix, DB Center, Backups, Security, Audit Logs, Settings) | Implemented & Tested |
| Real-Data 3D Digital Twin & Relationship Graph | Implemented & Tested |
| Plain-English "How it works" Guides on Dashboards & Digital Twin | Implemented |
| `Invitations.jsx`, `AcceptInvitation.jsx`, `Register.jsx` Join Tab | Partially Implemented (frontend still reads demo `invitationService.js`; backend APIs ready) |
| `DEPARTMENT_MANAGER` Row-Level Department Filtering | Partially Implemented (scoped by `organizationId`, not yet `departmentId`) |
| Forgot Password & Email Verification SMTP | Planned (UI exists; backend token/email delivery not yet wired) |
| What-If Simulator, Early Warning Center, Recommendations, Org Memory | Planned |
| MongoDB Replica Set Change Streams + SSE Push | Planned (local MongoDB 8.3.2 is standalone; currently uses 20–25s polling) |

## 10. Step-by-Step Public HTTPS Deployment Guide
> **Note:** `f:\AssetSphere` is not yet a Git repository and no cloud hosting accounts are connected in this session. Follow these 4 free-tier steps to publish your live HTTPS URL (keep control of all accounts & secrets).

### Step 1 — Push Code to GitHub
1. Create a **private** GitHub repository named `assetsphere`.
2. In PowerShell inside `f:\AssetSphere`:
   ```powershell
   git init
   git add .
   git commit -m "AssetSphere initial release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/assetsphere.git
   git push -u origin main
   ```
   *(Double-check `.gitignore` excludes `server/.env`, `.env`, `node_modules`, `dist`, and `server/backups/`.)*

### Step 2 — Create Free MongoDB Atlas Cluster
1. Sign up at https://www.mongodb.com/atlas and create a free **M0** cluster.
2. Create a database user with a strong password.
3. Under **Network Access**, allow access (`0.0.0.0/0` for Render free tier, or Render egress IPs).
4. Copy the connection string: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority`.

### Step 3 — Deploy Backend API on Render (`render.yaml` included)
1. Sign up at https://render.com → **New → Blueprint** → select your `assetsphere` GitHub repo (uses [render.yaml](../render.yaml)).
2. Set the secret environment variables in Render's dashboard:
   - `MONGODB_URI`: your Atlas connection string
   - `FRONTEND_ORIGIN`: your Vercel URL (update after Step 4, e.g. `https://assetsphere.vercel.app`)
   - `INITIAL_SUPER_ADMIN_NAME`: your name
   - `INITIAL_SUPER_ADMIN_ID`: your admin ID
   - `INITIAL_SUPER_ADMIN_EMAIL`: your email
   - `INITIAL_SUPER_ADMIN_PASSWORD`: a strong production password
   - `INITIAL_SUPER_ADMIN_FORCE_CHANGE`: `true`
3. After first deploy, open Render **Shell** once and run: `npm run db:seed`.
4. Verify backend health: open `https://<your-api>.onrender.com/api/v1/health` → confirm `"status": "ok"` and `"connected": true`.

### Step 4 — Deploy Frontend on Vercel (`vercel.json` included)
1. Sign up at https://vercel.com → **Add New Project** → import `assetsphere`.
2. Vercel auto-detects Vite + [vercel.json](../vercel.json) (handles SPA refresh rewrites + security headers).
3. Add environment variable:
   - `VITE_API_BASE_URL` = `https://<your-api>.onrender.com/api/v1`
4. Deploy and copy your live HTTPS URL (e.g., `https://assetsphere.vercel.app`).
5. Go back to Render and set `FRONTEND_ORIGIN` to that exact Vercel HTTPS URL (no trailing slash).
6. For your professor/reviewers, create a **restricted non-Super-Admin demo organization/account** (e.g., `ORGANIZATION_OWNER` or `EMPLOYEE`) via `/register/organization` or Super Admin → **Users** — never share your Super Admin password publicly.
