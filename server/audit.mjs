import { DatabaseSync } from 'node:sqlite';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB = process.env.AUDIT_DB_PATH || join(__dirname, 'audit.db');

let db = null;

export function initAudit() {
  db = new DatabaseSync(DB);
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts TEXT,
      actor TEXT,
      role TEXT,
      action TEXT,
      entity TEXT,
      entity_id TEXT,
      ip TEXT,
      detail TEXT
    );
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit(ts);
    CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit(actor);
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit(entity);
  `);
}

export function logAudit({ actor, role, action, entity, entityId, ip, detail }) {
  if (!db) return;
  try {
    db.prepare(
      'INSERT INTO audit (ts, actor, role, action, entity, entity_id, ip, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(
      new Date().toISOString(),
      actor || 'anonymous',
      role || '',
      action || '',
      entity || '',
      entityId || '',
      ip || '',
      detail != null ? JSON.stringify(detail) : '',
    );
  } catch (e) {
    console.error('[audit] فشل التسجيل:', e.message);
  }
}

export function listAudit(limit = 500) {
  if (!db) return [];
  return db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT ?').all(limit);
}
