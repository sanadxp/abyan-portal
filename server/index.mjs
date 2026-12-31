import { DatabaseSync } from 'node:sqlite';
import http from 'node:http';
import zlib from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync, createReadStream, mkdirSync, unlinkSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename, extname, resolve, sep } from 'node:path';
import { runAllBackups, BACKUP_DIR } from './backup.mjs';
import {
  initAuth,
  authenticate,
  createSession,
  destroySession,
  getSessionUser,
  parseCookies,
  hashPassword,
  verifyPassword,
  generateCsrf,
  verifyCsrf,
  sessionCookie,
  csrfCookie,
  clearCookie,
} from './auth.mjs';
import {
  initRBAC,
  listRoles,
  getRole,
  createRole,
  updateRole,
  deleteRole,
  scopeOf,
  scopeWhere,
  inScope,
  assertCanGrant,
  PUBLIC_PERMS,
} from './rbac.mjs';
import {
  listPublications,
  getServeInfo,
  createPublication,
  updatePublication,
  removePublication,
  ALLOWED_EXT,
} from './publications.mjs';
import {
  listNews,
  getNews,
  getMediaInfo,
  createNews,
  updateNews,
  removeNews,
  seedNewsIfEmpty,
} from './news.mjs';
import { initAudit, logAudit, listAudit } from './audit.mjs';
import { log } from './logger.mjs';
import ExcelJS from 'exceljs';
import { mapSectorToPillar } from './taxonomy.mjs';
import { parseMultipart } from './uploads.mjs';
import { handleAdvisorMessage } from './advisor.mjs';
import {
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
  PROJECT_PILLARS,
  PROJECT_DISTRICTS,
  STAGES,
  STAGE_BY_KEY,
  TRANSITION_RULES,
  CLOSURE_TYPES,
  STATUS_TO_STAGE,
  LEGACY_STATUS_MAP,
  stageOf,
  initLifecycleTables,
  migrateProjects,
  logAction,
  listActions,
  listAllActions,
  computeDataQuality,
  buildMatchingMatrix,
  buildMonthlyReport,
  listMonthlyReports,
  getMonthlyReport,
  nextRefCode,
  makeRef,
  defaultDueDate,
  listCitizenRequests,
  listPublishedResponses,
  trackCitizenRequest,
} from './lifecycle.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
try {
  if (existsSync(join(__dirname, '.env'))) process.loadEnvFile(join(__dirname, '.env'));
} catch (e) {
  console.warn('[env] تعذر تحميل .env:', e.message);
}
const DB_PATH = process.env.DB_PATH || join(__dirname, 'abyan.db');
const SEED_PATH = process.env.SEED_PATH || join(__dirname, '..', 'src', 'data', 'projects.json');
const DIST_DIR = join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 3000;
const LOGIN_MAX = Number(process.env.LOGIN_MAX) || 5;
const SUBMIT_MAX = Number(process.env.SUBMIT_MAX) || 20;
const LOGIN_WINDOW_MS = (Number(process.env.LOGIN_WINDOW_MIN) || 2) * 60 * 1000;
const SUBMIT_WINDOW_MS = (Number(process.env.SUBMIT_WINDOW_MIN) || 60) * 60 * 1000;
const SKIP_SEED = process.env.SKIP_SEED === '1';
const NO_LISTEN = process.env.NO_LISTEN === '1';
const DISABLE_BACKUP_SCHEDULER = process.env.DISABLE_BACKUP_SCHEDULER === '1';

const COLUMNS = [
  'id', 'ref_code', 'source', 'name', 'sector', 'pillar', 'district', 'districtRaw',
  'location', 'status', 'stage', 'priority', 'progress', 'cost', 'beneficiaries',
  'components', 'studyStatus', 'agency', 'executor', 'notes', 'custom', 'updatedAt',
  'last_action_at', 'planned_start', 'planned_end', 'approval_note', 'approval_by',
  'approval_at', 'closure_type', 'closure_note', 'actual_beneficiaries', 'legacy_status',
];
function validateProjectFields(body) {
  const errors = [];
  const statusOk = (s) => PROJECT_STATUSES.includes(s) || Object.prototype.hasOwnProperty.call(LEGACY_STATUS_MAP, s);
  if (body.status != null && body.status !== '' && !statusOk(body.status)) errors.push('الحالة غير صالحة');
  if (body.priority != null && body.priority !== '' && !PROJECT_PRIORITIES.includes(body.priority)) errors.push('الأولوية غير صالحة');
  if (body.pillar != null && body.pillar !== '' && !PROJECT_PILLARS.includes(body.pillar)) errors.push('الركيزة غير صالحة');
  if (body.district != null && body.district !== '' && !PROJECT_DISTRICTS.includes(body.district)) errors.push('المديرية غير صالحة');
  return errors;
}

function nextProjectCode(db, pillar) {
  const like = pillar + '-%';
  const rows = db.prepare('SELECT id FROM projects WHERE id LIKE ?').all(like);
  let max = 0;
  const re = /^[A-Z]+-(\d+)$/;
  for (const r of rows) {
    const m = re.exec(r.id);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `${pillar}-${String(max + 1).padStart(3, '0')}`;
}

function parseXlsxUpload(req) {
  return parseMultipart(req, {
    allowExt: { xlsx: 'xlsx' },
    mimeForExt: () => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    maxFileSize: 25 * 1024 * 1024,
    maxFiles: 1,
    maxFields: 10,
    tmpDir: tmpdir(),
    tmpPrefix: 'xlsx',
    sizeErrorMsg: 'الملف يتجاوز الحد المسموح (25MB)',
    typeErrorMsg: 'يجب أن يكون الملف بصيغة .xlsx',
  }).then(({ files }) => {
    if (!files.length) throw new Error('الملف مطلوب');
    const f = files[0];
    return readFileSync(f.tmpPath);
  });
}

const DOC_DIR = join(__dirname, '..', 'data', 'documents');
const DOC_ALLOW = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'txt', 'csv', 'zip', 'rar']);
const DOC_MIME = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  txt: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8',
  zip: 'application/zip', rar: 'application/x-rar-compressed',
};
function parseDocUpload(req) {
  return parseMultipart(req, {
    allowExt: DOC_ALLOW,
    mimeForExt: (ext) => DOC_MIME[ext],
    maxFileSize: 60 * 1024 * 1024,
    maxFiles: 1,
    maxFields: 10,
    tmpDir: DOC_DIR,
    tmpPrefix: '.doc',
    sizeErrorMsg: 'الملف يتجاوز الحد المسموح (60MB)',
    typeErrorMsg: 'نوع الملف غير مسموح',
  }).then(({ fields, files }) => {
    if (!files.length) throw new Error('الملف مطلوب');
    const f = files[0];
    const fileName = randomBytes(8).toString('hex') + '.' + f.ext;
    mkdirSync(DOC_DIR, { recursive: true });
    const filePath = join(DOC_DIR, fileName);
    renameSync(f.tmpPath, filePath);
    return { projectId: fields.projectId, title: fields.title, category: fields.category, fileName, originalName: f.originalName, filePath };
  });
}

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
function validatePassword(pw) {
  if (typeof pw !== 'string' || pw.length < MIN_PASSWORD_LENGTH) return `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} حرفاً`;
  if (pw.length > MAX_PASSWORD_LENGTH) return 'كلمة المرور طويلة جداً';
  return null;
}

function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function normalizeScopeInput(input) {
  const s = typeof input === 'string' ? safeJsonParse(input, {}) : input || {};
  return {
    districts: Array.isArray(s.districts) ? s.districts : [],
    sectors: Array.isArray(s.sectors) ? s.sectors : [],
  };
}

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;
`);
db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    source TEXT,
    name TEXT,
    sector TEXT,
    pillar TEXT,
    district TEXT,
    districtRaw TEXT,
    location TEXT,
    status TEXT,
    priority TEXT,
    progress INTEGER,
    cost REAL,
    beneficiaries INTEGER,
    components TEXT,
    studyStatus TEXT,
    agency TEXT,
    notes TEXT,
    custom INTEGER,
    updatedAt TEXT
  );
  `);

initAuth(db);
initRBAC(db);
initAudit();
initLifecycleTables(db);
migrateProjects(db);

// Initialize knowledge base
try {
  const { initKnowledge } = await import('./knowledge.mjs');
  initKnowledge();
  log.info('server: knowledge base initialized');
} catch (e) {
  log.warn('server: knowledge base init failed', { error: e.message });
}

