import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  unlinkSync,
  renameSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseMultipart } from './uploads.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');
const DB_PATH = process.env.NEWS_DB_PATH || join(DATA_DIR, 'news.db');
export const NEWS_FILES_DIR = process.env.NEWS_FILES_DIR || join(DATA_DIR, 'news-media');
mkdirSync(DATA_DIR, { recursive: true });
mkdirSync(NEWS_FILES_DIR, { recursive: true });

const IMG_EXT = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};
const VID_EXT = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogg: 'video/ogg',
  mov: 'video/quicktime',
};
const NEWS_MEDIA_ALLOWED = { ...IMG_EXT, ...VID_EXT };
const NEWS_ACCENTS_SET = new Set([
  'bg-emerald-100 text-emerald-700',
  'bg-cyan-100 text-cyan-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-indigo-100 text-indigo-700',
]);
const DEFAULT_ACCENT = 'bg-emerald-100 text-emerald-700';
const MAX_VIDEO = 100 * 1024 * 1024;

const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS news (
    id TEXT PRIMARY KEY,
    title TEXT,
    category TEXT,
    date TEXT,
    excerpt TEXT,
    accent TEXT,
    body TEXT,
    imageName TEXT,
    imageMime TEXT,
    videoName TEXT,
    videoMime TEXT,
    pinned INTEGER DEFAULT 0,
    createdById TEXT,
    createdAt TEXT,
    updatedAt TEXT
  );
