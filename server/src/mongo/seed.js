import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import {
  DEFAULT_MATRIX_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  ROLES,
  ROLE_DEFINITIONS,
  normalizeAccessScope,
} from '../config/constants.js';
import { hashPassword } from '../utils/crypto.js';
import { logAudit } from '../utils/audit.js';
import { COLLECTIONS, closeMongo, connectMongo, getDb, newId } from './client.js';

const __filename = fileURLToPath(import.meta.url);

export async function ensureIndexes(db) {
  const specs = [
    [COLLECTIONS.ORGANIZATIONS, { tenantCode: 1 }, { unique: true }],
    [COLLECTIONS.ORGANIZATIONS, { slug: 1 }, { unique: true }],
    [COLLECTIONS.ORGANIZATIONS, { status: 1 }, {}],
    [COLLECTIONS.LOCATIONS, { organizationId: 1, name: 1 }, { unique: true }],
    [COLLECTIONS.DEPARTMENTS, { organizationId: 1, name: 1 }, { unique: true }],
    [COLLECTIONS.DESIGNATIONS, { organizationId: 1, title: 1 }, { unique: true }],
    [COLLECTIONS.USERS, { email: 1 }, { unique: true }],
    [COLLECTIONS.USERS, { adminId: 1 }, { unique: true, partialFilterExpression: { adminId: { $type: 'string' } } }],
    [COLLECTIONS.USERS, { username: 1 }, { unique: true, partialFilterExpression: { username: { $type: 'string' } } }],
    [COLLECTIONS.USERS, { organizationId: 1, status: 1 }, {}],
    [COLLECTIONS.ROLES, { code: 1 }, { unique: true }],
    [COLLECTIONS.PERMISSIONS, { key: 1 }, { unique: true }],
    [COLLECTIONS.USER_ROLES, { userId: 1, roleCode: 1 }, { unique: true }],
    [COLLECTIONS.INVITATIONS, { inviteCode: 1 }, { unique: true }],
    [COLLECTIONS.INVITATIONS, { organizationId: 1, status: 1 }, {}],
    [COLLECTIONS.SESSIONS, { tokenHash: 1 }, { unique: true }],
    [COLLECTIONS.SESSIONS, { userId: 1, revokedAt: 1 }, {}],
    [COLLECTIONS.AUDIT_LOGS, { sequence: 1 }, { unique: true }],
    [COLLECTIONS.AUDIT_LOGS, { createdAt: -1 }, {}],
    [COLLECTIONS.AUDIT_LOGS, { organizationId: 1, action: 1 }, {}],
    [COLLECTIONS.BACKUPS, { createdAt: -1 }, {}],
    [COLLECTIONS.PERMISSION_HISTORY, { sequence: 1 }, { unique: true }],
    [COLLECTIONS.PERMISSION_HISTORY, { createdAt: -1 }, {}],
    [COLLECTIONS.PERMISSION_HISTORY, { roleId: 1, createdAt: -1 }, {}],
    [COLLECTIONS.ASSETS, { organizationId: 1, status: 1, isDeleted: 1 }, {}],
    [COLLECTIONS.ASSETS, { organizationId: 1, assetTag: 1 }, { unique: true, sparse: true }],
    [COLLECTIONS.EMPLOYEES, { organizationId: 1, email: 1 }, { unique: true }],
    [COLLECTIONS.EMPLOYEES, { organizationId: 1, status: 1, isDeleted: 1 }, {}],
    [COLLECTIONS.ASSET_ALLOCATIONS, { organizationId: 1, status: 1 }, {}],
    [COLLECTIONS.ASSET_ALLOCATIONS, { assetId: 1, status: 1 }, {}],
    [COLLECTIONS.ATTENDANCE, { organizationId: 1, userId: 1, date: 1 }, { unique: true }],
    [COLLECTIONS.LEAVES, { organizationId: 1, status: 1, isDeleted: 1 }, {}],
    [COLLECTIONS.LEAVES, { userId: 1, createdAt: -1 }, {}],
    [COLLECTIONS.MAINTENANCE, { organizationId: 1, status: 1, isDeleted: 1 }, {}],
    [COLLECTIONS.SUPPORT_TICKETS, { organizationId: 1, status: 1, isDeleted: 1 }, {}],
    [COLLECTIONS.TASKS, { organizationId: 1, assignedToUserId: 1, status: 1 }, {}],
    [COLLECTIONS.NOTIFICATIONS, { userId: 1, read: 1, createdAt: -1 }, {}],
    [COLLECTIONS.NOTIFICATIONS, { organizationId: 1, createdAt: -1 }, {}],
    [COLLECTIONS.SUBSCRIPTIONS, { organizationId: 1 }, { unique: true }],
  ];

  // Ensure all core collections exist visibly in MongoDB Database Center
  const existingCols = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name)
  );
  for (const name of Object.values(COLLECTIONS)) {
    if (!existingCols.has(name)) {
      await db.createCollection(name);
    }
  }

  // Migrate legacy sparse adminId_1 index to partialFilterExpression safely
  await db.collection(COLLECTIONS.USERS).updateMany({ adminId: null }, { $unset: { adminId: '' } });
  const userIndexes = await db.collection(COLLECTIONS.USERS).indexes().catch(() => []);
  const legacyAdminIdx = userIndexes.find((i) => i.name === 'adminId_1' && i.sparse && !i.partialFilterExpression);
  if (legacyAdminIdx) {
    await db.collection(COLLECTIONS.USERS).dropIndex('adminId_1').catch(() => {});
  }

  for (const [colName, keys, opts] of specs) {
    await db.collection(colName).createIndex(keys, opts);
  }
}

