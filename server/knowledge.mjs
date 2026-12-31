import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { log } from './logger.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.KNOWLEDGE_DB_PATH || join(__dirname, 'knowledge.db');

let kbDb = null;

export function initKnowledge() {
  if (kbDb) return kbDb;
  const dir = dirname(DB_PATH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  kbDb = new DatabaseSync(DB_PATH);
  kbDb.exec('PRAGMA journal_mode = WAL;');
  kbDb.exec('PRAGMA busy_timeout = 5000;');

  kbDb.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      content TEXT NOT NULL,
      source_path TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER REFERENCES documents(id) ON DELETE CASCADE,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      keywords TEXT
    );
  `);

  try {
    kbDb.exec(`CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(content, keywords, content=chunks, content_rowid=id)`);
  } catch {
    // FTS5 may already exist
  }

  log.info('knowledge: initialized', { path: DB_PATH });
  return kbDb;
}

export function getKnowledgeDb() {
  if (!kbDb) initKnowledge();
  return kbDb;
}

export function insertDocument(filename, title, category, content, sourcePath) {
  const db = getKnowledgeDb();
  const stmt = db.prepare('INSERT INTO documents (filename, title, category, content, source_path) VALUES (?, ?, ?, ?, ?)');
  const result = stmt.run(filename, title, category, content, sourcePath ?? null);
  return Number(result.lastInsertRowid);
}

export function insertChunk(documentId, chunkIndex, content, keywords) {
  const db = getKnowledgeDb();
  const stmt = db.prepare('INSERT INTO chunks (document_id, chunk_index, content, keywords) VALUES (?, ?, ?, ?)');
  stmt.run(documentId, chunkIndex, content, keywords || '');
}

export function buildFtsIndex() {
  const db = getKnowledgeDb();
  try {
    db.exec(`INSERT INTO chunks_fts(chunks_fts) VALUES('rebuild')`);
  } catch {
    // First time — populate
    try {
      db.exec(`INSERT INTO chunks_fts(rowid, content, keywords) SELECT id, content, keywords FROM chunks`);
    } catch {
      // Empty
    }
  }
}

export function searchKnowledge(query, limit = 5) {
  const db = getKnowledgeDb();
  try {
    const cleanQuery = query
      .replace(/[^\w\s\u0600-\u06FF]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1)
      .join(' OR ');

    if (!cleanQuery) return [];

    const results = db.prepare(`
      SELECT
        c.content,
        c.keywords,
        d.title,
        d.category,
        d.filename,
        rank
      FROM chunks_fts f
      JOIN chunks c ON c.id = f.rowid
      JOIN documents d ON d.id = c.document_id
      WHERE chunks_fts MATCH ?
      ORDER BY rank
      LIMIT ?
    `).all(cleanQuery, limit);

    return results;
  } catch (e) {
    log.error('knowledge: search failed', { error: e.message });
    return [];
  }
}

export function getKnowledgeStats() {
  const db = getKnowledgeDb();
  const docs = db.prepare('SELECT COUNT(*) as c FROM documents').get()?.c || 0;
  const chunks = db.prepare('SELECT COUNT(*) as c FROM chunks').get()?.c || 0;
  const categories = db.prepare('SELECT category, COUNT(*) as c FROM documents GROUP BY category').all();
  return { documents: docs, chunks, categories };
}

export function buildKnowledgeContext(query) {
  const results = searchKnowledge(query, 5);
  if (!results.length) return '';

  const sections = results.map((r) => `[${r.title}] (${r.category}):\n${r.content.slice(0, 800)}`);
  return `\n=== مرجع من قاعدة البيانات المعرفية ===\n${sections.join('\n\n')}\n=== نهاية المرجع ===`;
}
