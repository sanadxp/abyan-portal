import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DB_PATH as PUBLICATIONS_DB_PATH } from './publications.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, 'abyan.db');
const BACKUP_DIR = join(__dirname, 'backups');
const DATA_BACKUP_DIR = join(__dirname, '..', 'data', 'backups');
const KEEP = 20;

function pruneBackups(backupDir, keep = KEEP) {
  const files = readdirSync(backupDir)
    .filter((f) => f.endsWith('.db'))
    .map((f) => ({ f, m: statSync(join(backupDir, f)).mtimeMs }))
    .sort((a, b) => b.m - a.m);
  while (files.length > keep) {
    const old = files.pop();
    if (old) unlinkSync(join(backupDir, old.f));
  }
}

// VACUUM INTO requires a string-literal destination (bind params are not allowed).
// We validate the destination is inside the allowed backup dir, then build the
// statement with the path escaped for single quotes.
function vacuumInto(db, dest, baseDir) {
  const resolved = resolve(dest);
  if (!resolved.startsWith(resolve(baseDir))) {
    throw new Error(`Refusing to VACUUM INTO a path outside the backup directory: ${dest}`);
  }
  const safe = dest.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${safe}'`);
}

function runBackup(db, keep = KEEP) {
  mkdirSync(BACKUP_DIR, { recursive: true });
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = join(BACKUP_DIR, `abyan-${ts}.db`);
  try {
    unlinkSync(dest);
  } catch {}
  vacuumInto(db, dest, BACKUP_DIR);
  pruneBackups(BACKUP_DIR, keep);
  return dest;
}

function vacuumBackup(dbPath, backupDir, prefix) {
  mkdirSync(backupDir, { recursive: true });
  const db = new DatabaseSync(dbPath);
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = join(backupDir, `${prefix}-${ts}.db`);
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    try {
      unlinkSync(dest);
    } catch {}
    vacuumInto(db, dest, backupDir);
  } finally {
    db.close();
  }
  pruneBackups(backupDir);
  return dest;
}

function runAllBackups(projectsDb) {
  return {
    projects: runBackup(projectsDb),
    publications: vacuumBackup(PUBLICATIONS_DB_PATH, DATA_BACKUP_DIR, 'publications'),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = new DatabaseSync(DB_PATH);
  const r = runAllBackups(db);
  console.log('Backups written:', r);
  db.close();
}

export { runAllBackups, runBackup, BACKUP_DIR };
