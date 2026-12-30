import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  ROLES,
  ROLE_DEFINITIONS,
} from '../config/constants.js';
import { hashPassword } from '../utils/crypto.js';
import { pool, withTransaction } from './pool.js';

const __filename = fileURLToPath(import.meta.url);

export async function seedDatabase() {
  return withTransaction(async (client) => {
    // 1. Seed centralized permissions
    const permIdByKey = {};
    for (const perm of PERMISSION_DEFINITIONS) {
      const { rows } = await client.query(
        `INSERT INTO permissions (permission_key, module, description)
         VALUES ($1, $2, $3)
         ON CONFLICT (permission_key) DO UPDATE
           SET module = EXCLUDED.module,
               description = EXCLUDED.description
         RETURNING id, permission_key`,
        [perm.key, perm.module, perm.description]
      );
      permIdByKey[rows[0].permission_key] = rows[0].id;
    }

    // 2. Seed all 8 global system roles
    const roleIdByCode = {};
    for (const role of ROLE_DEFINITIONS) {
      const existing = await client.query(
        `SELECT id FROM roles WHERE code = $1 AND organization_id IS NULL`,
        [role.code]
      );
      if (existing.rows.length > 0) {
        const id = existing.rows[0].id;
        await client.query(
          `UPDATE roles
           SET name = $2, description = $3, scope = $4, rank = $5,
               dashboard_path = $6, is_system = TRUE, updated_at = NOW()
           WHERE id = $1`,
          [id, role.name, role.description, role.scope, role.rank, role.dashboardPath]
        );
        roleIdByCode[role.code] = id;
      } else {
        const { rows } = await client.query(
          `INSERT INTO roles (organization_id, code, name, description, scope, rank, dashboard_path, is_system)
           VALUES (NULL, $1, $2, $3, $4, $5, $6, TRUE)
           RETURNING id`,
          [role.code, role.name, role.description, role.scope, role.rank, role.dashboardPath]
        );
        roleIdByCode[role.code] = rows[0].id;
      }
    }

    // 3. Seed default role_permissions mappings
    for (const [roleCode, permKeys] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      const roleId = roleIdByCode[roleCode];
      if (!roleId) continue;
      for (const permKey of permKeys) {
        const permId = permIdByKey[permKey];
        if (!permId) continue;
        await client.query(
          `INSERT INTO role_permissions (role_id, permission_id)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING`,
          [roleId, permId]
        );
      }
    }

    // 4. Seed initial Super Admin account securely using Argon2id
    const adminId = env.INITIAL_SUPER_ADMIN_ID.trim().toLowerCase();
    const adminEmail = env.INITIAL_SUPER_ADMIN_EMAIL.trim().toLowerCase();
    const adminName = env.INITIAL_SUPER_ADMIN_NAME.trim();
    const initialPassword = env.INITIAL_SUPER_ADMIN_PASSWORD;

    const existingAdmin = await client.query(
      `SELECT id, admin_id, email FROM users
       WHERE LOWER(admin_id) = $1 OR LOWER(email) = $2
       LIMIT 1`,
      [adminId, adminEmail]
    );

    let superAdminStatus = 'already_exists';
    let superAdminUserId = existingAdmin.rows[0]?.id || null;

    if (!superAdminUserId) {
      if (!initialPassword || initialPassword.length < 8) {
        throw new Error(
          'INITIAL_SUPER_ADMIN_PASSWORD must be set in server/.env (at least 8 characters) to seed the Super Admin account.'
        );
      }
      const passwordHash = await hashPassword(initialPassword);

      const { rows } = await client.query(
        `INSERT INTO users (
           organization_id, admin_id, email, full_name, password_hash,
           status, email_verified, must_change_password
         )
         VALUES (NULL, $1, $2, $3, $4, 'active', TRUE, $5)
         RETURNING id`,
        [
          adminId,
          adminEmail,
          adminName,
          passwordHash,
          env.INITIAL_SUPER_ADMIN_FORCE_CHANGE,
        ]
      );
      superAdminUserId = rows[0].id;
      superAdminStatus = 'created';

      await client.query(
        `INSERT INTO audit_logs (
           actor_user_id, actor_name, actor_role, action, entity_type, entity_id, description
         )
         VALUES ($1, 'System Seed', 'SYSTEM', 'SUPER_ADMIN_SEEDED', 'user', $2, $3)`,
        [
          superAdminUserId,
          superAdminUserId,
          `Initial Super Admin account (${adminId}) created via secure seed script.`,
        ]
      );
    }

    // Ensure SUPER_ADMIN role binding always exists for the seeded admin
    await client.query(
      `INSERT INTO user_roles (user_id, role_id, organization_id, assigned_by)
       VALUES ($1, $2, NULL, $1)
       ON CONFLICT (user_id, role_id) WHERE organization_id IS NULL DO NOTHING`,
      [superAdminUserId, roleIdByCode[ROLES.SUPER_ADMIN]]
    );

    // 5. Default platform settings
    const defaults = [
      { key: 'platform_name', value: { text: 'AssetSphere' } },
      { key: 'tagline', value: { text: 'One Platform. Smarter Organizations.' } },
      { key: 'allow_public_org_registration', value: { enabled: true } },
      { key: 'session_timeout_hours', value: { hours: env.SESSION_TTL_HOURS } },
      { key: 'require_email_verification', value: { enabled: true } },
      { key: 'password_min_length', value: { length: 8 } },
    ];
    for (const item of defaults) {
      await client.query(
        `INSERT INTO platform_settings (key, value)
         VALUES ($1, $2::jsonb)
         ON CONFLICT (key) DO NOTHING`,
        [item.key, JSON.stringify(item.value)]
      );
    }

    return {
      permissionsCount: PERMISSION_DEFINITIONS.length,
      rolesCount: ROLE_DEFINITIONS.length,
      superAdminStatus,
      superAdminId: adminId,
    };
  });
}

if (process.argv[1] === __filename) {
  console.log('Seeding AssetSphere database...');
  seedDatabase()
    .then((summary) => {
      console.log('Seed complete:', summary);
      return pool.end();
    })
    .catch((err) => {
      console.error('Seed failed:', err.message);
      pool.end().finally(() => process.exit(1));
    });
}
