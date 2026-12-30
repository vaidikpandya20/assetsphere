/**
 * AssetSphere Live MongoDB + Separate Super Admin Portal Verification Suite
 */
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const BASE = 'http://localhost:5000/api/v1';
const ADMIN_ID = process.env.INITIAL_SUPER_ADMIN_ID || 'vaidikpandya';
const ADMIN_PASSWORD = process.env.INITIAL_SUPER_ADMIN_PASSWORD || '';

async function req(p, { method = 'GET', body, cookie, csrf } = {}) {
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.getSetCookie?.() || [];
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookie };
}

function cookieStr(arr) {
  return arr.map((c) => c.split(';')[0]).join('; ');
}

function assert(ok, msg) {
  if (!ok) throw new Error(`FAIL: ${msg}`);
  console.log(`  PASS: ${msg}`);
}

async function main() {
  console.log('=== AssetSphere Live MongoDB & Super Admin Portal Tests ===');

  const h = await req('/health');
  assert(h.status === 200 && h.data.database?.connected && h.data.engine === 'mongodb', `MongoDB health live (${h.data.database?.name}, ${h.data.database?.latencyMs}ms)`);

  assert((await req('/super-admin/stats')).status === 401, 'Unauthenticated /super-admin/stats blocked (401)');
  assert((await req('/database/overview')).status === 401, 'Unauthenticated /database/overview blocked (401)');
  assert((await req('/backups')).status === 401, 'Unauthenticated /backups blocked (401)');

  const bad = await req('/auth/super-admin/login', {
    method: 'POST',
    body: { identifier: ADMIN_ID, password: 'wrong-password' },
  });
  assert(bad.status === 401, 'Wrong Super Admin password rejected (401)');

  // 1. Super Admin login
  const sa = await req('/auth/super-admin/login', {
    method: 'POST',
    body: { identifier: ADMIN_ID, password: ADMIN_PASSWORD },
  });
  assert(sa.status === 200 && sa.data.user?.isSuperAdmin, 'Super Admin logged in at /auth/super-admin/login');
  const saCookie = cookieStr(sa.setCookie);
  const saCsrf = sa.data.csrfToken;

  // 2. CSRF protection
  assert((await req('/organizations', { method: 'POST', cookie: saCookie, body: { name: 'NoCSRF', email: 'n@x.com' } })).status === 403, 'POST without CSRF token blocked (403)');

  // 3. Stats & Database Center
  const stats = await req('/super-admin/stats', { cookie: saCookie });
  assert(stats.status === 200 && stats.data.stats.totalUsers >= 1, `Real MongoDB stats loaded (users=${stats.data.stats.totalUsers})`);

  const dbOv = await req('/database/overview', { cookie: saCookie });
  assert(dbOv.status === 200 && dbOv.data.database.collectionsCount >= 14, `Database Center overview live (${dbOv.data.database.collectionsCount} collections, MongoDB v${dbOv.data.server.version})`);

  const inspect = await req('/database/collections/users/documents?limit=5', { cookie: saCookie });
  assert(inspect.status === 200 && inspect.data.documents[0]?.passwordHash === '[REDACTED]', 'Document inspector redacts passwordHash cleanly');

  const hc = await req('/database/maintenance/health-check', { method: 'POST', cookie: saCookie, csrf: saCsrf });
  assert(hc.status === 200 && hc.data.status === 'healthy', `Health check executed (${hc.data.latencyMs}ms)`);

  // 4. Create temp org + Org Admin and verify strict RBAC denial on Super Admin portal + Database Center
  const orgRes = await req('/organizations', {
    method: 'POST',
    cookie: saCookie,
    csrf: saCsrf,
    body: { name: 'RBAC Verify Org', email: 'verify@rbactest.io', country: 'India', city: 'Pune' },
  });
  assert(orgRes.status === 201, 'Created test organization in MongoDB');
  const orgId = orgRes.data.organization.id;

  const orgAdminEmail = `orgadmin-${Date.now()}@rbactest.io`;
  const userRes = await req('/users', {
    method: 'POST',
    cookie: saCookie,
    csrf: saCsrf,
    body: {
      fullName: 'Test Org Admin',
      email: orgAdminEmail,
      password: 'OrgAdminPassword!9',
      organizationId: orgId,
      roleCode: 'ORGANIZATION_ADMIN',
    },
  });
  assert(userRes.status === 201, 'Created test ORGANIZATION_ADMIN user in MongoDB');
  const orgAdminId = userRes.data.user.id;

  // Org Admin MUST be rejected at /auth/super-admin/login
  const deniedPortal = await req('/auth/super-admin/login', {
    method: 'POST',
    body: { identifier: orgAdminEmail, password: 'OrgAdminPassword!9' },
  });
  assert(deniedPortal.status === 403, 'ORGANIZATION_ADMIN blocked from /super-admin/login (403)');

  // Org Admin signs in on regular tenant login -> MUST be blocked from /database/overview and /backups
  const oaLogin = await req('/auth/login', {
    method: 'POST',
    body: { identifier: orgAdminEmail, password: 'OrgAdminPassword!9' },
  });
  assert(oaLogin.status === 200, 'ORGANIZATION_ADMIN signed in on tenant /auth/login');
  const oaCookie = cookieStr(oaLogin.setCookie);
  assert((await req('/database/overview', { cookie: oaCookie })).status === 403, 'ORGANIZATION_ADMIN blocked from /api/v1/database/overview (403)');
  assert((await req('/backups', { cookie: oaCookie })).status === 403, 'ORGANIZATION_ADMIN blocked from /api/v1/backups (403)');
  assert((await req('/super-admin/stats', { cookie: oaCookie })).status === 403, 'ORGANIZATION_ADMIN blocked from /api/v1/super-admin/stats (403)');
  await req('/auth/logout', { method: 'POST', cookie: oaCookie, csrf: oaLogin.data.csrfToken });

  // 5. Real Backup create + restore + pre-restore safety backup + cleanup
  const bk = await req('/backups', {
    method: 'POST',
    cookie: saCookie,
    csrf: saCsrf,
    body: { label: 'QA Verification Backup' },
  });
  assert(bk.status === 201 && bk.data.backup.sizeBytes > 0, `Real MongoDB backup created (${bk.data.backup.sizeBytes} bytes, sha256=${bk.data.backup.checksumSha256.slice(0, 10)}...)`);
  const bkId = bk.data.backup.id;

  const restore = await req(`/backups/${bkId}/restore`, {
    method: 'POST',
    cookie: saCookie,
    csrf: saCsrf,
    body: { confirm: 'RESTORE' },
  });
  assert(restore.status === 200 && Boolean(restore.data.safetyBackupId), 'Verified backup restore succeeded with automatic pre-restore safety backup');

  // Cleanup temp records
  await req(`/backups/${bkId}`, { method: 'DELETE', cookie: saCookie, csrf: saCsrf });
  await req(`/backups/${restore.data.safetyBackupId}`, { method: 'DELETE', cookie: saCookie, csrf: saCsrf });
  await req(`/users/${orgAdminId}`, { method: 'DELETE', cookie: saCookie, csrf: saCsrf });
  await req(`/organizations/${orgId}`, { method: 'DELETE', cookie: saCookie, csrf: saCsrf });

  // 6. Verify SHA-256 tamper-resistant audit hash chain
  const sec = await req('/super-admin/security', { cookie: saCookie });
  assert(sec.status === 200 && sec.data.summary.auditChain.valid === true, `Audit log SHA-256 hash chain VERIFIED (${sec.data.summary.auditChain.checkedCount} entries)`);

  // 7. Logout
  const lo = await req('/auth/logout', { method: 'POST', cookie: saCookie, csrf: saCsrf });
  assert(lo.status === 200, 'Super Admin logout revoked session');

  console.log('\nALL LIVE MONGODB & SECURITY TESTS PASSED!');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