`);

function parseNewsUpload(req) {
  return parseMultipart(req, {
    allowExt: NEWS_MEDIA_ALLOWED,
    mimeForExt: (ext) => NEWS_MEDIA_ALLOWED[ext],
    maxFileSize: MAX_VIDEO,
    maxFiles: 2,
    maxFields: 50,
    tmpDir: NEWS_FILES_DIR,
    tmpPrefix: '.n',
    sizeErrorMsg: 'الملف يتجاوز الحد المسموح',
    typeErrorMsg: 'نوع الملف غير مسموح',
  }).then(({ fields, files }) => {
    const media = { image: null, video: null };
    for (const f of files) {
      const kind = IMG_EXT[f.ext] ? 'image' : 'video';
      media[kind] = { tmpPath: f.tmpPath, origName: f.originalName, ext: f.ext, mime: f.mime };
    }
    return { fields, media };
  });
}

function rowToPost(r) {
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    date: r.date,
    excerpt: r.excerpt,
    accent: r.accent,
    body: r.body,
    image: r.imageName ? r.id : null,
    video: r.videoName ? r.id : null,
    pinned: !!r.pinned,
    createdAt: r.createdAt,
  };
}

export function listNews() {
  const rows = db
    .prepare(`SELECT * FROM news ORDER BY pinned DESC, date DESC, createdAt DESC`)
    .all();
  return rows.map(rowToPost);
}

export function getNews(id) {
  const row = db.prepare('SELECT * FROM news WHERE id = ?').get(id);
  return row ? rowToPost(row) : null;
}

export function getMediaInfo(id, type) {
  const row = db.prepare('SELECT * FROM news WHERE id = ?').get(id);
  if (!row) return null;
  const isVideo = type === 'video';
  const name = isVideo ? row.videoName : row.imageName;
  if (!name) return null;
  const filePath = join(NEWS_FILES_DIR, name);
  if (!existsSync(filePath)) return null;
  return { filePath, mime: isVideo ? row.videoMime : row.imageMime, originalName: name };
}

async function persistMedia(media, id) {
  const result = { imageName: null, imageMime: null, videoName: null, videoMime: null };
  if (media.image) {
    const finalName = `${id}-img.${media.image.ext}`;
    try { renameSync(media.image.tmpPath, join(NEWS_FILES_DIR, finalName)); }
    catch { throw new Error('تعذر حفظ الصورة'); }
    result.imageName = finalName;
    result.imageMime = media.image.mime;
  }
  if (media.video) {
    const finalName = `${id}-vid.${media.video.ext}`;
    try { renameSync(media.video.tmpPath, join(NEWS_FILES_DIR, finalName)); }
    catch { throw new Error('تعذر حفظ الفيديو'); }
    result.videoName = finalName;
    result.videoMime = media.video.mime;
  }
  return result;
}

export async function createNews(req, userId) {
  const { fields, media } = await parseNewsUpload(req);
  const title = (fields.title || '').trim();
  if (!title) throw new Error('العنوان مطلوب');
  const body = (fields.body || '').trim();
  if (!body) throw new Error('نص الخبر مطلوب');
  const id = 'n-' + randomBytes(8).toString('hex');
  const stored = await persistMedia(media, id);
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO news (id,title,category,date,excerpt,accent,body,imageName,imageMime,videoName,videoMime,pinned,createdById,createdAt,updatedAt)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    id, title, fields.category || '', fields.date || now.slice(0, 10), fields.excerpt || '',
    NEWS_ACCENTS_SET.has(fields.accent) ? fields.accent : DEFAULT_ACCENT, body,
    stored.imageName, stored.imageMime, stored.videoName, stored.videoMime,
    fields.pinned ? 1 : 0, userId, now, now,
  );
  return rowToPost(db.prepare('SELECT * FROM news WHERE id = ?').get(id));
}

export async function updateNews(req, id) {
  const existing = db.prepare('SELECT * FROM news WHERE id = ?').get(id);
  if (!existing) throw new Error('غير موجود');
  const { fields, media } = await parseNewsUpload(req);
  const stored = await persistMedia(media, id);
  const title = ((fields.title !== undefined ? fields.title : existing.title) ?? '').trim() || existing.title;
  const category = ((fields.category !== undefined ? fields.category : existing.category) ?? '').trim();
  const date = ((fields.date !== undefined ? fields.date : existing.date) ?? '').trim() || existing.date;
  const excerpt = ((fields.excerpt !== undefined ? fields.excerpt : existing.excerpt) ?? '').trim();
  const rawAccent = (fields.accent !== undefined ? fields.accent : existing.accent) ?? '';
  const accent = NEWS_ACCENTS_SET.has(String(rawAccent).trim()) ? String(rawAccent).trim() : DEFAULT_ACCENT;
  const body = ((fields.body !== undefined ? fields.body : existing.body) ?? '').trim() || existing.body;
  const pinned = fields.pinned !== undefined ? (fields.pinned ? 1 : 0) : existing.pinned;
  const imageName = stored.imageName || existing.imageName;
  const imageMime = stored.imageName ? stored.imageMime : existing.imageMime;
  const videoName = stored.videoName || existing.videoName;
  const videoMime = stored.videoName ? stored.videoMime : existing.videoMime;
  if (stored.imageName && existing.imageName && stored.imageName !== existing.imageName) {
    try { unlinkSync(join(NEWS_FILES_DIR, existing.imageName)); } catch {}
  }
  if (stored.videoName && existing.videoName && stored.videoName !== existing.videoName) {
    try { unlinkSync(join(NEWS_FILES_DIR, existing.videoName)); } catch {}
  }
  db.prepare(
    `UPDATE news SET title=?,category=?,date=?,excerpt=?,accent=?,body=?,imageName=?,imageMime=?,videoName=?,videoMime=?,pinned=?,updatedAt=?
     WHERE id=?`,
  ).run(
    title, category, date, excerpt, accent, body, imageName, imageMime, videoName, videoMime, pinned,
    new Date().toISOString(), id,
  );
}

export function removeNews(id) {
  const existing = db.prepare('SELECT * FROM news WHERE id = ?').get(id);
  if (!existing) throw new Error('غير موجود');
  if (existing.imageName) { try { unlinkSync(join(NEWS_FILES_DIR, existing.imageName)); } catch {} }
  if (existing.videoName) { try { unlinkSync(join(NEWS_FILES_DIR, existing.videoName)); } catch {} }
  db.prepare('DELETE FROM news WHERE id = ?').run(id);
  return { ok: true };
}

const SEED_NEWS = [
  {
    id: 'n-seed-1',
    title: 'إطلاق البوابة التفاعلية لمحافظة أبين 2026',
    category: 'إعلانات',
    date: '2026-01-12',
    excerpt: 'دشّنت محافظة أبين بوابتها التفاعلية الجديدة التي تتيح متابعة المشاريع التنموية بشفافية لحظية عبر خرائط وتقارير تفاعلية.',
    accent: 'bg-emerald-100 text-emerald-700',
    pinned: 1,
  },
  {
    id: 'n-seed-2',
    title: 'البدء بتنفيذ مشاريع قطاع المياه والإصحاح البيئي',
    category: 'مشاريع',
    date: '2026-03-04',
    excerpt: 'انطلقت أعمال البنية التحتية لقطاع المياه في ثلاث مديريات، ضمن خطة تستهدف تحسين الوصول للمياه النظيفة لأكثر من 45 ألف مستفيد.',
    accent: 'bg-cyan-100 text-cyan-700',
  },
  {
    id: 'n-seed-3',
    title: 'ورشة عمل حول الأمن الغذائي وسلاسل الإمداد الزراعي',
    category: 'فعاليات',
    date: '2026-05-20',
    excerpt: 'نظّمت اللجنة الفنية ورشة تخصصية ضمّت المزارعين والجمعيات المحلية لمراجعة أولويات قطاع الأمن الغذائي للمرحلة القادمة.',
    accent: 'bg-amber-100 text-amber-700',
  },
  {
    id: 'n-seed-4',
    title: 'توقيع اتفاقيات شراكة مع منظمات دولية',
    category: 'شراكات',
    date: '2026-07-09',
    excerpt: 'وقعت المحافظة مذكرات تفاهم مع شركاء دوليين لدعم قطاع رأس المال البشري والخدمات الاجتماعية الشاملة.',
    accent: 'bg-rose-100 text-rose-700',
  },
  {
    id: 'n-seed-5',
    title: 'تقرير ربعي: نسب الإنجاز تتجاوز المستهدف في قطاع البنية التحتية',
    category: 'تقارير',
    date: '2026-08-01',
    excerpt: 'أظهر أحدث تقرير ربعي تقدماً ملحوظاً في مشاريع الطاقة والاتصالات، مع تجاوز نسب الإنجاز للخطط الزمنية الموضوعة.',
    accent: 'bg-indigo-100 text-indigo-700',
  },
];

export function seedNewsIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM news').get().c;
  if (count > 0) return;
  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO news (id,title,category,date,excerpt,accent,body,imageName,imageMime,videoName,videoMime,pinned,createdById,createdAt,updatedAt)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  );
  for (const n of SEED_NEWS) {
    insert.run(n.id, n.title, n.category, n.date, n.excerpt, n.accent, n.excerpt, null, null, null, null, n.pinned ? 1 : 0, null, now, now);
  }
  console.log(`Seeded ${SEED_NEWS.length} news posts into SQLite.`);
}
