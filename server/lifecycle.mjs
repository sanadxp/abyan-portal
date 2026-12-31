// دورة حياة المشروع: الحالات العشر، المراحل السبع، سجل الإجراءات،
// سجل التعهدات، مصفوفة المواءمة، مؤشرات اكتمال البيانات، والتقرير الشهري الموحّد.
// معتمدة من الفصول 6 و7 و8 و10 من «دليل منصة بوابة أبين للتنمية» (2026).

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { scopeWhere } from './rbac.mjs';
import { log } from './logger.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const PROJECT_STATUSES = [
  'مسودة',
  'بانتظار المراجعة',
  'قيد المراجعة القطاعية',
  'قيد المراجعة التخطيطية',
  'بانتظار الاعتماد',
  'معتمد',
  'قيد التنفيذ',
  'متعثر',
  'مكتمل',
  'مغلق / ملغى',
];

export const PROJECT_PRIORITIES = ['طارئ', 'متوسط', 'منخفض'];
export const PROJECT_PILLARS = ['FSL', 'INFRA', 'WASH', 'HUMAN', 'SOCIAL', 'GOV'];
export const PROJECT_DISTRICTS = [
  'زنجبار', 'خنفر', 'لودر', 'مودية', 'المحفد', 'أحور',
  'الوضيع', 'رصد', 'سرار', 'سباح', 'جيشان', 'كل المديريات',
];

export const CLOSURE_TYPES = ['مغلق', 'ملغى'];

export const STAGES = [
  { key: 'register', order: 1, label: 'تسجيل الاحتياج', owner: 'المديرية أو المكتب التنفيذي' },
  { key: 'sector_review', order: 2, label: 'المراجعة القطاعية', owner: 'مسؤول القطاع المختص' },
  { key: 'planning_review', order: 3, label: 'المراجعة التخطيطية', owner: 'مكتب التخطيط والتعاون الدولي' },
  { key: 'admin_review', order: 4, label: 'المراجعة الإدارية والنظامية', owner: 'الإدارة المالية والإدارية' },
  { key: 'approval', order: 5, label: 'الاعتماد', owner: 'المحافظ' },
  { key: 'implementation', order: 6, label: 'التنفيذ والمتابعة', owner: 'الجهة المنفذة ومكتب التخطيط' },
  { key: 'closure', order: 7, label: 'الإغلاق والتقييم', owner: 'مكتب التخطيط والتعاون الدولي' },
];

export const STAGE_BY_KEY = new Map(STAGES.map((s) => [s.key, s]));

export const STATUS_TO_STAGE = {
  'مسودة': 'register',
  'بانتظار المراجعة': 'register',
  'قيد المراجعة القطاعية': 'sector_review',
  'قيد المراجعة التخطيطية': 'planning_review',
  'بانتظار الاعتماد': 'approval',
  'معتمد': 'implementation',
  'قيد التنفيذ': 'implementation',
  'متعثر': 'implementation',
  'مكتمل': 'closure',
  'مغلق / ملغى': 'closure',
};

export const LEGACY_STATUS_MAP = {
  'متعثر': 'متعثر',
  'قيد التنفيذ': 'قيد التنفيذ',
  'مكتمل': 'مكتمل',
  'دراسة مكتملة': 'بانتظار الاعتماد',
  'بحاجة لدراسة': 'قيد المراجعة القطاعية',
  'قيمة تقديرية': 'قيد المراجعة التخطيطية',
};

export const TRANSITION_RULES = {
  'مسودة': { perm: 'projects:progress', label: 'إرجاع إلى المسودة' },
  'بانتظار المراجعة': { perm: 'projects:create', label: 'إرسال الطلب' },
  'قيد المراجعة القطاعية': { perm: 'projects:review', label: 'استلام للمراجعة القطاعية' },
  'قيد المراجعة التخطيطية': { perm: 'projects:review', label: 'إحالة إلى المراجعة التخطيطية' },
  'بانتظار الاعتماد': { perm: 'projects:review', label: 'إحالة إلى الاعتماد' },
  'معتمد': { perm: 'projects:review', label: 'اعتماد', noteRequired: true, fields: ['executor', 'planned_start'] },
  'قيد التنفيذ': { perm: 'projects:progress', label: 'بدء التنفيذ' },
  'متعثر': { perm: 'projects:progress', label: 'الإبلاغ عن تعثر', noteRequired: true },
  'مكتمل': { perm: 'projects:progress', label: 'إنجاز المشروع', fields: ['actual_beneficiaries'] },
  'مغلق / ملغى': { perm: 'projects:review', label: 'إغلاق / إلغاء', noteRequired: true, fields: ['closure_type'] },
};

