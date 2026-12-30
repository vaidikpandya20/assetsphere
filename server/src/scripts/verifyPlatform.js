/**
 * AssetSphere End-to-End Platform Verification Suite
 * ---------------------------------------------------------------------------
 * Tests all 8 roles on common /api/v1/auth/login, canonical dashboardPath,
 * multi-tenant isolation, RBAC blocks, Auditor read-only enforcement, live
 * cross-module sync, automatic UTC timestamps, soft delete, notifications,
 * Super Admin reset-password/activity/subscriptions, maintenance mode,
 * Database Center telemetry & protection, and audit SHA-256 hash chain.
 *
 * Cleans up all synthetic test records before exiting.
 */
import '../config/env.js';
import { env } from '../config/env.js';
import { COLLECTIONS, closeMongo, connectMongo, getDb } from '../mongo/client.js';
import { verifyAuditChain } from '../utils/audit.js';

const BASE = `http://localhost:${env.PORT}/api/v1`;
const RUN_TAG = `qa-${Date.now().toString(36)}`;
const TEST_PW = 'AssetTest@2026!';

let passed = 0;
let failed = 0;
const cleanup = {
  orgIds: [],
  userIds: [],
  emails: [],
};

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
    return Object.entries(this.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  _storeCookies(res) {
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
    const cookie = this._cookieHeader();
    if (cookie) headers.Cookie = cookie;
    if (this.csrf && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      headers['X-CSRF-Token'] = this.csrf;
    }
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    this._storeCookies(res);
    const data = await res.json().catch(() => ({}));
    if (data?.csrfToken) this.csrf = data.csrfToken;
    return { status: res.status, data };
  }
}

