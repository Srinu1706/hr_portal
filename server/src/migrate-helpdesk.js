import mysql from 'mysql2/promise';
import defaultPool from './db.js';
import { DEFAULT_HELPDESK_CATEGORIES, HELPDESK_SCHEMA } from './helpdesk-schema.js';
import { DEFAULT_ROLE_PERMISSIONS, PERMISSION_KEYS, ROLE_KEYS } from './permissions.js';

/**
 * Safe, idempotent Phase 8 migration.
 *
 *   npm run migrate:helpdesk
 *
 * If the application database account cannot create tables, provide a
 * temporary administrator account without changing the app credentials:
 *
 *   DB_ADMIN_USER=... DB_ADMIN_PASSWORD=... npm run migrate:helpdesk
 *
 * Creates only new helpdesk tables, seeds the default categories and adds the
 * helpdesk permission grants. Existing employees, departments, users,
 * notifications, categories and all other HR data are left untouched.
 */
const pool = process.env.DB_ADMIN_USER
  ? mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      user: process.env.DB_ADMIN_USER,
      password: process.env.DB_ADMIN_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 2,
      ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2' } : undefined,
      dateStrings: true,
    })
  : defaultPool;

async function migrate() {
  console.log('--- Aurora HR: Migrating Phase 8 Employee Helpdesk Schema ---');
  if (process.env.DB_ADMIN_USER) console.log(`• Using administrative account: ${process.env.DB_ADMIN_USER}`);

  for (const statement of HELPDESK_SCHEMA) {
    await pool.query(statement);
    const match = statement.match(/CREATE TABLE IF NOT EXISTS ([a-z_]+)/i);
    if (match) console.log(`✓ Table ensured: ${match[1]}`);
  }

  for (const category of DEFAULT_HELPDESK_CATEGORIES) {
    await pool.query(
      'INSERT IGNORE INTO helpdesk_categories (name, description, active, is_sensitive, sort_order) VALUES (?,?,?,?,?)',
      [category.name, category.description, 1, category.sensitive ? 1 : 0, category.sort]
    );
  }
  console.log(`✓ Default categories ensured (${DEFAULT_HELPDESK_CATEGORIES.length})`);

  const helpdeskPermissions = PERMISSION_KEYS.filter((p) => p.startsWith('helpdesk.'));
  for (const role of ROLE_KEYS) {
    const defaults =
      role === 'super_admin'
        ? helpdeskPermissions
        : (DEFAULT_ROLE_PERMISSIONS[role] || []).filter((p) => p.startsWith('helpdesk.'));
    const [[existing]] = await pool.query(
      "SELECT COUNT(*) AS count FROM hrm_role_permissions WHERE role = ? AND permission LIKE 'helpdesk.%'",
      [role]
    );
    if (Number(existing.count) === 0) {
      for (const permission of defaults) {
        await pool.query(
          'INSERT IGNORE INTO hrm_role_permissions (role, permission) VALUES (?,?)',
          [role, permission]
        );
      }
      console.log(`✓ Seeded ${defaults.length} helpdesk permission(s) for ${role}`);
    } else {
      console.log(`• ${role} already has helpdesk permissions — left unchanged`);
    }
  }

  for (const permission of PERMISSION_KEYS) {
    await pool.query(
      'INSERT IGNORE INTO hrm_role_permissions (role, permission) VALUES (?,?)',
      ['super_admin', permission]
    );
  }

  console.log('--- Phase 8 Employee Helpdesk Migration Complete ---');
  await pool.end();
}

migrate().catch(async (err) => {
  console.error('Migration failed:', err.message);
  if (err.code === 'ER_TABLEACCESS_DENIED_ERROR' || err.code === 'ER_DBACCESS_DENIED_ERROR') {
    console.error('\nThe current database account cannot create tables.');
    console.error('Either run server/sql/phase8-helpdesk.sql in your database console,');
    console.error('or provide a temporary administrator account:');
    console.error('  DB_ADMIN_USER=... DB_ADMIN_PASSWORD=... npm run migrate:helpdesk\n');
  }
  try {
    await pool.end();
  } catch {
    /* noop */
  }
  process.exit(1);
});