export const stageOf = (status, stage) => {
  if (stage && STAGE_BY_KEY.has(stage)) return stage;
  return STATUS_TO_STAGE[status] || 'register';
};

export function refCodeAllocator(db) {
  const year = new Date().getFullYear();
  const prefix = `ABY-${year}-`;
  const used = new Set(
    db.prepare('SELECT ref_code FROM projects WHERE ref_code LIKE ?').all(prefix + '%').map((r) => r.ref_code),
  );
  let seq = used.size;
  return (district) => {
    const safe = (district || 'عام').replace(/[^\u0600-\u06FFa-zA-Z]/g, '').slice(0, 12) || 'ALL';
    let candidate;
    do {
      seq++;
      candidate = `${prefix}${safe}-${String(seq).padStart(4, '0')}`;
    } while (used.has(candidate));
    used.add(candidate);
    return candidate;
  };
}

export const nextRefCode = (db, district) => refCodeAllocator(db)(district);

// ── الجداول ────────────────────────────────────────────────────────────────

const PROJECT_COLUMNS = [
  'ref_code', 'stage', 'executor', 'planned_start', 'planned_end',
  'approval_note', 'approval_by', 'approval_at',
  'closure_type', 'closure_note', 'actual_beneficiaries', 'last_action_at', 'legacy_status',
];

