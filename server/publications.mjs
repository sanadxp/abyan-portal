import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  createReadStream,
  unlinkSync,
  renameSync,
  statSync,
} from 'node:fs';
import { dirname, join, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMultipart } from './uploads.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');
const DB_PATH = process.env.PUBLICATIONS_DB_PATH || join(DATA_DIR, 'publications.db');
const FILES_DIR = process.env.PUBLICATIONS_FILES_DIR || join(DATA_DIR, 'files');
mkdirSync(DATA_DIR, { recursive: true });
mkdirSync(FILES_DIR, { recursive: true });

export const ALLOWED_EXT = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain; charset=utf-8',
  csv: 'text/csv; charset=utf-8',
  zip: 'application/zip',
  rar: 'application/x-rar-compressed',
};
const MAX_UPLOAD = 60 * 1024 * 1024;

const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS publications (
    id TEXT PRIMARY KEY,
    title TEXT,
    category TEXT,
    description TEXT,
    fileName TEXT,
    originalName TEXT,
    mimeType TEXT,
    sizeBytes INTEGER,
    uploadedById TEXT,
    uploadedAt TEXT
  );
`);

const PUB_COLUMNS = 'id, title, category, description, originalName, mimeType, sizeBytes, uploadedAt';

function parseUpload(req) {
  return parseMultipart(req, {
    allowExt: ALLOWED_EXT,
    mimeForExt: (ext) => ALLOWED_EXT[ext],
    maxFileSize: MAX_UPLOAD,
    maxFiles: 1,
    maxFields: 50,
    tmpDir: FILES_DIR,
    tmpPrefix: '.pub',
    sizeErrorMsg: 'الملف يتجاوز الحد المسموح (25MB)',
    typeErrorMsg: 'نوع الملف غير مسموح',
  }).then(({ fields, files }) => {
    if (!files.length) return { fields, fileInfo: null };
    const f = files[0];
    return { fields, fileInfo: { tmpPath: f.tmpPath, origName: f.originalName, ext: f.ext, mime: f.mime } };
  });
}

export function listPublications({ q, category } = {}) {
  let rows = db
    .prepare(`SELECT ${PUB_COLUMNS} FROM publications ORDER BY uploadedAt DESC`)
    .all();
  const query = (q || '').trim().toLowerCase();
  const cat = (category || '').trim();
  if (query) rows = rows.filter((r) => `${r.title} ${r.category} ${r.description}`.toLowerCase().includes(query));
  if (cat) rows = rows.filter((r) => r.category === cat);
  return { publications: rows };
}

export function getServeInfo(id) {
  const row = db.prepare('SELECT fileName, originalName FROM publications WHERE id = ?').get(id);
  if (!row) return null;
  const filePath = join(FILES_DIR, row.fileName);
  if (!existsSync(filePath)) return null;
  return { filePath, originalName: row.originalName };
}

export async function createPublication(req, uploadedById) {
  const { fields, fileInfo } = await parseUpload(req);
  if (!fileInfo) throw new Error('الملف مطلوب');
  const title = (fields.title || '').trim();
  if (!title) throw new Error('العنوان مطلوب');
  const category = (fields.category || '').trim();
  const description = (fields.description || '').trim();
  const id = 'pub-' + randomBytes(8).toString('hex');
  const finalName = id + '.' + fileInfo.ext;
  const finalPath = join(FILES_DIR, finalName);
  try {
    renameSync(fileInfo.tmpPath, finalPath);
  } catch {
    throw new Error('تعذر حفظ الملف');
  }
  const uploadedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO publications (id,title,category,description,fileName,originalName,mimeType,sizeBytes,uploadedById,uploadedAt)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
  ).run(id, title, category, description, finalName, fileInfo.origName, fileInfo.mime, statSync(finalPath).size, uploadedById, uploadedAt);
  return {
    id,
    title,
    category,
    description,
    mimeType: fileInfo.mime,
    sizeBytes: statSync(finalPath).size,
    uploadedAt,
  };
}

export async function updatePublication(req, id) {
  const existing = db.prepare('SELECT * FROM publications WHERE id = ?').get(id);
  if (!existing) throw new Error('غير موجود');
  const { fields, fileInfo } = await parseUpload(req);
  let { fileName, originalName, mimeType, sizeBytes } = existing;
  if (fileInfo) {
    const finalName = id + '.' + fileInfo.ext;
    const finalPath = join(FILES_DIR, finalName);
    try {
      renameSync(fileInfo.tmpPath, finalPath);
    } catch {
      throw new Error('تعذر حفظ الملف');
    }
    if (existing.fileName && existing.fileName !== finalName) {
      try { unlinkSync(join(FILES_DIR, existing.fileName)); } catch {}
    }
    fileName = finalName;
    originalName = fileInfo.origName;
    mimeType = fileInfo.mime;
    sizeBytes = statSync(finalPath).size;
  }
  const title = ((fields.title !== undefined ? fields.title : existing.title) ?? '').trim() || existing.title;
  const category = ((fields.category !== undefined ? fields.category : existing.category) ?? '').trim();
  const description = ((fields.description !== undefined ? fields.description : existing.description) ?? '').trim();
  db.prepare(
    `UPDATE publications SET title=?, category=?, description=?, fileName=?, originalName=?, mimeType=?, sizeBytes=? WHERE id=?`,
  ).run(title, category, description, fileName, originalName, mimeType, sizeBytes, id);
}

export function removePublication(id) {
  const existing = db.prepare('SELECT * FROM publications WHERE id = ?').get(id);
  if (!existing) throw new Error('غير موجود');
  if (existing.fileName) {
    try { unlinkSync(join(FILES_DIR, existing.fileName)); } catch {}
  }
  db.prepare('DELETE FROM publications WHERE id = ?').run(id);
  return { ok: true };
}

export { DB_PATH, FILES_DIR };