async function run() {
  console.log('\n=== AssetSphere Full Platform Verification ===\n');
  await connectMongo();
  const db = getDb();

  // 1. Health & MongoDB Telemetry
  const sa = new Client();
  const health = await sa.req('/health');
  assert(
    health.status === 200 && health.data?.database?.connected === true && health.data?.database?.telemetry,
    'Health endpoint reports live MongoDB telemetry',
    JSON.stringify(health.data)
  );
  assert(
    !JSON.stringify(health.data).includes('mongodb://'),
    'Health endpoint never leaks MongoDB connection URI'
  );

  // 2. Super Admin login via COMMON /api/v1/auth/login
  const saLogin = await sa.req('/auth/login', {
    method: 'POST',
    body: { identifier: env.INITIAL_SUPER_ADMIN_ID, password: env.INITIAL_SUPER_ADMIN_PASSWORD },
  });
  assert(
    saLogin.status === 200 && saLogin.data?.user?.dashboardPath === '/super-admin/dashboard',
    'SUPER_ADMIN logs in via common /auth/login -> /super-admin/dashboard',
    JSON.stringify(saLogin.data)
  );

  // 3. Invalid login rejected
  const badLogin = await new Client().req('/auth/login', {
    method: 'POST',
    body: { identifier: 'vaidikpandya', password: 'WrongPassword123!' },
  });
  assert(badLogin.status === 401, 'Invalid credentials rejected (401)');

  // 4. Create 2 isolated test organizations
  const orgARes = await sa.req('/organizations', {
    method: 'POST',
    body: { name: `Alpha Corp ${RUN_TAG}`, email: `alpha-${RUN_TAG}@test.local`, city: 'Pune', country: 'India', plan: 'standard' },
  });
  const orgBRes = await sa.req('/organizations', {
    method: 'POST',
    body: { name: `Beta Ltd ${RUN_TAG}`, email: `beta-${RUN_TAG}@test.local`, city: 'Mumbai', country: 'India', plan: 'growth' },
  });
  assert(orgARes.status === 201 && orgBRes.status === 201, 'Created two isolated organizations (Alpha & Beta)');
  const orgAId = orgARes.data.organization.id;
  const orgBId = orgBRes.data.organization.id;
  cleanup.orgIds.push(orgAId, orgBId);

  // Verify default subscriptions auto-created
  const subsRes = await sa.req(`/ops/subscriptions?organizationId=${orgAId}`);
  assert(subsRes.status === 200 && subsRes.data.subscriptions?.length === 1, 'Default subscription auto-created for new org');

  // 5. Create users for all 7 non-Super-Admin roles in Org A + 1 Owner in Org B
  const roleSpecs = [
    ['ORGANIZATION_OWNER', '/owner/dashboard'],
    ['ORGANIZATION_ADMIN', '/organization-admin/dashboard'],
    ['HR_MANAGER', '/hr/dashboard'],
    ['IT_ASSET_MANAGER', '/it-assets/dashboard'],
    ['DEPARTMENT_MANAGER', '/department-manager/dashboard'],
    ['EMPLOYEE', '/employee/dashboard'],
    ['AUDITOR', '/auditor/dashboard'],
  ];

  const clients = { SUPER_ADMIN: sa };
  const users = { SUPER_ADMIN: saLogin.data.user };

  for (const [roleCode, expectedPath] of roleSpecs) {
    const email = `${roleCode.toLowerCase()}-${RUN_TAG}@alpha.local`;
    cleanup.emails.push(email);
    const created = await sa.req('/users', {
      method: 'POST',
      body: { fullName: `QA ${roleCode}`, email, password: TEST_PW, organizationId: orgAId, roleCode },
    });
    assert(created.status === 201, `Created test user for ${roleCode}`, JSON.stringify(created.data));
    cleanup.userIds.push(created.data.user.id);

    // Clear mustChangePassword for automated test flow (tested separately below)
    await db.collection(COLLECTIONS.USERS).updateOne({ _id: created.data.user.id }, { $set: { mustChangePassword: false } });

    const c = new Client();
    const login = await c.req('/auth/login', { method: 'POST', body: { identifier: email, password: TEST_PW } });
    assert(
      login.status === 200 && login.data?.user?.dashboardPath === expectedPath,
      `${roleCode} common login -> ${expectedPath}`,
      `got status=${login.status} path=${login.data?.user?.dashboardPath}`
    );
    clients[roleCode] = c;
    users[roleCode] = login.data.user;
  }

  // Create Org B Owner
  const orgBEmail = `owner-${RUN_TAG}@beta.local`;
  cleanup.emails.push(orgBEmail);
  const orgBUserRes = await sa.req('/users', {
    method: 'POST',
    body: { fullName: 'QA Beta Owner', email: orgBEmail, password: TEST_PW, organizationId: orgBId, roleCode: 'ORGANIZATION_OWNER' },
  });
  cleanup.userIds.push(orgBUserRes.data.user.id);
  await db.collection(COLLECTIONS.USERS).updateOne({ _id: orgBUserRes.data.user.id }, { $set: { mustChangePassword: false } });
  const betaOwner = new Client();
  await betaOwner.req('/auth/login', { method: 'POST', body: { identifier: orgBEmail, password: TEST_PW } });

  // 6. RBAC & Auditor Read-Only checks
  assert((await clients.EMPLOYEE.req('/super-admin/stats')).status === 403, 'EMPLOYEE blocked from /super-admin/stats (403)');
  assert((await clients.ORGANIZATION_OWNER.req('/database/overview')).status === 403, 'OWNER blocked from Database Center (403)');
  assert((await clients.EMPLOYEE.req('/ops/employees', { method: 'POST', body: { fullName: 'Nope', email: `n-${RUN_TAG}@x.com` } })).status === 403, 'EMPLOYEE blocked from creating employee (403)');
  assert((await clients.AUDITOR.req('/ops/employees', { method: 'POST', body: { fullName: 'Nope', email: `a-${RUN_TAG}@x.com` } })).status === 403, 'AUDITOR blocked from creating employee (403 read-only)');
  assert((await clients.AUDITOR.req('/ops/attendance', { method: 'POST', body: {} })).status === 403, 'AUDITOR blocked from attendance mutation (403 read-only)');
  assert((await clients.AUDITOR.req('/ops/employees')).status === 200, 'AUDITOR allowed read-only GET /ops/employees (200)');

  // 7. Live Data Sync, Timestamps & Notifications across Org A
  const empRes = await clients.HR_MANAGER.req('/ops/employees', {
    method: 'POST',
    body: {
      fullName: 'Riya Sharma',
      email: users.EMPLOYEE.email,
      designation: 'Product Engineer',
      userId: users.EMPLOYEE.id,
    },
  });
  assert(
    empRes.status === 201 && empRes.data.employee?.createdAt && empRes.data.employee?.organizationId === orgAId,
    'HR creates employee with server UTC timestamp & organizationId'
  );
  const empId = empRes.data.employee.id;

  // Visible immediately to Owner & Auditor
  const ownerSummary = await clients.ORGANIZATION_OWNER.req('/ops/summary');
  assert(ownerSummary.data.stats.totalEmployees === 1, 'Employee syncs live to Owner summary (count=1)');

  // Cross-tenant isolation: Beta Owner sees ZERO Alpha employees!
  const betaEmps = await betaOwner.req('/ops/employees');
  assert(betaEmps.status === 200 && betaEmps.data.employees.length === 0, 'Tenant isolation: Org B sees 0 Org A employees');
  const betaSteal = await betaOwner.req(`/ops/employees/${empId}`, { method: 'PUT', body: { fullName: 'Hacked' } });
  assert(betaSteal.status === 403, 'Tenant isolation: Org B blocked from editing Org A employee (403)');

  // IT registers & atomically allocates asset -> Employee sees it & gets notified
  const assetRes = await clients.IT_ASSET_MANAGER.req('/ops/assets', {
    method: 'POST',
    body: { name: 'ThinkPad X1 Carbon', category: 'Laptop', brand: 'Lenovo', value: 1850 },
  });
  assert(assetRes.status === 201, 'IT Manager registers asset');
  const assetId = assetRes.data.asset.id;

  const allocRes = await clients.IT_ASSET_MANAGER.req('/ops/allocations', {
    method: 'POST',
    body: { assetId, employeeId: empId, notes: 'QA handover' },
  });
  assert(allocRes.status === 201 && allocRes.data.asset?.status === 'allocated', 'Asset allocated atomically (status=allocated)');

  const empAllocs = await clients.EMPLOYEE.req('/ops/allocations');
  assert(empAllocs.data.allocations?.some((a) => a.assetId === assetId), 'Allocated asset visible immediately on Employee dashboard');

  // Employee checks in & out + applies for leave -> HR approves -> Employee notified
  const checkIn = await clients.EMPLOYEE.req('/ops/attendance', { method: 'POST', body: {} });
  assert(checkIn.status === 201 && checkIn.data.record?.checkInAt, 'Employee check-in recorded with UTC timestamp');
  const checkOut = await clients.EMPLOYEE.req(`/ops/attendance/${checkIn.data.record.id}/checkout`, { method: 'POST' });
  assert(checkOut.status === 200 && checkOut.data.record?.status === 'checked_out', 'Employee check-out updated status');

  const leaveRes = await clients.EMPLOYEE.req('/ops/leaves', {
    method: 'POST',
    body: { leaveType: 'annual', startDate: '2026-12-29', endDate: '2026-12-30', reason: 'Family travel' },
  });
  assert(leaveRes.status === 201, 'Employee submits leave application');

  const hrApprove = await clients.HR_MANAGER.req(`/ops/leaves/${leaveRes.data.leave.id}/decision`, {
    method: 'PATCH',
    body: { decision: 'approved', note: 'Approved' },
  });
  assert(hrApprove.status === 200 && hrApprove.data.leave?.status === 'approved', 'HR approves leave request');

  const empNotifs = await clients.EMPLOYEE.req('/ops/notifications');
  assert(
    empNotifs.status === 200 && empNotifs.data.notifications.length >= 2,
    'Employee received automatic real-time notifications (asset + leave)',
    `got ${empNotifs.data.notifications?.length || 0}`
  );

  // Employee ticket -> IT resolves
  const tktRes = await clients.EMPLOYEE.req('/ops/support-tickets', {
    method: 'POST',
    body: { subject: 'Wi-Fi cert renewal', priority: 'high' },
  });
  assert(tktRes.status === 201, 'Employee submits support ticket');
  const tktResolve = await clients.IT_ASSET_MANAGER.req(`/ops/support-tickets/${tktRes.data.ticket.id}`, {
    method: 'PATCH',
    body: { status: 'resolved' },
  });
  assert(tktResolve.status === 200 && tktResolve.data.ticket?.status === 'resolved', 'IT resolves support ticket');

  // Manager creates task -> Employee completes
  const taskRes = await clients.DEPARTMENT_MANAGER.req('/ops/tasks', {
    method: 'POST',
    body: { title: 'Submit asset tag check', assignedToUserId: users.EMPLOYEE.id, assignedToName: users.EMPLOYEE.fullName, priority: 'medium' },
  });
  assert(taskRes.status === 201, 'Dept Manager assigns task');
  const taskDone = await clients.EMPLOYEE.req(`/ops/tasks/${taskRes.data.task.id}`, {
    method: 'PATCH',
    body: { status: 'completed' },
  });
  assert(taskDone.status === 200 && taskDone.data.task?.status === 'completed', 'Employee completes assigned task');

  // Soft delete employee
  const delEmp = await clients.HR_MANAGER.req(`/ops/employees/${empId}`, { method: 'DELETE' });
  assert(delEmp.status === 200, 'HR soft-deletes employee');
  const rawEmp = await db.collection(COLLECTIONS.EMPLOYEES).findOne({ _id: empId });
  assert(rawEmp?.isDeleted === true && Boolean(rawEmp?.deletedAt) && Boolean(rawEmp?.deletedBy), 'Soft-deleted record preserved with deletedAt/deletedBy');

  // 8. Super Admin Reset Password, Activity History, DB Monitoring & Protected Edit Block
  const actRes = await sa.req(`/users/${users.EMPLOYEE.id}/activity`);
  assert(actRes.status === 200 && actRes.data.activity.length > 0, 'Super Admin retrieves user activity history from audit_logs');

  const resetRes = await sa.req(`/users/${users.EMPLOYEE.id}/reset-password`, {
    method: 'POST',
    body: { newPassword: 'TempPassword@999!', requireChange: true },
  });
  assert(resetRes.status === 200 && resetRes.data.mustChangePassword === true, 'Super Admin resets user password');
  assert((await clients.EMPLOYEE.req('/auth/me')).status === 401, 'Previous user session revoked immediately after password reset');

  const monRes = await sa.req('/database/monitoring');
  assert(
    monRes.status === 200 && monRes.data.telemetry?.databaseName === 'assetsphere' && monRes.data.telemetry?.lastOperationAt,
    'Database monitoring returns full runtime telemetry'
  );
  const blockAuditDel = await sa.req('/database/collections/audit_logs/documents/fake?confirm=true', { method: 'DELETE' });
  assert(blockAuditDel.status === 403, 'Database Center blocks deletion on immutable audit_logs (403)');

  // 9. Maintenance Mode blocks non-Super-Admin, allows Super Admin
  await sa.req('/super-admin/platform-settings', {
    method: 'PUT',
    body: { settings: { maintenance_mode: { enabled: true, message: 'QA maintenance check' } } },
  });
  const maintBlock = await new Client().req('/auth/login', {
    method: 'POST',
    body: { identifier: users.ORGANIZATION_OWNER.email, password: TEST_PW },
  });
  assert(maintBlock.status === 503 && maintBlock.data?.error === 'MAINTENANCE_MODE', 'Maintenance mode blocks non-Super-Admin login (503)');
  await sa.req('/super-admin/platform-settings', {
    method: 'PUT',
    body: { settings: { maintenance_mode: { enabled: false, message: 'AssetSphere is undergoing scheduled maintenance.' } } },
  });

  // 10. Audit SHA-256 hash chain verification
  const chain = await verifyAuditChain(500);
  assert(chain.valid === true, `Audit log SHA-256 hash chain verified (${chain.checkedCount} entries)`, JSON.stringify(chain));

  // Cleanup synthetic test records (never touch bootstrap Super Admin or audit chain!)
  await Promise.all([
    db.collection(COLLECTIONS.ORGANIZATIONS).deleteMany({ _id: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.SUBSCRIPTIONS).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.USERS).deleteMany({ _id: { $in: cleanup.userIds } }),
    db.collection(COLLECTIONS.USER_ROLES).deleteMany({ userId: { $in: cleanup.userIds } }),
    db.collection(COLLECTIONS.SESSIONS).deleteMany({ userId: { $in: cleanup.userIds } }),
    db.collection(COLLECTIONS.EMPLOYEES).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.ASSETS).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.ASSET_ALLOCATIONS).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.ATTENDANCE).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.LEAVES).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.SUPPORT_TICKETS).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.TASKS).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
    db.collection(COLLECTIONS.NOTIFICATIONS).deleteMany({ organizationId: { $in: cleanup.orgIds } }),
  ]);

  console.log(`\n=== SUMMARY: ${passed} PASS / ${failed} FAIL ===\n`);
  await closeMongo();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(async (err) => {
  console.error('Verification suite crashed:', err);
  await closeMongo();
  process.exit(1);
});