export async function seedMongo() {
  const db = await connectMongo();
  await ensureIndexes(db);

  // 1. Seed permissions
  for (const perm of PERMISSION_DEFINITIONS) {
    await db.collection(COLLECTIONS.PERMISSIONS).updateOne(
      { key: perm.key },
      {
        $set: {
          key: perm.key,
          module: perm.module,
          description: perm.description,
          updatedAt: new Date().toISOString(),
        },
        $setOnInsert: {
          _id: newId(),
          createdAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
  }

  // 2. Seed all 8 system roles with default permissions & matrix permissions (non-destructive)
  for (const role of ROLE_DEFINITIONS) {
    const existing = await db.collection(COLLECTIONS.ROLES).findOne({ code: role.code });
    if (!existing) {
      await db.collection(COLLECTIONS.ROLES).insertOne({
        _id: newId(),
        code: role.code,
        name: role.name,
        description: role.description,
        scope: role.scope,
        accessScope: normalizeAccessScope(role.scope),
        rank: role.rank,
        dashboardPath: role.dashboardPath,
        isSystem: true,
        status: 'active',
        permissions: DEFAULT_ROLE_PERMISSIONS[role.code] || [],
        matrixPermissions: DEFAULT_MATRIX_PERMISSIONS[role.code] || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } else {
      await db.collection(COLLECTIONS.ROLES).updateOne(
        { _id: existing._id },
        {
          $set: {
            isSystem: true,
            dashboardPath: role.dashboardPath,
            accessScope: existing.accessScope || normalizeAccessScope(existing.scope || role.scope),
            status: existing.status || 'active',
            matrixPermissions:
              Array.isArray(existing.matrixPermissions) && existing.matrixPermissions.length > 0
                ? existing.matrixPermissions
                : DEFAULT_MATRIX_PERMISSIONS[role.code] || [],
          },
        }
      );
    }
  }

  // 3. Seed bootstrap Super Admin account (password read strictly from env, hashed with Argon2id)
  const adminId = env.INITIAL_SUPER_ADMIN_ID.trim().toLowerCase();
  const adminEmail = env.INITIAL_SUPER_ADMIN_EMAIL.trim().toLowerCase();
  const adminName = env.INITIAL_SUPER_ADMIN_NAME.trim();
  const initialPassword = env.INITIAL_SUPER_ADMIN_PASSWORD;

  const existingAdmin = await db.collection(COLLECTIONS.USERS).findOne({
    $or: [{ adminId }, { email: adminEmail }],
  });

  let superAdminStatus = 'already_exists';
  let superAdminId = existingAdmin?._id || null;

  if (!superAdminId) {
    if (!initialPassword || initialPassword.length < 8) {
      throw new Error(
        'INITIAL_SUPER_ADMIN_PASSWORD must be configured in server/.env (8+ chars) before seeding.'
      );
    }
    const passwordHash = await hashPassword(initialPassword);
    superAdminId = newId();
    const now = new Date().toISOString();

    await db.collection(COLLECTIONS.USERS).insertOne({
      _id: superAdminId,
      organizationId: null,
      adminId,
      email: adminEmail,
      fullName: adminName,
      phoneNumber: null,
      passwordHash,
      status: 'active',
      emailVerified: true,
      mustChangePassword: env.INITIAL_SUPER_ADMIN_FORCE_CHANGE,
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    });
    superAdminStatus = 'created';

    await logAudit({
      actorUserId: superAdminId,
      actorName: 'System Seed',
      actorRole: 'SYSTEM',
      action: 'SUPER_ADMIN_BOOTSTRAPPED',
      entityType: 'user',
      entityId: superAdminId,
      severity: 'info',
      description: `Bootstrap Super Admin account (@${adminId}) seeded with Argon2id password hash.`,
    });
  }

  const superRole = await db.collection(COLLECTIONS.ROLES).findOne({ code: ROLES.SUPER_ADMIN });
  await db.collection(COLLECTIONS.USER_ROLES).updateOne(
    { userId: superAdminId, roleCode: ROLES.SUPER_ADMIN },
    {
      $setOnInsert: {
        _id: newId(),
        userId: superAdminId,
        roleId: superRole._id,
        roleCode: ROLES.SUPER_ADMIN,
        organizationId: null,
        assignedBy: superAdminId,
        assignedAt: new Date().toISOString(),
      },
    },
    { upsert: true }
  );

  // 4. Default platform settings
  const defaults = [
    ['platform_name', { text: 'AssetSphere' }],
    ['tagline', { text: 'One Platform. Smarter Organizations.' }],
    ['allow_public_org_registration', { enabled: true }],
    ['require_email_verification', { enabled: true }],
    ['session_timeout_hours', { hours: env.SESSION_TTL_HOURS }],
    ['password_min_length', { length: 8 }],
    ['max_failed_login_attempts', { count: 5 }],
    ['lockout_minutes', { minutes: 15 }],
    ['maintenance_mode', { enabled: false, message: 'AssetSphere is undergoing scheduled maintenance. Please check back shortly.' }],
    ['branding_primary_color', { hex: '#526B46' }],
    ['notifications_in_app_enabled', { enabled: true }],
    ['notifications_email_enabled', { enabled: false }],
    ['default_subscription_plan', { plan: 'standard', seatLimit: 50, assetLimit: 250, storageQuotaMB: 1024 }],
  ];
  for (const [key, value] of defaults) {
    await db.collection(COLLECTIONS.PLATFORM_SETTINGS).updateOne(
      { _id: key },
      { $setOnInsert: { _id: key, key, value, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
  }

  return {
    database: db.databaseName,
    collections: Object.keys(COLLECTIONS).length,
    roles: ROLE_DEFINITIONS.length,
    permissions: PERMISSION_DEFINITIONS.length,
    superAdminStatus,
    superAdminAdminId: adminId,
  };
}

if (process.argv[1] === __filename) {
  console.log('Seeding AssetSphere MongoDB database...');
  seedMongo()
    .then((res) => {
      console.log('Seed complete:', res);
      return closeMongo();
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      closeMongo().finally(() => process.exit(1));
    });
}
