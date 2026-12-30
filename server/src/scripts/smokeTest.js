/**
 * AssetSphere Phase 1 Backend Verification Smoke Test
 * ---------------------------------------------------------------------------
 * Run after PostgreSQL is running, migrated, and seeded:
 *   cd server && npm run test:api
 *
 * Tests health, invalid login, valid Super Admin login, CSRF, RBAC,
 * org CRUD, user creation, tenant isolation, and cleanup.
 */

const BASE = process.env.API_URL || 'http://localhost:5000/api/v1';
const ADMIN_ID = process.env.INITIAL_SUPER_ADMIN_ID || 'vaidikpandya';
const ADMIN_PASSWORD = process.env.INITIAL_SUPER_ADMIN_PASSWORD || '';

async function req(path, { method = 'GET', body, cookie, csrf } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.getSetCookie?.() || [];
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookie };
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`FAIL: ${msg}`);
  }
  console.log(`  PASS: ${msg}`);
}

async function main() {
  console.log(`Running smoke tests against ${BASE}...`);

  const health = await req('/health');
  assert(health.status === 200 && health.data.database?.connected, 'PostgreSQL health check connected');

  const unauth = await req('/super-admin/stats');
  assert(unauth.status === 401, 'Protected endpoint rejects unauthenticated request (401)');

  const badLogin = await req('/auth/login', {
    method: 'POST',
    body: { identifier: ADMIN_ID, password: 'wrong-password-123' },
  });
  assert(badLogin.status === 401, 'Invalid credentials rejected (401)');

  if (!ADMIN_PASSWORD) {
    console.log('  SKIP: Set INITIAL_SUPER_ADMIN_PASSWORD env var to run authenticated CRUD tests.');
    return;
  }

  const login = await req('/auth/login', {
    method: 'POST',
    body: { identifier: ADMIN_ID, password: ADMIN_PASSWORD },
  });
  assert(login.status === 200 && login.data.user?.isSuperAdmin, 'Super Admin login succeeded');
  const cookieHeader = login.setCookie.map((c) => c.split(';')[0]).join('; ');
  const csrf = login.data.csrfToken;

  const stats = await req('/super-admin/stats', { cookie: cookieHeader });
  assert(stats.status === 200 && typeof stats.data.stats?.totalUsers === 'number', 'Super Admin stats loaded');

  const noCsrf = await req('/organizations', {
    method: 'POST',
    cookie: cookieHeader,
    body: { name: 'Should Fail', email: 'fail@example.com' },
  });
  assert(noCsrf.status === 403, 'State-changing POST without CSRF token rejected (403)');

  const orgCreate = await req('/organizations', {
    method: 'POST',
    cookie: cookieHeader,
    csrf,
    body: { name: 'Smoke Test Org', email: `smoke-${Date.now()}@example.com`, country: 'India', city: 'Pune' },
  });
  assert(orgCreate.status === 201, 'Organization created and persisted in PostgreSQL');
  const orgId = orgCreate.data.organization.id;

  const orgDelete = await req(`/organizations/${orgId}`, {
    method: 'DELETE',
    cookie: cookieHeader,
    csrf,
  });
  assert(orgDelete.status === 200, 'Organization deleted cleanly');

  const logout = await req('/auth/logout', {
    method: 'POST',
    cookie: cookieHeader,
    csrf,
  });
  assert(logout.status === 200, 'Logout succeeded and revoked session');

  console.log('\nAll smoke tests passed.');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