db.exec(`
  CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY, ref_code TEXT UNIQUE, citizen_name TEXT, contact TEXT,
    district TEXT, sector TEXT, category TEXT, description TEXT, response TEXT,
    status TEXT, assigned_to TEXT, due_date TEXT, published INTEGER DEFAULT 0,
    response_published_at TEXT, created_at TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY, ref_code TEXT UNIQUE, citizen_name TEXT, contact TEXT,
    district TEXT, sector TEXT, title TEXT, description TEXT, response TEXT,
    status TEXT, assigned_to TEXT, due_date TEXT, published INTEGER DEFAULT 0,
    response_published_at TEXT, created_at TEXT, updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS project_documents (
    id TEXT PRIMARY KEY, project_id TEXT, title TEXT, category TEXT,
    file_name TEXT, original_name TEXT, file_path TEXT, uploaded_by TEXT, created_at TEXT
  );
`);
// إضافة أعمدة المهلة والنشر للجداول القائمة (ترحيل بسيط).
for (const t of ['complaints', 'proposals']) {
  const cols = new Set(db.prepare(`PRAGMA table_info(${t})`).all().map((r) => r.name));
  for (const [c, type] of [['due_date', 'TEXT'], ['published', 'INTEGER DEFAULT 0'], ['response_published_at', 'TEXT']]) {
    if (!cols.has(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${type}`);
  }
}

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_projects_district ON projects(district);
  CREATE INDEX IF NOT EXISTS idx_projects_pillar ON projects(pillar);
  CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
  CREATE INDEX IF NOT EXISTS idx_projects_sector ON projects(sector);
  CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
  CREATE INDEX IF NOT EXISTS idx_proposals_status ON proposals(status);
`);

function actorInfo(req) {
  const u = req.user;
  return {
    actor: u ? u.username : 'anonymous',
    role: u ? u.role : '',
    ip: req.socket?.remoteAddress || '',
  };
}

function auditEvent(req, action, entity, entityId, detail) {
  logAudit({ ...actorInfo(req), action, entity, entityId, detail });
}

function seedIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM projects').get().c;
  if (count > 0) return;
  const raw = JSON.parse(readFileSync(SEED_PATH, 'utf8'));
  const insert = db.prepare(
    `INSERT INTO projects (${COLUMNS.join(',')}) VALUES (${COLUMNS.map(() => '?').join(',')})`,
  );
  for (const r of raw) {
    insert.run(...COLUMNS.map((c) => {
      if (c === 'custom') return r.custom ? 1 : 0;
      if (c === 'updatedAt') return r.updatedAt ?? null;
      if (c === 'status') return LEGACY_STATUS_MAP[r.status] || (PROJECT_STATUSES.includes(r.status) ? r.status : 'مسودة');
      if (c === 'legacy_status') return Object.prototype.hasOwnProperty.call(LEGACY_STATUS_MAP, r.status) ? r.status : null;
      if (c === 'stage') return stageOf(LEGACY_STATUS_MAP[r.status] || r.status);
      return r[c] ?? null;
    }));
  }
  console.log(`Seeded ${raw.length} projects into SQLite.`);
}

function rowToProject(row) {
  const p = {};
  for (const c of COLUMNS) p[c] = row[c];
  p.custom = !!row.custom;
  p.progress = Number(row.progress) || 0;
  p.cost = Number(row.cost) || 0;
  p.beneficiaries = Number(row.beneficiaries) || 0;
  return p;
}

function getAll(scope) {
  const { clause, params } = scopeWhere(scope, 'p');
  const rows = db.prepare(`SELECT * FROM projects p WHERE 1=1 ${clause} ORDER BY id`).all(...params);
  return rows.map(rowToProject);
}

function send(res, status, body, extra = {}) {
  if (res.writableEnded || res.headersSent) return;
  const data = JSON.stringify(body);
  const acceptEncoding = res.req?.headers?.['accept-encoding'] || '';
  if (acceptEncoding.includes('gzip') && data.length > 1024) {
    const compressed = zlib.gzipSync(Buffer.from(data, 'utf-8'));
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Encoding': 'gzip',
      'Vary': 'Accept-Encoding',
      ...extra,
    });
    res.end(compressed);
  } else {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      ...extra,
    });
    res.end(data);
  }
}

function guard(res, user, roles) {
  if (!user) {
    send(res, 401, { error: 'غير مصرّح' });
    return true;
  }
  if (!roles.includes(user.role) && user.role !== 'super_admin') {
    send(res, 403, { error: 'ممنوع' });
    return true;
  }
  return false;
}

// صلاحيات التشغيل الخاصة بالإدارة (حذف/استيراد/استعادة/نسخ احتياطي)
// تُقيّد على المسؤول الأعلى ومدير النظام دون قيد في كتالوج الصلاحيات العامة.
const ADMIN_ROLE_KEYS = ['super_admin', 'admin'];
function requireAdminRole(res, user) {
  if (!user || !ADMIN_ROLE_KEYS.includes(user.role)) {
    send(res, 403, { error: 'ممنوع: يتطلب دور مدير النظام' });
    return true;
  }
  return false;
}

// RBAC check. Anonymous users may only pass for PUBLIC_PERMS.
function requirePerm(res, user, perm) {
  if (!user) {
    if (PUBLIC_PERMS.includes(perm)) return true;
    send(res, 401, { error: 'غير مصرّح' });
    return false;
  }
  const perms = user.permissions || [];
  if (perms.includes('*') || perms.includes(perm)) return true;
  send(res, 403, { error: 'ممنوع' });
  return false;
}

const loginAttempts = new Map();
function loginBucketKey(ip, username) {
  return `${ip}|${username || ''}`;
}
function loginAllowed(ip, username) {
  const now = Date.now();
  const key = loginBucketKey(ip, username);
  const rec = loginAttempts.get(key);
  if (!rec || now - rec.first > LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { count: 0, first: now });
    return true;
  }
  return rec.count < LOGIN_MAX;
}
function loginFailed(ip, username) {
  const key = loginBucketKey(ip, username);
  const rec = loginAttempts.get(key) || { count: 0, first: Date.now() };
  rec.count++;
  loginAttempts.set(key, rec);
}
setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of loginAttempts) {
    if (now - rec.first > LOGIN_WINDOW_MS) loginAttempts.delete(key);
  }
}, LOGIN_WINDOW_MS).unref?.();

const submitAttempts = new Map();
function submitAllowed(ip) {
  const now = Date.now();
  const rec = submitAttempts.get(ip);
  if (!rec || now - rec.first > SUBMIT_WINDOW_MS) {
    submitAttempts.set(ip, { count: 1, first: now });
    return true;
  }
  rec.count++;
  return rec.count <= SUBMIT_MAX;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, rec] of submitAttempts) {
    if (now - rec.first > SUBMIT_WINDOW_MS) submitAttempts.delete(k);
  }
}, SUBMIT_WINDOW_MS).unref?.();

function readBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let data = '';
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) {
        reject(new Error('الطلب كبير جداً'));
        req.destroy();
        return;
      }
      data += c;
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendFile(res, filePath, originalName, inline) {
  const ext = (extname(filePath) || '').toLowerCase().replace(/^\./, '');
  const mime = ALLOWED_EXT[ext] || 'application/octet-stream';
  const name = (originalName || basename(filePath)).replace(/[\r\n"]/g, '').replace(/[\\/]/g, '_');
  const SAFE_INLINE = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime']);
  const useInline = inline && SAFE_INLINE.has(mime);
  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Disposition': `${useInline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name)}`,
    'Content-Length': statSync(filePath).size,
    'Cache-Control': 'public, max-age=3600',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
  createReadStream(filePath).pipe(res);
}

const WEB_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function serveSpa(res, pathname) {
  const decoded = decodeURIComponent(pathname);
  const rel = decoded.replace(/^\/+/, '');
  const filePath = resolve(DIST_DIR, '.' + sep + rel);
  if (filePath !== DIST_DIR && !filePath.startsWith(DIST_DIR + sep)) return send(res, 403, { error: 'forbidden' });
  if (existsSync(filePath) && statSync(filePath).isFile()) {
    const ext = (extname(filePath) || '').toLowerCase();
    res.writeHead(200, {
      'Content-Type': WEB_MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=3600',
    });
    return createReadStream(filePath).pipe(res);
  }
  if (extname(decoded) === '') {
    const indexPath = join(DIST_DIR, 'index.html');
    if (!existsSync(indexPath)) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return createReadStream(indexPath).pipe(res);
  }
  return send(res, 404, { error: 'not found' });
}

const server = http.createServer(async (req, res) => {
  const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-csrf-token');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  const csp = [
    "default-src 'self'",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${ALLOWED_ORIGINS.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  res.setHeader('Content-Security-Policy', csp);
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', "geolocation=(), microphone=(), camera=()");

  if (req.method === 'OPTIONS') return send(res, 204, {});

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;
  req.user = getSessionUser(db, req);

  if (['POST', 'PUT', 'DELETE'].includes(req.method) && !path.startsWith('/api/auth/login') && path !== '/api/complaints' && path !== '/api/proposals') {
    if (!verifyCsrf(req)) return send(res, 403, { error: 'رمز الحماية (CSRF) غير صالح' });
  }

  try {
    if (req.method === 'GET' && path === '/health') {
      try {
        db.prepare('SELECT 1').get();
        return send(res, 200, { status: 'ok', timestamp: new Date().toISOString() });
      } catch {
        return send(res, 503, { status: 'error', timestamp: new Date().toISOString() });
      }
    }

    if (req.method === 'GET' && path === '/api/projects') {
      const scope = scopeOf(req.user);
      return send(res, 200, getAll(scope), {
        'Cache-Control': 'private, max-age=30, stale-while-revalidate=60',
      });
    }

    if (req.method === 'POST' && path === '/api/projects') {
      if (!requirePerm(res, req.user, 'projects:create')) return;
      const body = await readBody(req);
      if (!body.name || !body.name.trim()) return send(res, 400, { error: 'الاسم مطلوب' });
      const fieldErrors = validateProjectFields(body);
      if (fieldErrors.length) return send(res, 400, { error: fieldErrors.join('، ') });
      const pillar = body.pillar || mapSectorToPillar(body.sector || '');
      const id = nextProjectCode(db, pillar);
      const rawStatus = body.status || 'مسودة';
      const status = LEGACY_STATUS_MAP[rawStatus] || rawStatus;
      const now = new Date().toISOString();
      const row = {
        id,
        ref_code: body.ref_code || nextRefCode(db, body.district || ''),
        source: 'custom',
        name: body.name.trim(),
        sector: body.sector || '',
        pillar,
        district: body.district || '',
        districtRaw: body.district || '',
        location: body.location || '',
        status,
        stage: stageOf(status),
        priority: body.priority || 'متوسط',
        progress: Math.max(0, Math.min(100, Number(body.progress) || 0)),
        cost: Number(body.cost) || 0,
        beneficiaries: Number(body.beneficiaries) || 0,
        components: body.components || '',
        studyStatus: body.studyStatus || '',
        agency: body.agency || '',
        executor: body.executor || '',
        notes: body.notes || '',
        custom: 1,
        updatedAt: now,
        last_action_at: now,
        planned_start: body.planned_start || '',
        planned_end: body.planned_end || '',
        approval_note: '',
        approval_by: '',
        approval_at: '',
        closure_type: '',
        closure_note: '',
        actual_beneficiaries: Number(body.actual_beneficiaries) || 0,
      };
      db.prepare(`INSERT INTO projects (${COLUMNS.join(',')}) VALUES (${COLUMNS.map(() => '?').join(',')})`).run(
        ...COLUMNS.map((c) => (c === 'custom' ? 1 : row[c] ?? null)),
      );
      logAction(db, {
        project_id: id,
        actor: req.user?.username || 'anonymous',
        actor_role: req.user?.role || '',
        action: 'create',
        to_status: row.status,
        to_stage: row.stage,
        note: 'تسجيل احتياج جديد',
      });
      auditEvent(req, 'create', 'project', id, { name: row.name });
      return send(res, 201, rowToProject(row));
    }

    if (req.method === 'POST' && path === '/api/projects/import') {
      if (requireAdminRole(res, req.user)) return;
      const impScope = scopeOf(req.user);
      try {
        const buf = await parseXlsxUpload(req);
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(buf);
        const ws = wb.worksheets[0];
        if (!ws) return send(res, 400, { error: 'الملف لا يحتوي على أوراق عمل' });
        const headerRow = ws.getRow(1);
        const colOf = {};
        headerRow.eachCell((cell, col) => {
          const v = cell.value;
          const txt = v == null ? '' : (typeof v === 'object' && 'text' in v ? String(v.text) : String(v));
          const t = txt.trim();
          if (t) colOf[t] = col;
        });
        const REQUIRED = ['الاسم', 'القطاع', 'المديرية', 'الموقع', 'الحالة', 'الأولوية', 'الإنجاز', 'التكلفة', 'المستفيدون', 'الدراسة'];
        const missing = REQUIRED.filter((h) => colOf[h] === undefined);
        if (missing.length) return send(res, 400, { error: 'أعمدة مفقودة في ملف الإكسل: ' + missing.join('، ') });

        const cellStr = (row, col) => {
          const v = row.getCell(col).value;
          if (v == null) return '';
          if (typeof v === 'object') {
            if ('text' in v) return String(v.text);
            if ('result' in v) return String(v.result);
            if ('formattedText' in v) return String(v.formattedText);
          }
          return String(v);
        };

        const insert = db.prepare(
          `INSERT INTO projects (${COLUMNS.join(',')}) VALUES (${COLUMNS.map(() => '?').join(',')})`,
        );
        let inserted = 0;
        const errors = [];
        for (let r = 2; r <= ws.rowCount; r++) {
          const row = ws.getRow(r);
          const name = cellStr(row, colOf['الاسم']).trim();
          const sector = cellStr(row, colOf['القطاع']).trim();
          const district = cellStr(row, colOf['المديرية']).trim();
          const location = cellStr(row, colOf['الموقع']).trim();
          const status = cellStr(row, colOf['الحالة']).trim();
          const priority = cellStr(row, colOf['الأولوية']).trim();
          const progressRaw = cellStr(row, colOf['الإنجاز']).trim();
          const costRaw = cellStr(row, colOf['التكلفة']).trim();
          const benRaw = cellStr(row, colOf['المستفيدون']).trim();
          const study = cellStr(row, colOf['الدراسة']).trim();
          if (!name && !sector && !status && !priority && !district && !location && !study && !progressRaw && !costRaw && !benRaw) continue;
          if (!name) {
            errors.push({ row: r, reason: 'الاسم فارغ' });
            continue;
          }
          const lifecycleStatus = status
            ? (LEGACY_STATUS_MAP[status] || (PROJECT_STATUSES.includes(status) ? status : null))
            : null;
          if (status && !lifecycleStatus) {
            errors.push({ row: r, reason: `حالة غير صالحة: ${status}` });
            continue;
          }
          if (priority && !PROJECT_PRIORITIES.includes(priority)) {
            errors.push({ row: r, reason: `أولوية غير صالحة: ${priority}` });
            continue;
          }
          const pillar = mapSectorToPillar(sector);
          const id = nextProjectCode(db, pillar);
          const st = lifecycleStatus || 'مسودة';
          const now = new Date().toISOString();
          const newRow = {
            id,
            ref_code: nextRefCode(db, district),
            source: 'custom',
            name,
            sector,
            pillar,
            district,
            districtRaw: district,
            location,
            status: st,
            stage: stageOf(st),
            priority: priority || 'متوسط',
            progress: Math.max(0, Math.min(100, Number(progressRaw) || 0)),
            cost: Number(costRaw) || 0,
            beneficiaries: Number(benRaw) || 0,
            components: '',
            studyStatus: study,
            agency: study,
            executor: '',
            notes: '',
            custom: 1,
            updatedAt: now,
            last_action_at: now,
            planned_start: '',
            planned_end: '',
            approval_note: '',
            approval_by: '',
            approval_at: '',
            closure_type: '',
            closure_note: '',
            actual_beneficiaries: 0,
          };
          if ((impScope.districts.length || impScope.sectors.length) && !inScope(impScope, newRow)) {
            errors.push({ row: r, reason: 'خارج نطاق الصلاحيات' });
            continue;
          }
          insert.run(...COLUMNS.map((c) => (c === 'custom' ? 1 : newRow[c] ?? null)));
          inserted++;
        }
        auditEvent(req, 'import', 'project', null, { inserted, skipped: errors.length });
        return send(res, 200, { inserted, skipped: errors.length, errors });
      } catch (e) {
        log.error('projects.import failed:', e.message);
        return send(res, 400, { error: 'تعذر قراءة الملف' });
      }
    }

    if (req.method === 'PUT' && path.startsWith('/api/projects/')) {
      const u = req.user;
      const perms = u?.permissions || [];
      const canUpdate = perms.includes('*') || perms.includes('projects:update');
      const canProgress = perms.includes('*') || perms.includes('projects:progress');
      if (!u) { send(res, 401, { error: 'غير مصرّح' }); return; }
      if (!canUpdate && !canProgress) { send(res, 403, { error: 'ممنوع' }); return; }
      const id = decodeURIComponent(path.replace(/\/+$/, '').split('/').pop());
      const body = await readBody(req);
      const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
      if (!existing) return send(res, 404, { error: 'غير موجود' });
      const scope = scopeOf(u);
      if (!inScope(scope, existing)) { send(res, 403, { error: 'خارج نطاق صلاحياتك' }); return; }
      const fieldErrors = validateProjectFields(body);
      if (fieldErrors.length) return send(res, 400, { error: fieldErrors.join('، ') });
      const full = canUpdate;
      const rawStatus = body.status ?? existing.status;
      const status = LEGACY_STATUS_MAP[rawStatus] || rawStatus;
      const stage = body.stage ?? stageOf(status, existing.stage);
      const now = new Date().toISOString();
      const upd = {
        name: full ? (body.name ?? existing.name) : existing.name,
        sector: full ? (body.sector ?? existing.sector) : existing.sector,
        pillar: full ? (body.pillar ?? existing.pillar) : existing.pillar,
        district: full ? (body.district ?? existing.district) : existing.district,
        districtRaw: full ? (body.district ?? existing.districtRaw) : existing.districtRaw,
        location: full ? (body.location ?? existing.location) : existing.location,
        status,
        stage,
        priority: full ? (body.priority ?? existing.priority) : existing.priority,
        progress: body.progress != null ? Math.max(0, Math.min(100, Number(body.progress))) : existing.progress,
        cost: full ? (body.cost != null ? Number(body.cost) : existing.cost) : existing.cost,
        beneficiaries: full ? (body.beneficiaries != null ? Number(body.beneficiaries) : existing.beneficiaries) : existing.beneficiaries,
        components: full ? (body.components ?? existing.components) : existing.components,
        studyStatus: full ? (body.studyStatus ?? existing.studyStatus) : existing.studyStatus,
        agency: full ? (body.agency ?? existing.agency) : existing.agency,
        executor: full ? (body.executor ?? existing.executor) : existing.executor,
        notes: full ? (body.notes ?? existing.notes) : existing.notes,
        planned_start: full ? (body.planned_start ?? existing.planned_start ?? '') : (existing.planned_start ?? ''),
        planned_end: full ? (body.planned_end ?? existing.planned_end ?? '') : (existing.planned_end ?? ''),
        actual_beneficiaries: body.actual_beneficiaries != null ? Number(body.actual_beneficiaries) : (existing.actual_beneficiaries ?? 0),
        last_action_at: now,
        updatedAt: now,
      };
      db.prepare(
        `UPDATE projects SET name=?, sector=?, pillar=?, district=?, districtRaw=?, location=?, status=?,
         stage=?, priority=?, progress=?, cost=?, beneficiaries=?, components=?, studyStatus=?, agency=?, executor=?,
         notes=?, planned_start=?, planned_end=?, actual_beneficiaries=?, last_action_at=?, updatedAt=?
         WHERE id=?`,
      ).run(
        upd.name, upd.sector, upd.pillar, upd.district, upd.districtRaw, upd.location, upd.status,
        upd.stage, upd.priority, upd.progress, upd.cost, upd.beneficiaries, upd.components, upd.studyStatus, upd.agency,
        upd.executor, upd.notes, upd.planned_start, upd.planned_end, upd.actual_beneficiaries, upd.last_action_at, upd.updatedAt, id,
      );
      if (status !== existing.status) {
        logAction(db, {
          project_id: id,
          actor: req.user?.username || 'anonymous',
          actor_role: req.user?.role || '',
          action: 'transition',
          from_status: existing.status,
          to_status: status,
          from_stage: stageOf(existing.status, existing.stage),
          to_stage: stage,
          note: body.note || 'تحديث الحالة من لوحة التحكم',
        });
      }
      auditEvent(req, 'update', 'project', id, { name: upd.name, scopeLimited: !full });
      return send(res, 200, rowToProject({ ...existing, ...upd, id, custom: existing.custom }));
    }

    if (req.method === 'DELETE' && path.startsWith('/api/projects/')) {
      if (requireAdminRole(res, req.user)) return;
      const id = decodeURIComponent(path.replace(/\/+$/, '').split('/').pop());
      const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
      if (!existing) return send(res, 404, { error: 'غير موجود' });
      if (!inScope(scopeOf(req.user), existing)) { send(res, 403, { error: 'خارج نطاق صلاحياتك' }); return; }
      const info = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
      auditEvent(req, 'delete', 'project', id);
      return send(res, 200, { ok: info.changes > 0 });
    }

    if (req.method === 'POST' && path === '/api/reset') {
      if (requireAdminRole(res, req.user)) return;
      db.exec('DELETE FROM projects');
      seedIfEmpty();
      auditEvent(req, 'reset', 'projects', null);
      return send(res, 200, { ok: true, count: getAll(scopeOf(req.user)).length });
    }

    if (req.method === 'POST' && path === '/api/backup') {
      if (requireAdminRole(res, req.user)) return;
      try {
        const files = runAllBackups(db);
        auditEvent(req, 'backup', 'db', null);
        return send(res, 200, { ok: true, projects: basename(files.projects), publications: basename(files.publications) });
      } catch (e) {
        log.error('backup failed:', e.message);
        return send(res, 500, { error: 'تعذّر إنشاء النسخة الاحتياطية' });
      }
    }

    if (req.method === 'GET' && path === '/api/backups') {
      if (requireAdminRole(res, req.user)) return;
      try {
        const files = readdirSync(BACKUP_DIR)
          .filter((f) => f.endsWith('.db'))
          .map((f) => {
            const st = statSync(join(BACKUP_DIR, f));
            return { name: f, size: st.size, mtime: st.mtimeMs };
          })
          .sort((a, b) => b.mtime - a.mtime);
        return send(res, 200, { backups: files });
      } catch {
        return send(res, 200, { backups: [] });
      }
    }

    // ---- Auth ----
    if (req.method === 'POST' && path === '/api/auth/login') {
      const ip = req.socket.remoteAddress || 'unknown';
      const body = await readBody(req);
      const username = body.username || '';
      if (!loginAllowed(ip, username)) return send(res, 429, { error: 'محاولات دخول كثيرة، حاول لاحقاً' });
      const user = authenticate(db, username, body.password || '');
      if (!user) {
        loginFailed(ip, username);
        return send(res, 401, { error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
      }
      loginAttempts.delete(loginBucketKey(ip, username));
      auditEvent(req, 'login', 'auth', user.username);
      const token = createSession(db, user.id, { ip: req.socket.remoteAddress, userAgent: req.headers['user-agent'] });
      const ttl = (Number(process.env.SESSION_TTL_DAYS) || 7) * 86400;
      const csrf = generateCsrf();
      return send(res, 200, { user }, {
        'Set-Cookie': [sessionCookie(req, token, ttl), csrfCookie(req, csrf, ttl)],
      });
    }

    if (req.method === 'POST' && path === '/api/auth/logout') {
      const sid = parseCookies(req).sid;
      if (sid) destroySession(db, sid);
      auditEvent(req, 'logout', 'auth', req.user?.username);
      return send(res, 200, { ok: true }, {
        'Set-Cookie': [clearCookie('sid', req), clearCookie('csrf', req)],
      });
    }

    if (req.method === 'GET' && path === '/api/auth/me') {
      return send(res, 200, { user: getSessionUser(db, req) });
    }

    if (req.method === 'GET' && path === '/api/session') {
      return send(res, 200, { user: getSessionUser(db, req) });
    }

    // ---- Users (users:manage) ----
    if (path === '/api/users') {
      if (!requirePerm(res, req.user, 'users:manage')) return;
      if (req.method === 'GET') {
        const users = db
          .prepare('SELECT id,username,display_name,role,role_id,scope,perms,active,created_at FROM users ORDER BY created_at')
          .all()
          .map((u) => ({
            id: u.id,
            username: u.username,
            display_name: u.display_name,
            role: u.role,
            role_id: u.role_id,
            scope: normalizeScopeInput(u.scope),
            perms: u.perms ? safeJsonParse(u.perms, []) : [],
            active: !!u.active,
            created_at: u.created_at,
          }));
        return send(res, 200, { users });
      }
      if (req.method === 'POST') {
        const b = await readBody(req);
        if (!b.username || !b.password) return send(res, 400, { error: 'اسم المستخدم وكلمة المرور مطلوبان' });
        const pwErr = validatePassword(b.password);
        if (pwErr) return send(res, 400, { error: pwErr });
        const roleRow = b.roleId ? getRole(db, b.roleId) : null;
        if (!roleRow) return send(res, 400, { error: 'الدور غير صالح' });
        if (roleRow.key === 'super_admin' && !(req.user.permissions || []).includes('*')) {
          return send(res, 403, { error: 'ممنوع: لا يمكن منح دور مسؤول النظام' });
        }
        if (b.perms && !assertCanGrant(req.user.permissions || [], roleRow.key, b.perms)) {
          return send(res, 403, { error: 'ممنوع: لا تملك صلاحية منح هذه الصلاحيات' });
        }
        if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(b.username)) return send(res, 409, { error: 'اسم المستخدم موجود' });
        const scope = normalizeScopeInput(b.scope);
        const { hash, salt } = hashPassword(b.password);
        const now = new Date().toISOString();
        db.prepare(
          'INSERT INTO users (id,username,display_name,password_hash,password_salt,role,role_id,scope,perms,active,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,1,?,?)',
        ).run('u-' + randomBytes(6).toString('hex'), b.username, b.displayName || b.username, hash, salt, roleRow.key, roleRow.id, JSON.stringify(scope), b.perms ? JSON.stringify(b.perms) : null, now, now);
        auditEvent(req, 'create', 'user', b.username);
        return send(res, 201, { ok: true });
      }
      return send(res, 405, { error: 'method not allowed' });
    }

    if (path.startsWith('/api/users/')) {
      if (!requirePerm(res, req.user, 'users:manage')) return;
      const parts = path.split('/').filter(Boolean);
      const id = decodeURIComponent(parts[2]);
      const sub = parts[3];
      if (req.method === 'PUT' && !sub) {
        const cur = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
        if (!cur) return send(res, 404, { error: 'غير موجود' });
        const b = await readBody(req);
        const display_name = b.display_name !== undefined ? b.display_name : cur.display_name;
        const active = b.active !== undefined ? (b.active ? 1 : 0) : cur.active;
        let role_id = cur.role_id;
        let role = cur.role;
        const perms = b.perms !== undefined ? (b.perms ? JSON.stringify(b.perms) : null) : cur.perms;
        if (b.roleId && b.roleId !== cur.role_id) {
          const roleRow = getRole(db, b.roleId);
          if (!roleRow) return send(res, 400, { error: 'الدور غير صالح' });
          const isTargetSuper = cur.role_id && getRole(db, cur.role_id)?.key === 'super_admin';
          const isSelfSuper = (req.user.permissions || []).includes('*');
          if (isTargetSuper && !isSelfSuper) return send(res, 403, { error: 'ممنوع تعديل دور مسؤول النظام' });
          if (roleRow.key === 'super_admin' && !isSelfSuper) return send(res, 403, { error: 'ممنوع: لا يمكن منح دور مسؤول النظام' });
          role_id = roleRow.id;
          role = roleRow.key;
        }
        if (b.perms && !assertCanGrant(req.user.permissions || [], role, b.perms)) {
          return send(res, 403, { error: 'ممنوع: لا تملك صلاحية منح هذه الصلاحيات' });
        }
        const scope = b.scope !== undefined ? JSON.stringify(normalizeScopeInput(b.scope)) : cur.scope;
        let hash = cur.password_hash;
        let salt = cur.password_salt;
        if (b.password) {
          const h = hashPassword(b.password);
          hash = h.hash;
          salt = h.salt;
        }
        const now = new Date().toISOString();
        db.prepare(
          'UPDATE users SET display_name=?, role=?, role_id=?, scope=?, perms=?, active=?, password_hash=?, password_salt=?, updated_at=? WHERE id=?',
        ).run(display_name, role, role_id, scope, perms, active, hash, salt, now, id);
        auditEvent(req, 'update', 'user', id);
        return send(res, 200, { ok: true });
      }
      if (req.method === 'DELETE' && !sub) {
        if (id === req.user.id) return send(res, 403, { error: 'لا يمكن حذف حسابك' });
        const cur = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
        if (!cur) return send(res, 404, { error: 'غير موجود' });
        const isTargetSuper = cur.role_id && getRole(db, cur.role_id)?.key === 'super_admin';
        if (isTargetSuper) {
          const superCount = db.prepare("SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id=u.role_id WHERE r.key='super_admin' AND u.active=1").get().c;
          if (superCount <= 1) return send(res, 400, { error: 'لا يمكن حذف آخر مسؤول نظام' });
        }
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
        db.prepare('DELETE FROM users WHERE id = ?').run(id);
        auditEvent(req, 'delete', 'user', id);
        return send(res, 200, { ok: true });
      }
      if (req.method === 'POST' && sub === 'password') {
        const cur = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
        if (!cur) return send(res, 404, { error: 'غير موجود' });
        const b = await readBody(req);
        if (id !== req.user.id) {
          if (!requirePerm(res, req.user, 'users:manage')) return;
        } else if (!verifyPassword(b.currentPassword || '', cur.password_hash, cur.password_salt)) {
          return send(res, 401, { error: 'كلمة المرور الحالية غير صحيحة' });
        }
        const pwErr = validatePassword(b.newPassword);
        if (pwErr) return send(res, 400, { error: pwErr });
        const { hash, salt } = hashPassword(b.newPassword);
        db.prepare('UPDATE users SET password_hash=?, password_salt=?, updated_at=? WHERE id=?').run(
          hash, salt, new Date().toISOString(), id,
        );
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
        auditEvent(req, 'password', 'user', id);
        return send(res, 200, { ok: true });
      }
      return send(res, 405, { error: 'method not allowed' });
    }

    if (req.method === 'GET' && path === '/api/projects/export') {
      if (!requirePerm(res, req.user, 'projects:view')) return;
      const scope = scopeOf(req.user);
      const { clause, params } = scopeWhere(scope, 'p');
      const rows = db.prepare(`SELECT * FROM projects p WHERE 1=1 ${clause} ORDER BY id`).all(...params).map(rowToProject);
      const fmt = url.searchParams.get('format') === 'xlsx' ? 'xlsx' : 'csv';
      const cols = ['id', 'name', 'sector', 'pillar', 'district', 'status', 'priority', 'progress', 'cost', 'beneficiaries', 'agency', 'location', 'notes'];
      if (fmt === 'xlsx') {
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('projects');
        ws.columns = cols.map((c) => ({ header: c, key: c }));
        rows.forEach((r) => ws.addRow(r));
        res.writeHead(200, {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': 'attachment; filename="projects.xlsx"',
        });
        await wb.xlsx.write(res);
        return res.end();
      }
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="projects.csv"',
      });
      return res.end('﻿' + csv);
    }

    // ---- Roles (roles:manage for write; users:manage may read) ----
    if (path === '/api/roles') {
      if (req.method === 'GET') {
        if (!requirePerm(res, req.user, 'users:manage')) return;
        return send(res, 200, { roles: listRoles(db) });
      }
      if (!requirePerm(res, req.user, 'roles:manage')) return;
      if (req.method === 'POST') {
        const b = await readBody(req);
        const r = createRole(db, b);
        if (r.error) return send(res, 400, { error: r.error });
        auditEvent(req, 'create', 'role', r.role.id);
        return send(res, 201, { role: r.role });
      }
      return send(res, 405, { error: 'method not allowed' });
    }
    if (path.startsWith('/api/roles/')) {
      if (!requirePerm(res, req.user, 'roles:manage')) return;
      const id = decodeURIComponent(path.split('/').filter(Boolean)[2]);
      if (req.method === 'PUT') {
        const b = await readBody(req);
        const r = updateRole(db, id, b);
        if (r.error) return send(res, r.status || 400, { error: r.error });
        auditEvent(req, 'update', 'role', id);
        return send(res, 200, { role: r.role });
      }
      if (req.method === 'DELETE') {
        const r = deleteRole(db, id);
        if (r.error) return send(res, r.status || 400, { error: r.error });
        auditEvent(req, 'delete', 'role', id);
        return send(res, 200, { ok: true });
      }
      return send(res, 405, { error: 'method not allowed' });
    }

    // ---- Complaints (شكاوي) ----
    if (req.method === 'POST' && path === '/api/complaints') {
      if (!submitAllowed(req.socket.remoteAddress || 'unknown')) return send(res, 429, { error: 'محاولات كثيرة، حاول لاحقاً' });
      const b = await readBody(req);
      const description = (b.description || b.message || '').trim();
      if (!description) return send(res, 400, { error: 'الوصف مطلوب' });
      const id = 'comp-' + randomBytes(6).toString('hex');
      const now = new Date().toISOString();
      const ref = makeRef('C');
      db.prepare(
        'INSERT INTO complaints (id,ref_code,citizen_name,contact,district,sector,category,description,status,due_date,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      ).run(id, ref, b.citizen_name || b.name || '', b.contact || '', b.district || '', b.sector || '', b.category || b.subject || '', description, 'جديد', defaultDueDate(), now, now);
      return send(res, 201, { ok: true, id, ref_code: ref });
    }
    if (path === '/api/complaints') {
      if (!requirePerm(res, req.user, 'complaints:view')) return;
      return send(res, 200, { items: listCitizenRequests(db, 'complaints', scopeOf(req.user)) });
    }
    if (path.startsWith('/api/complaints/')) {
      if (!requirePerm(res, req.user, 'complaints:respond')) return;
      const id = decodeURIComponent(path.split('/').filter(Boolean)[2]);
      const cur = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id);
      if (!cur) return send(res, 404, { error: 'غير موجود' });
      if (!inScope(scopeOf(req.user), cur)) return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
      const b = await readBody(req);
      const status = b.status || cur.status;
      const response = b.response !== undefined ? b.response : cur.response;
      const published = b.published !== undefined ? (b.published ? 1 : 0) : Number(cur.published || 0);
      const pubAt = published ? (cur.response_published_at || new Date().toISOString()) : cur.response_published_at;
      const due = b.due_date !== undefined ? b.due_date : (cur.due_date || '');
      db.prepare('UPDATE complaints SET status=?, response=?, assigned_to=?, due_date=?, published=?, response_published_at=?, updated_at=? WHERE id=?')
        .run(status, response, req.user.id, due, published, pubAt, new Date().toISOString(), id);
      auditEvent(req, 'update', 'complaint', id);
      return send(res, 200, { ok: true });
    }

    // ---- Proposals (مقترحات المواطنين) ----
    if (req.method === 'POST' && path === '/api/proposals') {
      if (!submitAllowed(req.socket.remoteAddress || 'unknown')) return send(res, 429, { error: 'محاولات كثيرة، حاول لاحقاً' });
      const b = await readBody(req);
      const description = (b.description || b.message || '').trim();
      if (!b.title || !b.title.trim()) return send(res, 400, { error: 'العنوان مطلوب' });
      const id = 'prop-' + randomBytes(6).toString('hex');
      const now = new Date().toISOString();
      const ref = makeRef('P');
      db.prepare(
        'INSERT INTO proposals (id,ref_code,citizen_name,contact,district,sector,title,description,status,due_date,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      ).run(id, ref, b.citizen_name || b.name || '', b.contact || '', b.district || '', b.sector || '', b.title.trim(), description, 'جديد', defaultDueDate(), now, now);
      return send(res, 201, { ok: true, id, ref_code: ref });
    }
    if (path === '/api/proposals') {
      if (!requirePerm(res, req.user, 'proposals:view')) return;
      return send(res, 200, { items: listCitizenRequests(db, 'proposals', scopeOf(req.user)) });
    }
    if (path.startsWith('/api/proposals/')) {
      if (!requirePerm(res, req.user, 'proposals:respond')) return;
      const id = decodeURIComponent(path.split('/').filter(Boolean)[2]);
      const cur = db.prepare('SELECT * FROM proposals WHERE id = ?').get(id);
      if (!cur) return send(res, 404, { error: 'غير موجود' });
      if (!inScope(scopeOf(req.user), cur)) return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
      const b = await readBody(req);
      const status = b.status || cur.status;
      const response = b.response !== undefined ? b.response : cur.response;
      const published = b.published !== undefined ? (b.published ? 1 : 0) : Number(cur.published || 0);
      const pubAt = published ? (cur.response_published_at || new Date().toISOString()) : cur.response_published_at;
      const due = b.due_date !== undefined ? b.due_date : (cur.due_date || '');
      db.prepare('UPDATE proposals SET status=?, response=?, assigned_to=?, due_date=?, published=?, response_published_at=?, updated_at=? WHERE id=?')
        .run(status, response, req.user.id, due, published, pubAt, new Date().toISOString(), id);
      auditEvent(req, 'update', 'proposal', id);
      return send(res, 200, { ok: true });
    }

    // ---- Project documents (مستندات المشاريع) ----
    if (req.method === 'POST' && path === '/api/documents') {
      if (!requirePerm(res, req.user, 'documents:manage')) return;
      try {
        const out = await parseDocUpload(req);
        if (!out.projectId) return send(res, 400, { error: 'معرّف المشروع مطلوب' });
        const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(out.projectId);
        if (!proj) return send(res, 404, { error: 'المشروع غير موجود' });
        if (!inScope(scopeOf(req.user), proj)) return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
        const id = 'doc-' + randomBytes(6).toString('hex');
        const now = new Date().toISOString();
        db.prepare(
          'INSERT INTO project_documents (id,project_id,title,category,file_name,original_name,file_path,uploaded_by,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        ).run(id, out.projectId, out.title || out.originalName, out.category || '', out.fileName, out.originalName, out.filePath, req.user.id, now);
        auditEvent(req, 'create', 'document', id);
        return send(res, 201, { ok: true, id });
      } catch (e) {
        log.error('document upload failed:', e.message);
        return send(res, 400, { error: 'تعذر الرفع' });
      }
    }
    if (path === '/api/documents') {
      if (!requirePerm(res, req.user, 'documents:view')) return;
      const projectId = url.searchParams.get('projectId');
      const { clause, params } = scopeWhere(scopeOf(req.user), 'p');
      const baseClause = clause ? clause : '';
      const rows = db
        .prepare(
          `SELECT d.* FROM project_documents d
           JOIN projects p ON p.id = d.project_id
           WHERE 1=1 ${baseClause}
           ${projectId ? ' AND d.project_id = ?' : ''}
           ORDER BY d.created_at DESC`,
        )
        .all(...params, ...(projectId ? [projectId] : []));
      return send(res, 200, { items: rows });
    }
    if (path.startsWith('/api/documents/')) {
      const id = decodeURIComponent(path.split('/').filter(Boolean)[2]);
      const d = db.prepare('SELECT * FROM project_documents WHERE id = ?').get(id);
      if (!d) return send(res, 404, { error: 'غير موجود' });
      const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(d.project_id);
      if (!proj) return send(res, 404, { error: 'غير موجود' });
      if (path.endsWith('/file')) {
        if (!requirePerm(res, req.user, 'documents:view')) return;
        if (!inScope(scopeOf(req.user), proj)) return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
        return sendFile(res, d.file_path, d.original_name, url.searchParams.get('inline') === '1');
      }
      if (req.method !== 'DELETE') return send(res, 405, { error: 'Method not allowed' });
      if (!requirePerm(res, req.user, 'documents:manage')) return;
      if (!inScope(scopeOf(req.user), proj)) return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
      db.prepare('DELETE FROM project_documents WHERE id = ?').run(id);
      try { if (existsSync(d.file_path)) unlinkSync(d.file_path); } catch { /* ignore */ }
      auditEvent(req, 'delete', 'document', id);
      return send(res, 200, { ok: true });
    }

    // ---- دورة حياة المشروع: سجل الإجراءات والانتقالات (الفصل 7) ----
    if (req.method === 'GET' && path === '/api/lifecycle/meta') {
      return send(res, 200, {
        statuses: PROJECT_STATUSES,
        priorities: PROJECT_PRIORITIES,
        stages: STAGES,
        statusToStage: STATUS_TO_STAGE,
        transitions: TRANSITION_RULES,
        closureTypes: CLOSURE_TYPES,
      });
    }

    if (req.method === 'GET' && path === '/api/actions') {
      if (!requirePerm(res, req.user, 'projects:view')) return;
      const scope = scopeOf(req.user);
      const { clause, params } = scopeWhere(scope, 'p');
      const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 100));
      const rows = db.prepare(
        `SELECT a.*, p.name AS project_name, p.district AS project_district
         FROM project_actions a LEFT JOIN projects p ON p.id = a.project_id
         WHERE 1=1 ${clause} ORDER BY a.created_at DESC, a.rowid DESC LIMIT ?`,
      ).all(...params, limit);
      return send(res, 200, { items: rows });
    }

    const actionMatch = path.match(/^\/api\/projects\/([^/]+)\/actions$/);
    if (actionMatch) {
      if (!requirePerm(res, req.user, 'projects:view')) return;
      const pid = decodeURIComponent(actionMatch[1]);
      const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(pid);
      if (!proj) return send(res, 404, { error: 'غير موجود' });
      if (!inScope(scopeOf(req.user), proj)) return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
      if (req.method === 'GET') {
        return send(res, 200, { items: listActions(db, pid) });
      }
      if (req.method === 'POST') {
        if (!req.user) return send(res, 401, { error: 'غير مصرّح' });
        const perms = req.user.permissions || [];
        const allowed = ['*', 'projects:update', 'projects:progress', 'projects:review'].some((x) => perms.includes(x));
        if (!allowed) return send(res, 403, { error: 'ممنوع' });
        const b = await readBody(req);
        const note = (b.note || '').trim();
        if (!note) return send(res, 400, { error: 'الملاحظة مطلوبة' });
        logAction(db, {
          project_id: pid,
          actor: req.user.username,
          actor_role: req.user.role,
          action: b.action || 'note',
          from_status: proj.status,
          to_status: proj.status,
          from_stage: stageOf(proj.status, proj.stage),
          to_stage: stageOf(proj.status, proj.stage),
          note,
        });
        auditEvent(req, 'note', 'project', pid);
        return send(res, 201, { ok: true, items: listActions(db, pid) });
      }
      return send(res, 405, { error: 'method not allowed' });
    }

    const transMatch = path.match(/^\/api\/projects\/([^/]+)\/transition$/);
    if (transMatch) {
      if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
      if (!req.user) return send(res, 401, { error: 'غير مصرّح' });
      const perms = req.user.permissions || [];
      const allowed = ['*', 'projects:update', 'projects:progress', 'projects:review'].some((x) => perms.includes(x));
      if (!allowed) return send(res, 403, { error: 'ممنوع' });
      const pid = decodeURIComponent(transMatch[1]);
      const proj = db.prepare('SELECT * FROM projects WHERE id = ?').get(pid);
      if (!proj) return send(res, 404, { error: 'غير موجود' });
      if (!inScope(scopeOf(req.user), proj)) return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
      const b = await readBody(req);
      const toStatus = b.to_status || b.status;
      if (!PROJECT_STATUSES.includes(toStatus)) return send(res, 400, { error: 'الحالة غير صالحة' });
      const rule = TRANSITION_RULES[toStatus] || {};
      const note = (b.note || '').trim();
      if (rule.noteRequired && !note) return send(res, 400, { error: 'الملاحظة إلزامية لهذا الإجراء' });
      const now = new Date().toISOString();
      const upd = {
        status: toStatus,
        stage: STATUS_TO_STAGE[toStatus] || 'register',
        progress: b.progress != null ? Math.max(0, Math.min(100, Number(b.progress))) : proj.progress,
        executor: b.executor || proj.executor || '',
        planned_start: b.planned_start || proj.planned_start || '',
        planned_end: b.planned_end || proj.planned_end || '',
        actual_beneficiaries: b.actual_beneficiaries != null ? Number(b.actual_beneficiaries) : (proj.actual_beneficiaries || 0),
        approval_note: toStatus === 'معتمد' ? (b.approval_note || proj.approval_note || '') : (proj.approval_note || ''),
        approval_by: toStatus === 'معتمد' ? req.user.username : (proj.approval_by || ''),
        approval_at: toStatus === 'معتمد' ? now : (proj.approval_at || ''),
        closure_type: toStatus === 'مغلق / ملغى' ? (b.closure_type || proj.closure_type || 'مغلق') : (proj.closure_type || ''),
        closure_note: toStatus === 'مغلق / ملغى' ? (b.closure_note || note || '') : (proj.closure_note || ''),
        last_action_at: now,
        updatedAt: now,
      };
      db.prepare(
        `UPDATE projects SET status=?, stage=?, progress=?, executor=?, planned_start=?, planned_end=?,
         actual_beneficiaries=?, approval_note=?, approval_by=?, approval_at=?, closure_type=?, closure_note=?,
         last_action_at=?, updatedAt=? WHERE id=?`,
      ).run(
        upd.status, upd.stage, upd.progress, upd.executor, upd.planned_start, upd.planned_end,
        upd.actual_beneficiaries, upd.approval_note, upd.approval_by, upd.approval_at, upd.closure_type, upd.closure_note,
        upd.last_action_at, upd.updatedAt, pid,
      );
      logAction(db, {
        project_id: pid,
        actor: req.user.username,
        actor_role: req.user.role,
        action: 'transition',
        from_status: proj.status,
        to_status: toStatus,
        from_stage: stageOf(proj.status, proj.stage),
        to_stage: upd.stage,
        note: note || (rule.label || 'تحويل الحالة'),
      });
      auditEvent(req, 'transition', 'project', pid, { from: proj.status, to: toStatus });
      return send(res, 200, rowToProject({ ...proj, ...upd }));
    }

    // ---- الشركاء والتعهدات ومصفوفة المواءمة (الفصل 10) ----
    if (req.method === 'GET' && path === '/api/partners') {
      if (!requirePerm(res, req.user, 'partners:view')) return;
      const rows = db.prepare('SELECT * FROM partners ORDER BY name').all();
      const counts = db.prepare('SELECT partner_id, COUNT(*) AS c FROM commitments GROUP BY partner_id').all();
      const map = new Map(counts.map((c) => [c.partner_id, c.c]));
      return send(res, 200, { items: rows.map((r) => ({ ...r, commitments: map.get(r.id) || 0 })) });
    }
    if (req.method === 'POST' && path === '/api/partners') {
      if (!requirePerm(res, req.user, 'commitments:manage')) return;
      const b = await readBody(req);
      if (!b.name || !b.name.trim()) return send(res, 400, { error: 'الاسم مطلوب' });
      const id = 'partner-' + randomBytes(6).toString('hex');
      db.prepare('INSERT INTO partners (id,name,type,type_label,sectors,districts,contact,address,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(id, b.name.trim(), b.type || 'intl', b.type_label || '', b.sectors || '', b.districts || '', b.contact || '', b.address || '', new Date().toISOString());
      auditEvent(req, 'create', 'partner', id);
      return send(res, 201, db.prepare('SELECT * FROM partners WHERE id = ?').get(id));
    }
    const partnerMatch = path.match(/^\/api\/partners\/([^/]+)$/);
    if (partnerMatch) {
      const pid = decodeURIComponent(partnerMatch[1]);
      const cur = db.prepare('SELECT * FROM partners WHERE id = ?').get(pid);
      if (!cur) return send(res, 404, { error: 'غير موجود' });
      if (req.method === 'GET') {
        if (!requirePerm(res, req.user, 'partners:view')) return;
        const commitments = db.prepare('SELECT * FROM commitments WHERE partner_id = ? ORDER BY created_at DESC').all(pid);
        return send(res, 200, { ...cur, commitments });
      }
      if (req.method === 'PUT') {
        if (!requirePerm(res, req.user, 'commitments:manage')) return;
        const b = await readBody(req);
        db.prepare('UPDATE partners SET name=?, type=?, type_label=?, sectors=?, districts=?, contact=?, address=? WHERE id=?')
          .run(b.name ?? cur.name, b.type ?? cur.type, b.type_label ?? cur.type_label, b.sectors ?? cur.sectors, b.districts ?? cur.districts, b.contact ?? cur.contact, b.address ?? cur.address, pid);
        auditEvent(req, 'update', 'partner', pid);
        return send(res, 200, db.prepare('SELECT * FROM partners WHERE id = ?').get(pid));
      }
      if (req.method === 'DELETE') {
        if (!requirePerm(res, req.user, 'commitments:manage')) return;
        db.prepare('DELETE FROM partners WHERE id = ?').run(pid);
        auditEvent(req, 'delete', 'partner', pid);
        return send(res, 200, { ok: true });
      }
      return send(res, 405, { error: 'method not allowed' });
    }

    if (req.method === 'GET' && path === '/api/commitments') {
      if (!requirePerm(res, req.user, 'partners:view')) return;
      const scope = scopeOf(req.user);
      const params = [];
      let q = 'SELECT * FROM commitments WHERE 1=1';
      if (!scope.isGlobal) {
        if (scope.districts.length) {
          q += ' AND district IN (' + scope.districts.map(() => '?').join(',') + ')';
          params.push(...scope.districts);
        }
        if (scope.sectors.length) {
          q += ' AND (pillar IN (' + scope.sectors.map(() => '?').join(',') + ') OR sector IN (' + scope.sectors.map(() => '?').join(',') + '))';
          params.push(...scope.sectors, ...scope.sectors);
        }
      }
      q += ' ORDER BY created_at DESC';
      return send(res, 200, { items: db.prepare(q).all(...params) });
    }
    if (req.method === 'POST' && path === '/api/commitments') {
      if (!requirePerm(res, req.user, 'commitments:manage')) return;
      const b = await readBody(req);
      if (!b.partner_name && !b.partner_id) return send(res, 400, { error: 'الجهة مطلوبة' });
      if (!b.district) return send(res, 400, { error: 'المديرية مطلوبة' });
      const scope = scopeOf(req.user);
      if (!inScope(scope, { district: b.district, pillar: b.pillar || '', sector: b.sector || '' })) {
        return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
      }
      const id = 'com-' + randomBytes(6).toString('hex');
      const now = new Date().toISOString();
      let partnerName = b.partner_name || '';
      if (b.partner_id && !partnerName) {
        partnerName = db.prepare('SELECT name FROM partners WHERE id = ?').get(b.partner_id)?.name || '';
      }
      const milestones = Array.isArray(b.milestones) ? JSON.stringify(b.milestones) : (b.milestones || '');
      db.prepare(
        `INSERT INTO commitments (id,partner_id,partner_name,contact,project_id,district,sector,pillar,milestones,status,notes,created_by,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(id, b.partner_id || '', partnerName, b.contact || '', b.project_id || '', b.district, b.sector || '', b.pillar || '', milestones, b.status || 'قيد الدراسة', b.notes || '', req.user.username, now, now);
      auditEvent(req, 'create', 'commitment', id, { partner: partnerName, district: b.district });
      return send(res, 201, db.prepare('SELECT * FROM commitments WHERE id = ?').get(id));
    }
    const comMatch = path.match(/^\/api\/commitments\/([^/]+)$/);
    if (comMatch) {
      const cid = decodeURIComponent(comMatch[1]);
      const cur = db.prepare('SELECT * FROM commitments WHERE id = ?').get(cid);
      if (!cur) return send(res, 404, { error: 'غير موجود' });
      if (req.method === 'GET') {
        if (!requirePerm(res, req.user, 'partners:view')) return;
        return send(res, 200, cur);
      }
      if (req.method === 'PUT') {
        if (!requirePerm(res, req.user, 'commitments:manage')) return;
        const b = await readBody(req);
        const next = {
          partner_id: b.partner_id ?? cur.partner_id,
          partner_name: b.partner_name ?? cur.partner_name,
          contact: b.contact ?? cur.contact,
          project_id: b.project_id ?? cur.project_id,
          district: b.district ?? cur.district,
          sector: b.sector ?? cur.sector,
          pillar: b.pillar ?? cur.pillar,
          milestones: Array.isArray(b.milestones) ? JSON.stringify(b.milestones) : (b.milestones ?? cur.milestones),
          status: b.status ?? cur.status,
          notes: b.notes ?? cur.notes,
        };
        if (!inScope(scopeOf(req.user), { district: cur.district, pillar: cur.pillar || '', sector: cur.sector || '' })
          || !inScope(scopeOf(req.user), { district: next.district, pillar: next.pillar || '', sector: next.sector || '' })) {
          return send(res, 403, { error: 'خارج نطاق صلاحياتك' });
        }
        db.prepare(
          'UPDATE commitments SET partner_id=?, partner_name=?, contact=?, project_id=?, district=?, sector=?, pillar=?, milestones=?, status=?, notes=?, updated_at=? WHERE id=?',
        ).run(next.partner_id, next.partner_name, next.contact, next.project_id, next.district, next.sector, next.pillar, next.milestones, next.status, next.notes, new Date().toISOString(), cid);
        auditEvent(req, 'update', 'commitment', cid);
        return send(res, 200, db.prepare('SELECT * FROM commitments WHERE id = ?').get(cid));
      }
      if (req.method === 'DELETE') {
        if (!requirePerm(res, req.user, 'commitments:manage')) return;
        db.prepare('DELETE FROM commitments WHERE id = ?').run(cid);
        auditEvent(req, 'delete', 'commitment', cid);
        return send(res, 200, { ok: true });
      }
      return send(res, 405, { error: 'method not allowed' });
    }

    if (req.method === 'GET' && path === '/api/matching-matrix') {
      if (!requirePerm(res, req.user, 'partners:view')) return;
      return send(res, 200, { items: buildMatchingMatrix(db, scopeOf(req.user)) });
    }

    // ---- مؤشرات اكتمال البيانات لكل مديرية (المادّة 8.2) ----
    if (req.method === 'GET' && path === '/api/data-quality') {
      if (!requirePerm(res, req.user, 'reports:view')) return;
      return send(res, 200, { items: computeDataQuality(db, scopeOf(req.user)) });
    }

    // ---- التقرير الشهري الموحّد (المادّة 7.11) ----
    if (req.method === 'GET' && path === '/api/reports/monthly') {
      if (!requirePerm(res, req.user, 'reports:view')) return;
      const list = listMonthlyReports(db).filter((r) => (req.user || r.status === 'منشور'));
      return send(res, 200, { items: list });
    }
    if (req.method === 'POST' && path === '/api/reports/monthly') {
      if (!req.user) return send(res, 401, { error: 'غير مصرّح' });
      if (!requirePerm(res, req.user, 'reports:view')) return;
      const b = await readBody(req);
      const now = new Date();
      const year = Number(b.year) || now.getFullYear();
      const month = Number(b.month) || now.getMonth() + 1;
      if (month < 1 || month > 12) return send(res, 400, { error: 'الشهر غير صالح' });
      const snapshot = buildMonthlyReport(db, year, month, scopeOf(req.user));
      const id = `rep-${year}-${String(month).padStart(2, '0')}`;
      const existing = db.prepare('SELECT id FROM monthly_reports WHERE id = ?').get(id);
      if (existing) {
        db.prepare('UPDATE monthly_reports SET title=?, snapshot=?, generated_by=?, generated_at=? WHERE id=?')
          .run(snapshot.title, JSON.stringify(snapshot), req.user.username, new Date().toISOString(), id);
      } else {
        db.prepare('INSERT INTO monthly_reports (id,year,month,title,status,snapshot,generated_by,generated_at) VALUES (?,?,?,?,?,?,?,?)')
          .run(id, year, month, snapshot.title, 'مسودة', JSON.stringify(snapshot), req.user.username, new Date().toISOString());
      }
      auditEvent(req, 'generate', 'monthly_report', id, { year, month });
      return send(res, 201, getMonthlyReport(db, id));
    }
    const repMatch = path.match(/^\/api\/reports\/monthly\/([^/]+)(\/publish)?$/);
    if (repMatch) {
      const rid = decodeURIComponent(repMatch[1]);
      const rep = getMonthlyReport(db, rid);
      if (!rep) return send(res, 404, { error: 'غير موجود' });
      if (repMatch[2]) {
        if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
        if (!req.user || !requirePerm(res, req.user, 'reports:view')) return;
        db.prepare("UPDATE monthly_reports SET status='منشور', published_at=? WHERE id=?").run(new Date().toISOString(), rid);
        auditEvent(req, 'publish', 'monthly_report', rid);
        return send(res, 200, getMonthlyReport(db, rid));
      }
      if (req.method === 'GET') {
        if (!req.user && rep.status !== 'منشور') return send(res, 401, { error: 'غير مصرّح' });
        return send(res, 200, rep);
      }
      return send(res, 405, { error: 'method not allowed' });
    }

    // ---- مسار المواطن: تتبع الطلب والردود المنشورة (المادّة 8.5) ----
    if (req.method === 'GET' && path === '/api/track') {
      const ref = url.searchParams.get('ref') || '';
      if (!ref.trim()) return send(res, 400, { error: 'الرمز المرجعي مطلوب' });
      const found = trackCitizenRequest(db, ref);
      if (!found) return send(res, 404, { error: 'لم يتم العثور على طلب بهذا الرمز' });
      return send(res, 200, found);
    }
    if (req.method === 'GET' && path === '/api/public-responses') {
      const type = url.searchParams.get('type') === 'proposals' ? 'proposals' : 'complaints';
      return send(res, 200, { items: listPublishedResponses(db, type) });
    }

    // ---- Publications (public read, admin write) ----
    if (req.method === 'GET' && path === '/api/publications') {
      const q = url.searchParams.get('q') || '';
      const category = url.searchParams.get('category') || '';
      return send(res, 200, listPublications({ q, category }));
    }

    if (req.method === 'GET' && path.startsWith('/api/publications/') && path.endsWith('/file')) {
      const id = decodeURIComponent(path.split('/')[3]);
      const info = getServeInfo(id);
      if (!info) return send(res, 404, { error: 'غير موجود' });
      return sendFile(res, info.filePath, info.originalName, url.searchParams.get('inline') === '1');
    }

    if (req.method === 'POST' && path === '/api/publications') {
       if (!requirePerm(res, req.user, 'publications:manage')) return;
       try {
         const created = await createPublication(req, req.user.id);
         auditEvent(req, 'create', 'publication', created?.id);
         return send(res, 201, created);
       } catch (e) {
         log.error('publication create failed:', e.message);
         return send(res, e.message === 'غير موجود' ? 404 : 400, { error: e.message === 'غير موجود' ? 'غير موجود' : 'تعذر العملية' });
       }
    }

    if (req.method === 'PUT' && path.startsWith('/api/publications/') && !path.endsWith('/file')) {
      if (!requirePerm(res, req.user, 'publications:manage')) return;
       const id = decodeURIComponent(path.split('/')[3]);
       try {
         await updatePublication(req, id);
         auditEvent(req, 'update', 'publication', id);
         return send(res, 200, { ok: true });
       } catch (e) {
         log.error('publication update failed:', e.message);
         return send(res, e.message === 'غير موجود' ? 404 : 400, { error: e.message === 'غير موجود' ? 'غير موجود' : 'تعذر العملية' });
       }
    }

    if (req.method === 'DELETE' && path.startsWith('/api/publications/') && !path.endsWith('/file')) {
      if (!requirePerm(res, req.user, 'publications:manage')) return;
       const id = decodeURIComponent(path.split('/')[3]);
       try {
         removePublication(id);
         auditEvent(req, 'delete', 'publication', id);
         return send(res, 200, { ok: true });
       } catch (e) {
         log.error('publication delete failed:', e.message);
         return send(res, e.message === 'غير موجود' ? 404 : 400, { error: e.message === 'غير موجود' ? 'غير موجود' : 'تعذر العملية' });
       }
    }

    // ---- News (public read, admin write) ----
    if (req.method === 'GET' && path === '/api/news') {
      return send(res, 200, { posts: listNews() });
    }

    if (req.method === 'GET' && path.startsWith('/api/news/') && path.endsWith('/media')) {
      const id = decodeURIComponent(path.replace(/\/+$/, '').split('/')[3]);
      const type = url.searchParams.get('type') === 'video' ? 'video' : 'image';
      const info = getMediaInfo(id, type);
      if (!info) return send(res, 404, { error: 'غير موجود' });
      return sendFile(res, info.filePath, info.originalName, true);
    }

    if (req.method === 'GET' && path.startsWith('/api/news/')) {
      const id = decodeURIComponent(path.replace(/\/+$/, '').split('/')[3]);
      const post = getNews(id);
      if (!post) return send(res, 404, { error: 'غير موجود' });
      return send(res, 200, post);
    }

    if (req.method === 'POST' && path === '/api/news') {
       if (!requirePerm(res, req.user, 'news:manage')) return;
       try {
         const created = await createNews(req, req.user.id);
         auditEvent(req, 'create', 'news', created?.id);
         return send(res, 201, created);
       } catch (e) {
         log.error('news create failed:', e.message);
         return send(res, e.message === 'غير موجود' ? 404 : 400, { error: e.message === 'غير موجود' ? 'غير موجود' : 'تعذر العملية' });
       }
    }

    if (req.method === 'PUT' && path.startsWith('/api/news/')) {
      if (!requirePerm(res, req.user, 'news:manage')) return;
       const id = decodeURIComponent(path.replace(/\/+$/, '').split('/')[3]);
       try {
         await updateNews(req, id);
         auditEvent(req, 'update', 'news', id);
         return send(res, 200, { ok: true });
       } catch (e) {
         log.error('news update failed:', e.message);
         return send(res, e.message === 'غير موجود' ? 404 : 400, { error: e.message === 'غير موجود' ? 'غير موجود' : 'تعذر العملية' });
       }
    }

    if (req.method === 'DELETE' && path.startsWith('/api/news/')) {
      if (!requirePerm(res, req.user, 'news:manage')) return;
       const id = decodeURIComponent(path.replace(/\/+$/, '').split('/')[3]);
       try {
         removeNews(id);
         auditEvent(req, 'delete', 'news', id);
         return send(res, 200, { ok: true });
       } catch (e) {
         log.error('news delete failed:', e.message);
         return send(res, e.message === 'غير موجود' ? 404 : 400, { error: e.message === 'غير موجود' ? 'غير موجود' : 'تعذر العملية' });
       }
    }

    // ---- Audit log (admin) ----
    if (req.method === 'GET' && path === '/api/audit') {
      if (!requirePerm(res, req.user, 'system:view')) return;
      return send(res, 200, { entries: listAudit(Number(url.searchParams.get('limit')) || 500) });
    }

    // ---- Missing-data dashboard (admin, editor) ----
    if (req.method === 'GET' && path === '/api/projects/missing') {
      if (!requirePerm(res, req.user, 'projects:view')) return;
      const rows = getAll(scopeOf(req.user));
      const summary = { progress: 0, beneficiaries: 0, updatedAt: 0 };
      const items = [];
      for (const p of rows) {
        const issues = [];
        if (Number(p.progress) === 0) issues.push('progress');
        if (Number(p.beneficiaries) === 0) issues.push('beneficiaries');
        if (!p.updatedAt) issues.push('updatedAt');
        for (const i of issues) summary[i]++;
        if (issues.length) items.push({ id: p.id, name: p.name, issues });
      }
      return send(res, 200, { total: rows.length, count: items.length, summary, items });
    }

    // ---- Sessions management (admin) ----
    if (req.method === 'GET' && path === '/api/auth/sessions') {
      if (!requirePerm(res, req.user, 'system:view')) return;
      return send(res, 200, { sessions: listSessions(db, '') });
    }
    if (req.method === 'DELETE' && path.startsWith('/api/auth/sessions/')) {
      if (!requirePerm(res, req.user, 'system:view')) return;
      const id = decodeURIComponent(path.replace(/\/+$/, '').split('/').pop());
      const changes = deleteSession(db, id, '');
      if (changes) auditEvent(req, 'revoke', 'session', id);
      return send(res, 200, { ok: changes > 0 });
    }

    // ---- API docs (OpenAPI) ----
    if (req.method === 'GET' && path === '/api/openapi.json') {
      try {
        const raw = readFileSync(join(__dirname, 'openapi.json'), 'utf8');
        return send(res, 200, JSON.parse(raw));
      } catch {
        return send(res, 404, { error: 'غير موجود' });
      }
    }
    if (req.method === 'GET' && path === '/api/docs') {
      const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
        <title>وثائق واجهة بوابة أبين</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:32px}
        .wrap{max-width:820px;margin:auto}.card{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;margin:12px 0}
        h1{color:#047857}h2{color:#0f172a;font-size:15px;margin:0 0 6px}
        code{background:#ecfdf5;color:#065f46;padding:2px 6px;border-radius:6px}
        a{color:#059669}pre{background:#0f172a;color:#e2e8f0;padding:14px;border-radius:12px;overflow:auto}</style></head>
        <body><div class="wrap"><h1>وثائق واجهة برمجة بوابة أبين</h1>
        <div class="card"><h2>/api/openapi.json</h2><p>مواصفة OpenAPI 3.0 الكاملة بصيغة JSON.</p>
        <p><a href="/api/openapi.json">عرض المواصفة</a> — يمكن استيرادها في Swagger UI / Postman / ReDoc.</p></div>
        <div class="card"><h2>المصادقة</h2><p>الجلسات عبر كوكي <code>sid</code> (HttpOnly)، وطلبات التعديل تتطلب ترويسة <code>x-csrf-token</code> مطابقة لكوكي <code>csrf</code>.</p></div>
        <div class="card"><h2>أمثلة</h2>
        <pre>GET  /api/projects\nPOST /api/auth/login  { "username": "...", "password": "..." }\nGET  /api/projects/missing\nGET  /api/auth/sessions\nGET  /api/audit</pre></div>
        </div></body></html>`;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    }

    // ---- AI Advisor ----
    if (req.method === 'POST' && path === '/api/advisor') {
      if (!req.user) return send(res, 401, { error: 'يجب تسجيل الدخول لاستخدام المستشار الذكي' });
      const body = await readBody(req);
      const userMessage = (body.message || '').trim();
      if (!userMessage) return send(res, 400, { error: 'الرسالة مطلوبة' });
      if (userMessage.length > 4000) return send(res, 400, { error: 'الرسالة طويلة جداً (الحد الأقصى 4000 حرف)' });
      const history = Array.isArray(body.history) ? body.history.slice(-20) : [];
      const result = await handleAdvisorMessage(db, userMessage, history);
      if (result.error) return send(res, 502, { error: result.error });
      return send(res, 200, { reply: result.reply });
    }

    if (req.method === 'GET' && !path.startsWith('/api/')) {
      return serveSpa(res, path);
    }
    return send(res, 404, { error: 'not found' });
  } catch (e) {
    log.error('unhandled error:', e.message);
    return send(res, 500, { error: 'حدث خطأ داخلي، يرجى المحاولة لاحقاً' });
  }
});

if (!SKIP_SEED) {
  seedIfEmpty();
  migrateProjects(db);
  seedNewsIfEmpty();
}

if (!DISABLE_BACKUP_SCHEDULER) {
  const BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
  setInterval(() => {
    try {
      runAllBackups(db);
      log.info('Scheduled backup completed.');
    } catch (e) {
      log.error('Scheduled backup failed:', e.message);
    }
  }, BACKUP_INTERVAL_MS).unref?.();
}

if (!NO_LISTEN) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Abyan API listening on http://0.0.0.0:${PORT} (LAN ready)`);
  });
}

let isShuttingDown = false;
function gracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  log.info(`${signal} received, shutting down gracefully...`);
  server.close(() => {
    try { db.close(); } catch { /* already closed */ }
    log.info('Server shut down cleanly.');
    process.exit(0);
  });
  setTimeout(() => {
    log.warn('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000).unref?.();
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export { server, db };
