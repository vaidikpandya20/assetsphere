/**
 * AssetSphere Acceptance Tests:
 * - Individual User Registration (no org, no privilege escalation, dup checks)
 * - Username login + Individual Onboarding summary (noOrganization: true)
 * - Authorized Join Organization via invitation code (admin-assigned role)
 * - Real-data Organizational Digital Twin & Relationship Graph API
 * - Cleans up all synthetic records afterward.
 */
import '../config/env.js';
import { env } from '../config/env.js';
import { COLLECTIONS, closeMongo, connectMongo, getDb } from '../mongo/client.js';
import { verifyAuditChain } from '../utils/audit.js';

const BASE = `http://localhost:${env.PORT}/api/v1`;
const TAG = `ind-${Date.now().toString(36)}`;
const PW = 'SecurePass2026!';

let passed = 0;
let failed = 0;

function assert(cond, label, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${label}${detail ? ` -> ${detail}` : ''}`);
  }
}

class Client {
  constructor() {
    this.cookies = {};
    this.csrf = null;
  }
  _cookieHeader() {
    return Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ');
  }
  _store(res) {
    const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of raw) {
      const [pair] = c.split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) {
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (v) this.cookies[k] = v;
        else delete this.cookies[k];
      }
    }
    if (this.cookies.assetsphere_csrf) this.csrf = this.cookies.assetsphere_csrf;
  }
  async req(path, { method = 'GET', body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const ck = this._cookieHeader();
    if (ck) headers.Cookie = ck;
    if (this.csrf && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-CSRF-Token'] = this.csrf;
    }
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    this._store(res);
    const data = await res.json().catch(() => ({}));
    if (data?.csrfToken) this.csrf = data.csrfToken;
    return { status: res.status, data };
  }
}

async function run() {
  console.log('\n=== AssetSphere Individual Reg & 3D Twin Verification ===\n');
  await connectMongo();
  const db = getDb();

  const email = `individual-${TAG}@test.local`;
  const username = `user_${TAG}`;
  const ind = new Client();

  // 1. Weak password & missing terms rejected
  const weak = await ind.req('/auth/register-individual', {
    method: 'POST',
    body: { fullName: 'QA User', email, username, phoneNumber: '9876543210', password: 'weak', acceptTerms: true },
  });
  assert(weak.status === 400, 'Weak password rejected (400)');

  const noTerms = await ind.req('/auth/register-individual', {
    method: 'POST',
    body: { fullName: 'QA User', email, username, phoneNumber: '9876543210', password: PW, acceptTerms: false },
  });
  assert(noTerms.status === 400, 'Missing Terms acceptance rejected (400)');

  // 2. Register individual user attempting privilege escalation (must be ignored!)
  const reg = await ind.req('/auth/register-individual', {
    method: 'POST',
    body: {
      fullName: 'QA Individual',
      email,
      username,
      phoneNumber: '9876543210',
      password: PW,
      confirmPassword: PW,
      acceptTerms: true,
      role: 'SUPER_ADMIN',
      roleCode: 'ORGANIZATION_OWNER',
      organizationId: 'fake-org-id',
    },
  });
  assert(
    reg.status === 201 &&
      reg.data?.user?.organizationId === null &&
      reg.data?.user?.role === 'EMPLOYEE' &&
      reg.data?.user?.accountType === 'individual',
    'Individual registered with NO org, safe EMPLOYEE role, ignoring injected privileges',
    JSON.stringify(reg.data)
  );
  const indUserId = reg.data.user.id;

  // Verify Argon2id password hash in MongoDB
  const rawUser = await db.collection(COLLECTIONS.USERS).findOne({ _id: indUserId });
  assert(
    typeof rawUser?.passwordHash === 'string' && rawUser.passwordHash.startsWith('$argon2id$'),
    'Password stored strictly as Argon2id hash'
  );

  // 3. Duplicate email & duplicate username rejected
  const dupEmail = await ind.req('/auth/register-individual', {
    method: 'POST',
    body: { fullName: 'Dup', email, username: `other_${TAG}`, phoneNumber: '9876543210', password: PW, acceptTerms: true },
  });
  assert(dupEmail.status === 409, 'Duplicate email rejected (409)');

  const dupUser = await ind.req('/auth/register-individual', {
    method: 'POST',
    body: { fullName: 'Dup2', email: `dup2-${TAG}@test.local`, username, phoneNumber: '9876543210', password: PW, acceptTerms: true },
  });
  assert(dupUser.status === 409, 'Duplicate username rejected (409)');

  // 4. Sign in with USERNAME via common /auth/login
  const login = await ind.req('/auth/login', {
    method: 'POST',
    body: { identifier: username, password: PW },
  });
  assert(
    login.status === 200 && login.data?.user?.organizationId === null && login.data?.user?.hasOrganization === false,
    'Individual signs in using username with hasOrganization=false'
  );

  // 5. Unassigned individual receives honest empty onboarding data (no fake org data)
  const sum = await ind.req('/ops/summary');
  assert(sum.status === 200 && sum.data?.noOrganization === true, 'Ops summary reports noOrganization=true (zero fake data)');
  const graphEmpty = await ind.req('/intelligence/graph');
  assert(graphEmpty.status === 200 && graphEmpty.data?.noOrganization === true && graphEmpty.data?.nodes?.length === 0, 'Digital Twin graph empty for unassigned individual');

  // 6. Blocked from Super Admin APIs
  assert((await ind.req('/super-admin/stats')).status === 403, 'Individual blocked from /super-admin/stats (403)');
  assert((await ind.req('/database/overview')).status === 403, 'Individual blocked from Database Center (403)');

  // 7. Super Admin creates an org, branch, dept, employee, asset & invites the individual
  const sa = new Client();
  await sa.req('/auth/login', {
    method: 'POST',
    body: { identifier: env.INITIAL_SUPER_ADMIN_ID, password: env.INITIAL_SUPER_ADMIN_PASSWORD },
  });
  const orgRes = await sa.req('/organizations', {
    method: 'POST',
    body: { name: `Twin Corp ${TAG}`, email: `twin-${TAG}@test.local`, city: 'Ahmedabad', country: 'India', plan: 'enterprise' },
  });
  const orgId = orgRes.data.organization.id;

  const branchRes = await sa.req('/organizations/all/locations', {
    method: 'POST',
    body: { organizationId: orgId, name: 'HQ Tower', branchCode: 'HQ-01', city: 'Ahmedabad' },
  });
  const deptRes = await sa.req('/organizations/all/departments', {
    method: 'POST',
    body: { organizationId: orgId, name: 'Engineering', code: 'ENG', locationId: branchRes.data.location.id },
  });
  const empRes = await sa.req('/ops/employees', {
    method: 'POST',
    body: {
      organizationId: orgId,
      fullName: 'QA Individual',
      email,
      designation: 'Systems Architect',
      departmentId: deptRes.data.department.id,
      locationId: branchRes.data.location.id,
      userId: indUserId,
    },
  });
  const assetRes = await sa.req('/ops/assets', {
    method: 'POST',
    body: {
      organizationId: orgId,
      name: 'Precision Workstation',
      category: 'Laptop',
      departmentId: deptRes.data.department.id,
      locationId: branchRes.data.location.id,
    },
  });
  await sa.req('/ops/allocations', {
    method: 'POST',
    body: { assetId: assetRes.data.asset.id, employeeId: empRes.data.employee.id },
  });

  const invRes = await sa.req('/invitations', {
    method: 'POST',
    body: { organizationId: orgId, email, fullName: 'QA Individual', roleCode: 'HR_MANAGER' },
  });
  assert(invRes.status === 201, 'Super Admin issued invitation code for individual');

  // 8. Wrong code blocked, real code joins org with admin-assigned role (HR_MANAGER)
  const badJoin = await ind.req('/auth/join-organization', {
    method: 'POST',
    body: { inviteCode: 'NO-SUCH-CODE' },
  });
  assert(badJoin.status === 404, 'Invalid invitation code rejected (404)');

  const join = await ind.req('/auth/join-organization', {
    method: 'POST',
    body: { inviteCode: invRes.data.invitation.code },
  });
  assert(
    join.status === 200 &&
      join.data?.user?.organizationId === orgId &&
      join.data?.user?.role === 'HR_MANAGER',
    'Individual joins org via invite code with admin-assigned HR_MANAGER role',
    JSON.stringify(join.data)
  );

  // 9. Real-data 3D Digital Twin & Relationship Graph reflects actual MongoDB entities & links!
  const graph = await ind.req('/intelligence/graph');
  assert(
    graph.status === 200 &&
      graph.data?.dataSource === 'mongodb_live' &&
      graph.data?.nodes?.length >= 5 &&
      graph.data?.edges?.some((e) => e.relation === 'assigned_asset'),
    `Digital Twin graph returns live MongoDB nodes (${graph.data?.nodes?.length}) & edges (${graph.data?.edges?.length})`
  );

  // 10. Audit hash chain integrity
  const chain = await verifyAuditChain(500);
  assert(chain.valid === true, `Audit log SHA-256 hash chain verified (${chain.checkedCount} entries)`);

  // Cleanup all synthetic QA data
  await Promise.all([
    db.collection(COLLECTIONS.ORGANIZATIONS).deleteOne({ _id: orgId }),
    db.collection(COLLECTIONS.SUBSCRIPTIONS).deleteMany({ organizationId: orgId }),
    db.collection(COLLECTIONS.LOCATIONS).deleteMany({ organizationId: orgId }),
    db.collection(COLLECTIONS.DEPARTMENTS).deleteMany({ organizationId: orgId }),
    db.collection(COLLECTIONS.EMPLOYEES).deleteMany({ organizationId: orgId }),
    db.collection(COLLECTIONS.ASSETS).deleteMany({ organizationId: orgId }),
    db.collection(COLLECTIONS.ASSET_ALLOCATIONS).deleteMany({ organizationId: orgId }),
    db.collection(COLLECTIONS.INVITATIONS).deleteMany({ organizationId: orgId }),
    db.collection(COLLECTIONS.NOTIFICATIONS).deleteMany({ $or: [{ organizationId: orgId }, { userId: indUserId }] }),
    db.collection(COLLECTIONS.USERS).deleteOne({ _id: indUserId }),
    db.collection(COLLECTIONS.USER_ROLES).deleteMany({ userId: indUserId }),
    db.collection(COLLECTIONS.SESSIONS).deleteMany({ userId: indUserId }),
  ]);

  console.log(`\n=== SUMMARY: ${passed} PASS / ${failed} FAIL ===\n`);
  await closeMongo();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(async (err) => {
  console.error('Verification crashed:', err);
  await closeMongo();
  process.exit(1);
});
