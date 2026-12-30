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

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`  PASS: ${msg}`);
}

async function main() {
  console.log('=== Platform Access Control Center Live Security Tests ===');

  const login = await req('/auth/super-admin/login', {
    method: 'POST',
    body: { identifier: ADMIN_ID, password: ADMIN_PASSWORD },
  });
  assert(login.status === 200, 'Super Admin authenticated');
  const cookie = login.setCookie.map((c) => c.split(';')[0]).join('; ');
  const csrf = login.data.csrfToken;

  const catalog = await req('/roles/catalog', { cookie });
  assert(
    catalog.status === 200 &&
      catalog.data.modules.length === 16 &&
      catalog.data.actions.length === 7 &&
      catalog.data.accessScopes.length === 5,
    'Catalog returns 16 modules × 7 actions and 5 access scopes'
  );

  const rolesRes = await req('/roles', { cookie });
  const sysRoles = rolesRes.data.roles.filter((r) => r.isSystem);
  assert(sysRoles.length === 8, `All 8 system roles exist (${sysRoles.length})`);

  const superRole = sysRoles.find((r) => r.code === 'SUPER_ADMIN');
  const blockCreateSuper = await req('/roles', {
    method: 'POST',
    cookie,
    csrf,
    body: { code: 'SUPER_ADMIN', name: 'Fake Super' },
  });
  assert(blockCreateSuper.status === 403, 'Creating SUPER_ADMIN role blocked (403)');

  const blockDeactivateSuper = await req(`/roles/${superRole.id}/status`, {
    method: 'PATCH',
    cookie,
    csrf,
    body: { status: 'inactive' },
  });
  assert(blockDeactivateSuper.status === 403, 'Deactivating SUPER_ADMIN blocked (403)');

  const blockDeleteSys = await req(`/roles/${superRole.id}`, {
    method: 'DELETE',
    cookie,
    csrf,
  });
  assert(blockDeleteSys.status === 403, 'Deleting system role blocked (403)');

  const blockEscalate = await req('/roles', {
    method: 'POST',
    cookie,
    csrf,
    body: {
      code: 'BAD_ORG_ROLE',
      name: 'Escalation Test',
      accessScope: 'organization',
      matrixPermissions: ['database_center.view'],
    },
  });
  assert(
    blockEscalate.status === 403 && blockEscalate.data.error === 'PRIVILEGE_ESCALATION_BLOCKED',
    'Granting platform-only database_center.view to org role blocked (403)'
  );

  const dup = await req(`/roles/${superRole.id}/duplicate`, {
    method: 'POST',
    cookie,
    csrf,
    body: { name: 'QA Cloned Role' },
  });
  assert(
    dup.status === 201 &&
      dup.data.role.accessScope === 'organization' &&
      !dup.data.role.matrixPermissions.includes('database_center.view'),
    'Duplicating SUPER_ADMIN strips platform-only perms & lowers scope to organization'
  );
  const customId = dup.data.role.id;

  const upd = await req(`/roles/${customId}`, {
    method: 'PUT',
    cookie,
    csrf,
    body: {
      accessScope: 'branches',
      matrixPermissions: ['assets.view', 'assets.edit', 'reports.view'],
      reason: 'QA scope and permission update test',
    },
  });
  assert(upd.status === 200 && upd.data.changesLogged > 0, `Custom role updated & diff logged (${upd.data.changesLogged} history entries)`);

  const lookup = await req('/roles/user-lookup?q=vaidik', { cookie });
  assert(
    lookup.status === 200 &&
      lookup.data.users.length >= 1 &&
      lookup.data.users[0].effectiveMatrixPermissions.includes('database_center.view'),
    'User Access Lookup returns real effective permissions for vaidikpandya'
  );

  const hist = await req('/roles/history', { cookie });
  assert(
    hist.status === 200 && hist.data.history.length >= 2 && hist.data.chain.valid === true,
    `Permission History SHA-256 chain VERIFIED (${hist.data.chain.checkedCount} entries)`
  );

  const del = await req(`/roles/${customId}`, { method: 'DELETE', cookie, csrf });
  assert(del.status === 200, 'Unassigned custom role deleted cleanly');

  await req('/auth/logout', { method: 'POST', cookie, csrf });
  console.log('\nALL ACCESS CONTROL CENTER SECURITY TESTS PASSED!');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