export function initLifecycleTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS project_actions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      actor TEXT,
      actor_role TEXT,
      action TEXT,
      from_status TEXT,
      to_status TEXT,
      from_stage TEXT,
      to_stage TEXT,
      note TEXT,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS partners (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT,
      type_label TEXT,
      sectors TEXT,
      districts TEXT,
      contact TEXT,
      address TEXT,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS commitments (
      id TEXT PRIMARY KEY,
      partner_id TEXT,
      partner_name TEXT,
      contact TEXT,
      project_id TEXT,
      district TEXT,
      sector TEXT,
      pillar TEXT,
      milestones TEXT,
      status TEXT,
      notes TEXT,
      created_by TEXT,
      created_at TEXT,
      updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS monthly_reports (
      id TEXT PRIMARY KEY,
      year INTEGER,
      month INTEGER,
      title TEXT,
      status TEXT,
      snapshot TEXT,
      generated_by TEXT,
      generated_at TEXT,
      published_at TEXT
    );
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_actions_project ON project_actions(project_id);
    CREATE INDEX IF NOT EXISTS idx_actions_created ON project_actions(created_at);
    CREATE INDEX IF NOT EXISTS idx_commitments_partner ON commitments(partner_id);
    CREATE INDEX IF NOT EXISTS idx_commitments_status ON commitments(status);
  `);

  const partnerCount = db.prepare('SELECT COUNT(*) AS c FROM partners').get().c;
  if (partnerCount === 0) {
    const path = join(__dirname, '..', 'src', 'data', 'organizations.json');
    let raw = { un: [], intl: [] };
    try {
      raw = JSON.parse(readFileSync(path, 'utf8'));
    } catch (e) {
      log.warn('lifecycle: organizations seed unreadable', { error: e.message });
    }
    const insert = db.prepare(
      'INSERT INTO partners (id,name,type,type_label,sectors,districts,contact,address,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    );
    const now = new Date().toISOString();
    for (const o of [...(raw.un || []), ...(raw.intl || [])]) {
      insert.run(o.id, o.name, o.type, o.typeLabel || '', o.sectors || '', o.districts || '', o.email || '', o.address || '', now);
    }
  }
}

// تحديث مخطط جدول المشاريع وتحويل الحالات القديمة إلى حالات دورة الحياة.
export function migrateProjects(db) {
  const existing = new Set(
    db.prepare("PRAGMA table_info(projects)").all().map((r) => r.name),
  );
  const adds = {
    ref_code: 'TEXT',
    stage: 'TEXT',
    executor: 'TEXT',
    planned_start: 'TEXT',
    planned_end: 'TEXT',
    approval_note: 'TEXT',
    approval_by: 'TEXT',
    approval_at: 'TEXT',
    closure_type: 'TEXT',
    closure_note: 'TEXT',
    actual_beneficiaries: 'INTEGER',
    last_action_at: 'TEXT',
    legacy_status: 'TEXT',
  };
  for (const [col, type] of Object.entries(adds)) {
    if (!existing.has(col)) {
      db.exec(`ALTER TABLE projects ADD COLUMN ${col} ${type}`);
    }
  }

  const rows = db.prepare('SELECT id, status, updatedAt, ref_code, stage, legacy_status, district FROM projects ORDER BY rowid').all();
  const upd = db.prepare('UPDATE projects SET status=?, stage=?, ref_code=?, last_action_at=?, legacy_status=? WHERE id=?');
  const assignRef = refCodeAllocator(db);
  let changed = 0;
  for (const r of rows) {
    const isLegacy = Object.prototype.hasOwnProperty.call(LEGACY_STATUS_MAP, r.status);
    const target = LEGACY_STATUS_MAP[r.status] || (PROJECT_STATUSES.includes(r.status) ? r.status : 'مسودة');
    const legacy = r.legacy_status || (isLegacy ? r.status : null);
    if (target === r.status && r.stage && r.ref_code && legacy === (r.legacy_status || null)) continue;
    const stage = stageOf(target, r.stage);
    const ref = r.ref_code || assignRef(r.district);
    upd.run(target, stage, ref, r.updatedAt || null, legacy, r.id);
    changed++;
  }
  if (changed) log.info('lifecycle: migrated project statuses', { changed });
}

// ── سجل الإجراءات ─────────────────────────────────────────────────────────

export function logAction(db, a) {
  db.prepare(
    `INSERT INTO project_actions
     (id,project_id,actor,actor_role,action,from_status,to_status,from_stage,to_stage,note,created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    'act-' + randomBytes(8).toString('hex'),
    a.project_id,
    a.actor || 'anonymous',
    a.actor_role || '',
    a.action || 'note',
    a.from_status || null,
    a.to_status || null,
    a.from_stage || null,
    a.to_stage || null,
    a.note || '',
    a.created_at || new Date().toISOString(),
  );
}

export function listActions(db, projectId, limit = 200) {
  return db.prepare(
    'SELECT * FROM project_actions WHERE project_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?',
  ).all(projectId, limit);
}

export function listAllActions(db, limit = 200) {
  return db.prepare(
    `SELECT a.*, p.name AS project_name FROM project_actions a
     LEFT JOIN projects p ON p.id = a.project_id
     ORDER BY a.created_at DESC, a.rowid DESC LIMIT ?`,
  ).all(limit);
}

// ── مؤشرات اكتمال البيانات لكل مديرية (المادّة 8.2) ───────────────────────

export function computeDataQuality(db, scope) {
  const { clause, params } = scopeWhere(scope, 'p');
  const rows = db.prepare(`SELECT * FROM projects p WHERE 1=1 ${clause}`).all(...params);
  const byDistrict = new Map();
  for (const d of PROJECT_DISTRICTS.filter((x) => x !== 'كل المديريات')) {
    byDistrict.set(d, {
      district: d, total: 0, missingProgress: 0, missingBeneficiaries: 0,
      missingUpdatedAt: 0, missingExecutor: 0, missingDates: 0, filled: 0, fields: 0,
    });
  }
  const other = { district: 'أخرى', total: 0, missingProgress: 0, missingBeneficiaries: 0, missingUpdatedAt: 0, missingExecutor: 0, missingDates: 0, filled: 0, fields: 0 };
  for (const p of rows) {
    const rec = byDistrict.get(p.district) || other;
    rec.total++;
    const checks = [
      Number(p.progress) > 0,
      Number(p.beneficiaries) > 0,
      !!p.updatedAt,
      !!(p.executor || p.agency),
      !!(p.planned_start || p.planned_end),
    ];
    if (!checks[0]) rec.missingProgress++;
    if (!checks[1]) rec.missingBeneficiaries++;
    if (!checks[2]) rec.missingUpdatedAt++;
    if (!checks[3]) rec.missingExecutor++;
    if (!checks[4]) rec.missingDates++;
    rec.filled += checks.filter(Boolean).length;
    rec.fields += checks.length;
  }
  const arr = [...byDistrict.values()];
  if (other.total) arr.push(other);
  return arr
    .map((r) => ({
      ...r,
      completeness: r.fields ? Math.round((r.filled / r.fields) * 100) : 0,
    }))
    .sort((a, b) => b.completeness - a.completeness);
}

// ── مصفوفة المواءمة بين الاحتياجات والشركاء (المادّة 10.3) ─────────────────

export function buildMatchingMatrix(db, scope) {
  const { clause, params } = scopeWhere(scope, 'p');
  const needs = db.prepare(
    `SELECT p.district, p.pillar, p.sector, p.status, COUNT(*) AS count, SUM(p.cost) AS cost
     FROM projects p WHERE 1=1 ${clause}
     GROUP BY p.district, p.pillar`,
  ).all(...params);
  const commitments = db.prepare('SELECT district, pillar, sector, status FROM commitments').all();

  const matrix = new Map();
  const ensure = (district, pillar) => {
    const key = `${district}||${pillar}`;
    if (!matrix.has(key)) {
      matrix.set(key, { district, pillar, needs: 0, needsCost: 0, approved: 0, inProgress: 0, stalled: 0, commitments: 0, activeCommitments: 0, gap: 0 });
    }
    return matrix.get(key);
  };
  for (const n of needs) {
    const rec = ensure(n.district, n.pillar);
    rec.needs += Number(n.count) || 0;
    rec.needsCost += Number(n.cost) || 0;
    if (n.status === 'معتمد') rec.approved += Number(n.count) || 0;
    else if (n.status === 'قيد التنفيذ') rec.inProgress += Number(n.count) || 0;
    else if (n.status === 'متعثر') rec.stalled += Number(n.count) || 0;
  }
  for (const c of commitments) {
    const rec = ensure(c.district, c.pillar || '');
    rec.commitments++;
    if (c.status === 'نشط' || c.status === 'قيد التنفيذ') rec.activeCommitments++;
  }
  const rows = [...matrix.values()].map((r) => ({
    ...r,
    gap: Math.max(0, r.needs - r.activeCommitments),
    coverage: r.needs ? Math.min(100, Math.round((r.activeCommitments / r.needs) * 100)) : 0,
  }));
  return rows.sort((a, b) => b.needs - a.needs || a.district.localeCompare(b.district, 'ar'));
}

// ── التقرير الشهري الموحّد (المادّة 7.11) ──────────────────────────────────

export function buildMonthlyReport(db, year, month, scope) {
  const { clause, params } = scopeWhere(scope, 'p');
  const rows = db.prepare(`SELECT * FROM projects p WHERE 1=1 ${clause}`).all(...params);
  const prefix = `${year}-${String(month).padStart(2, '0')}`;

  const byStatus = {};
  for (const s of PROJECT_STATUSES) byStatus[s] = 0;
  const byPillar = {};
  for (const pl of PROJECT_PILLARS) byPillar[pl] = { count: 0, cost: 0 };
  const byDistrict = {};
  let totalCost = 0;
  let totalBen = 0;
  let updatedThisMonth = 0;
  let urgent = 0;
  for (const p of rows) {
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
    const pl = PROJECT_PILLARS.includes(p.pillar) ? p.pillar : 'GOV';
    byPillar[pl].count++;
    byPillar[pl].cost += Number(p.cost) || 0;
    const d = p.district || 'أخرى';
    byDistrict[d] = byDistrict[d] || { count: 0, cost: 0, stalled: 0 };
    byDistrict[d].count++;
    byDistrict[d].cost += Number(p.cost) || 0;
    if (p.status === 'متعثر') byDistrict[d].stalled++;
    totalCost += Number(p.cost) || 0;
    totalBen += Number(p.beneficiaries) || 0;
    if ((p.updatedAt || '').startsWith(prefix)) updatedThisMonth++;
    if (p.priority === 'طارئ') urgent++;
  }

  const actions = db.prepare(
    `SELECT action, COUNT(*) AS c FROM project_actions
     WHERE created_at LIKE ? GROUP BY action`,
  ).all(prefix + '%');

  const transitions = db.prepare(
    `SELECT to_status, COUNT(*) AS c FROM project_actions
     WHERE action = 'transition' AND created_at LIKE ? GROUP BY to_status`,
  ).all(prefix + '%');

  const stalled = Object.entries(byStatus).find(([k]) => k === 'متعثر')?.[1] || 0;
  const approved = byStatus['معتمد'] || 0;
  const completed = byStatus['مكتمل'] || 0;

  const highlights = [
    `إجمالي الاحتياجات المسجلة: ${rows.length}، منها ${updatedThisMonth} أُحدِثت خلال الشهر.`,
    `حالة الاعتماد: ${approved} مشروع معتمد، و${byStatus['بانتظار الاعتماد'] || 0} بانتظار الاعتماد.`,
    `حالة التنفيذ: ${byStatus['قيد التنفيذ'] || 0} قيد التنفيذ، و${stalled} متعثر، و${completed} مكتمل.`,
    `الأولويات الطارئة: ${urgent} مشروع.`,
    `إجمالي التكلفة التقديرية: $${totalCost.toLocaleString('en-US')}، وإجمالي المستفيدين: ${totalBen.toLocaleString('en-US')}.`,
  ];

  return {
    year,
    month,
    title: `التقرير الشهري الموحّد — ${month}/${year}`,
    period: prefix,
    generated_at: new Date().toISOString(),
    totals: {
      projects: rows.length,
      updatedThisMonth,
      totalCost,
      totalBeneficiaries: totalBen,
      urgent,
      approved,
      completed,
      stalled,
    },
    byStatus,
    byPillar,
    byDistrict,
    actions: actions.map((a) => ({ action: a.action, count: a.c })),
    transitions: transitions.map((t) => ({ status: t.to_status, count: t.c })),
    highlights,
  };
}

export function listMonthlyReports(db) {
  return db.prepare('SELECT id,year,month,title,status,generated_by,generated_at,published_at FROM monthly_reports ORDER BY year DESC, month DESC').all();
}

export function getMonthlyReport(db, id) {
  const r = db.prepare('SELECT * FROM monthly_reports WHERE id = ?').get(id);
  if (!r) return null;
  return { ...r, snapshot: safeParse(r.snapshot) };
}

export function safeParse(raw) {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

// ── مسار المواطن: رمز مرجعي فريد، مهلة معالجة، ونشر الردود (المادّة 8.5) ───

export const CITIZEN_SLA_DAYS = 14;

export function makeRef(prefix) {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  return `${prefix}-${stamp}-${randomBytes(2).toString('hex').toUpperCase()}`;
}

export function defaultDueDate(days = CITIZEN_SLA_DAYS) {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

// قائمة الشكاوى/المقترحات ضمن نطاق المستخدم مع حالة المهلة.
export function listCitizenRequests(db, table, scope) {
  if (!['complaints', 'proposals'].includes(table)) return [];
  const params = [];
  let q = `SELECT * FROM ${table} WHERE 1=1`;
  if (scope?.districts?.length) {
    q += ' AND district IN (' + scope.districts.map(() => '?').join(',') + ')';
    params.push(...scope.districts);
  }
  if (scope?.sectors?.length) {
    q += ' AND sector IN (' + scope.sectors.map(() => '?').join(',') + ')';
    params.push(...scope.sectors);
  }
  q += ' ORDER BY created_at DESC';
  const today = new Date().toISOString().slice(0, 10);
  return db.prepare(q).all(...params).map((r) => {
    const closed = ['مغلق', 'منتهي', 'مكتمل'].includes(r.status);
    const overdue = !closed && r.due_date && r.due_date < today;
    return {
      ...r,
      published: Number(r.published || 0),
      overdue,
      days_left: r.due_date ? Math.ceil((new Date(r.due_date).getTime() - Date.now()) / 86400000) : null,
    };
  });
}

// الردود الرسمية المنشورة للمواطنين (قراءة عامة دون بيانات شخصية).
export function listPublishedResponses(db, table, limit = 100) {
  if (!['complaints', 'proposals'].includes(table)) return [];
  const isProposals = table === 'proposals';
  return db.prepare(
    `SELECT id, ref_code, district, sector, ${isProposals ? "'' AS category" : 'category'}, description,
            ${isProposals ? 'title' : "'' AS title"},
            response, status, created_at, updated_at, response_published_at
     FROM ${table}
     WHERE published = 1 AND COALESCE(response,'') <> ''
     ORDER BY response_published_at DESC, updated_at DESC LIMIT ?`,
  ).all(limit);
}

// تتبع عام لطلب مواطن عبر الرمز المرجعي (بيانات محدودة دون معلومات الاتصال).
export function trackCitizenRequest(db, refCode) {
  const code = String(refCode || '').trim().toUpperCase();
  if (!code) return null;
  for (const table of ['complaints', 'proposals']) {
    const row = db.prepare(`SELECT * FROM ${table} WHERE upper(ref_code) = ?`).get(code);
    if (row) {
      const closed = ['مغلق', 'منتهي', 'مكتمل'].includes(row.status);
      const overdue = !closed && row.due_date && row.due_date < new Date().toISOString().slice(0, 10);
      return {
        type: table === 'complaints' ? 'شكوى' : 'مقترح',
        table,
        ref_code: row.ref_code,
        title: table === 'proposals' ? row.title : '',
        district: row.district,
        sector: row.sector,
        status: row.status,
        due_date: row.due_date || null,
        overdue,
        response: Number(row.published || 0) === 1 ? row.response : '',
        response_published_at: Number(row.published || 0) === 1 ? row.response_published_at : null,
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    }
  }
  return null;
}
