# AssetSphere Backend API (Phase 1)

Node.js + Express + PostgreSQL REST API with Argon2id password hashing, opaque server-side sessions (`HTTP-only` cookies), CSRF double-submit verification, rate limiting, audit logging, and centralized 8-role RBAC with strict tenant isolation.

## Setup PostgreSQL & Run

1. Install PostgreSQL locally (e.g. `winget install PostgreSQL.PostgreSQL.16` or from https://www.postgresql.org/download/) **or** create a free PostgreSQL database (Neon / Supabase).
2. Create a database named `assetsphere`:
   ```sql
   CREATE DATABASE assetsphere;
   ```
3. Copy `server/.env.example` to `server/.env` and fill in your `DATABASE_URL` (or `PG*` fields) and `INITIAL_SUPER_ADMIN_PASSWORD`. Never commit `server/.env`.
4. Install dependencies, run migrations, and seed the 8 roles, permissions matrix, and initial Super Admin account:
   ```powershell
   cd server
   npm.cmd install
   npm.cmd run db:setup
   ```
5. Start the API server:
   ```powershell
   npm.cmd run dev
   ```
6. Run the automated smoke test against the running server:
   ```powershell
   npm.cmd run test:api
   ```
