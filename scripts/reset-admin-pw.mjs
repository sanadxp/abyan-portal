import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || join(__dirname, '..', 'server', 'abyan.db');
const USERNAME = process.env.ADMIN_USERNAME || 'admin';
const NEW_PASSWORD = process.env.NEW_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;

if (!NEW_PASSWORD) {
  console.error('[reset] NEW_ADMIN_PASSWORD or ADMIN_PASSWORD env var is required');
  process.exit(1);
}

function hashPassword(password, saltHex) {
  const salt = saltHex || randomBytes(16).toString('hex');
  const hash = scryptSync(String(password), salt, 64).toString('hex');
  return { hash, salt };
}

const db = new DatabaseSync(DB_PATH);
const row = db.prepare('SELECT id, username FROM users WHERE username = ?').get(USERNAME);
if (!row) {
  console.error(`[reset] user "${USERNAME}" not found in ${DB_PATH}`);
  process.exit(2);
}

const { hash, salt } = hashPassword(NEW_PASSWORD);
const now = new Date().toISOString();
const res = db
  .prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?')
  .run(hash, salt, now, row.id);

if (res.changes !== 1) {
  console.error(`[reset] update failed (changes=${res.changes})`);
  process.exit(3);
}

console.log(`[reset] password updated for user "${USERNAME}" (id=${row.id}) in ${DB_PATH}`);
console.log('[reset] do NOT log the password value itself');