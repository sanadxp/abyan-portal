import { randomBytes } from 'node:crypto';

// RBAC core: permission catalog, role templates, scope logic, and role CRUD.
// Scope dimensions: districts (المديريات) + sectors (القطاعات الفرعية).
// "المرفق = القطاع الفرعي" → no separate facility dimension.

export const PILLAR_IDS = ['FSL', 'INFRA', 'WASH', 'HUMAN', 'SOCIAL', 'GOV'];

// Sentinel that means "all districts" in a user's scope. Treated as global
// by inScope / scopeWhere so a coordinator scoped to it sees everything.
export const ALL_DISTRICTS_SENTINEL = 'كل المديريات';

function expandScopeSentinels(scope) {
  if (!scope) return { districts: [], sectors: [] };
  const d = (scope.districts || []).filter((x) => x && x !== ALL_DISTRICTS_SENTINEL);
  const s = (scope.sectors || []).filter(Boolean);
  const isGlobal = (scope.districts || []).includes(ALL_DISTRICTS_SENTINEL);
  return { districts: d, sectors: s, isGlobal };
}

// Permissions any anonymous visitor (زائر مجهول) is allowed for public browsing.
export const PUBLIC_PERMS = [
  'projects:view',
  'reports:view',
  'analytics:view',
  'news:view',
  'publications:view',
];

export const PERMISSIONS = [
  { key: 'projects:view', label: 'عرض المشاريع', group: 'المشاريع' },
  { key: 'projects:create', label: 'إضافة مشروع', group: 'المشاريع' },
  { key: 'projects:update', label: 'تعديل بيانات المشروع', group: 'المشاريع' },
  { key: 'projects:progress', label: 'تحديث الإنجاز/الحالة فقط', group: 'المشاريع' },
  { key: 'projects:delete', label: 'حذف مشروع', group: 'المشاريع' },
  { key: 'projects:import', label: 'استيراد المشاريع (Excel)', group: 'المشاريع' },
  { key: 'projects:export', label: 'تصدير المشاريع', group: 'المشاريع' },
  { key: 'news:view', label: 'عرض الأخبار', group: 'المحتوى' },
  { key: 'news:manage', label: 'إدارة الأخبار والمستجدات', group: 'المحتوى' },
  { key: 'publications:view', label: 'عرض الإصدارات', group: 'المحتوى' },
  { key: 'publications:manage', label: 'إدارة الإصدارات', group: 'المحتوى' },
  { key: 'reports:view', label: 'عرض التقارير', group: 'التحليلات' },
  { key: 'analytics:view', label: 'عرض التحليلات', group: 'التحليلات' },
  { key: 'complaints:view', label: 'عرض الشكاوي', group: 'المشاركة المجتمعية' },
  { key: 'complaints:respond', label: 'الرد على الشكاوي', group: 'المشاركة المجتمعية' },
  { key: 'proposals:view', label: 'عرض المقترحات', group: 'المشاركة المجتمعية' },
  { key: 'proposals:respond', label: 'الرد على المقترحات', group: 'المشاركة المجتمعية' },
  { key: 'documents:view', label: 'عرض مستندات المشاريع', group: 'المستندات' },
  { key: 'documents:manage', label: 'إدارة مستندات المشاريع', group: 'المستندات' },
  { key: 'users:view', label: 'عرض المستخدمين', group: 'الإدارة' },
  { key: 'users:manage', label: 'إدارة المستخدمين', group: 'الإدارة' },
  { key: 'roles:manage', label: 'تعريف الأدوار والصلاحيات', group: 'الإدارة' },
  { key: 'system:view', label: 'صحة المنصة والمدقق والجلسات', group: 'الإدارة' },
];

export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);

// Role templates (seeded; is_system protects from deletion).
export const ROLE_TEMPLATES = [
  {
    key: 'super_admin',
    name: 'مسؤول النظام',
    description: 'وصول كامل لكل الميزات والإعدادات والتعريفات.',
    permissions: ['*'],
    is_system: 1,
  },
  {
    key: 'admin',
    name: 'مسؤول المنصة',
    description: 'إدارة شاملة لكل الميزات عدا تعريف الأدوار.',
    permissions: [
      'projects:view', 'projects:create', 'projects:update', 'projects:progress',
      'projects:delete', 'projects:import', 'projects:export',
      'news:view', 'news:manage', 'publications:view', 'publications:manage',
      'reports:view', 'analytics:view',
      'complaints:view', 'complaints:respond', 'proposals:view', 'proposals:respond',
      'documents:view', 'documents:manage',
      'users:view', 'users:manage', 'system:view',
    ],
    is_system: 1,
  },
  {
    key: 'content_editor',
    name: 'محرر المحتوى',
    description: 'إدارة الأخبار والمستجدات والإصدارات فقط.',
    permissions: ['news:manage', 'publications:manage', 'projects:view', 'reports:view', 'analytics:view'],
    is_system: 1,
  },
  {
    key: 'governorate_coordinator',
    name: 'منسق مديرية',
    description: 'إضافة/تحديث مشاريع مديريته (ونطاقه) وتصديرها.',
      permissions: [
        'projects:view', 'projects:create', 'projects:update', 'projects:progress',
        'projects:import', 'projects:export', 'documents:view', 'documents:manage',
        'reports:view', 'analytics:view',
      ],
      is_system: 1,
    },
    {
      key: 'local_authority',
      name: 'مسؤول سلطة محلية',
      description: 'الوصول للمشاريع والتقارير والشكاوي والمقترحات ضمن مديريته.',
      permissions: [
        'projects:view', 'reports:view', 'analytics:view', 'documents:view',
        'complaints:view', 'complaints:respond', 'proposals:view', 'proposals:respond',
      ],
      is_system: 1,
    },
  {
    key: 'donor',
    name: 'مانح',
    description: 'اطلاع على التقارير والتحليلات ومستندات المشاريع ضمن القطاع المنسوب.',
    permissions: ['projects:view', 'reports:view', 'analytics:view', 'documents:view'],
    is_system: 1,
  },
  {
    key: 'planning_officer',
    name: 'مسؤول مكتب التخطيط',
    description: 'إضافة/تحديث المشاريع والتقارير ضمن القطاع المنسوب.',
    permissions: [
      'projects:view', 'projects:create', 'projects:update', 'projects:progress',
      'reports:view', 'analytics:view',
    ],
    is_system: 1,
  },
  {
    key: 'viewer',
    name: 'مشاهد',
    description: 'اطلاع عام للزائر المصادَق (نفس صلاحيات الزائر المجهول).',
    permissions: [...PUBLIC_PERMS],
    is_system: 1,
  },
];

function emptyScope() {
  return { districts: [], sectors: [] };
}

export function normalizeScope(raw) {
  const s = raw ? JSON.parse(typeof raw === 'string' ? raw : JSON.stringify(raw)) : emptyScope();
  return {
    districts: Array.isArray(s.districts) ? s.districts : [],
    sectors: Array.isArray(s.sectors) ? s.sectors : [],
  };
}

export function initRBAC(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      key TEXT UNIQUE,
      name TEXT,
      description TEXT,
      permissions TEXT,
      is_system INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE,
      display_name TEXT,
      password_hash TEXT,
      password_salt TEXT,
      role TEXT,
      role_id TEXT,
      scope TEXT,
      perms TEXT,
      active INTEGER DEFAULT 1,
      created_at TEXT,
      updated_at TEXT
    );
  `);
  try {
    db.exec('ALTER TABLE users ADD COLUMN role_id TEXT');
  } catch { /* exists */ }
  try {
    db.exec('ALTER TABLE users ADD COLUMN scope TEXT');
  } catch { /* exists */ }
  try {
    db.exec('ALTER TABLE users ADD COLUMN perms TEXT');
  } catch { /* exists */ }

  const now = new Date().toISOString();
  const upsert = db.prepare(
    'INSERT INTO roles (id,key,name,description,permissions,is_system,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?) ' +
    'ON CONFLICT(key) DO UPDATE SET name=excluded.name, description=excluded.description, permissions=excluded.permissions',
  );
  for (const t of ROLE_TEMPLATES) {
    upsert.run(t.key, t.key, t.name, t.description, JSON.stringify(t.permissions), t.is_system ? 1 : 0, now, now);
  }

  // Migrate legacy text roles → role_id + scope.
  const legacy = db.prepare('SELECT id, role FROM users WHERE role_id IS NULL OR role_id = ?').all('');
  const findRole = db.prepare('SELECT id FROM roles WHERE key = ?');
  const upd = db.prepare('UPDATE users SET role_id = ?, role = ?, scope = ?, perms = NULL WHERE id = ?');
  const map = { admin: 'super_admin', editor: 'content_editor', viewer: 'viewer' };
  for (const u of legacy) {
    const key = map[u.role] || 'viewer';
    const r = findRole.get(key);
    if (r) upd.run(r.id, key, JSON.stringify(emptyScope()), u.id);
  }
}

export function listRoles(db) {
  return db
    .prepare('SELECT id, key, name, description, permissions, is_system FROM roles ORDER BY is_system DESC, name')
    .all()
    .map((r) => ({ ...r, permissions: JSON.parse(r.permissions || '[]'), is_system: !!r.is_system }));
}

export function getRole(db, id) {
  const r = db.prepare('SELECT id, key, name, description, permissions, is_system FROM roles WHERE id = ?').get(id);
  if (!r) return null;
  return { ...r, permissions: JSON.parse(r.permissions || '[]'), is_system: !!r.is_system };
}

export function createRole(db, data) {
  if (!data.name || !data.name.trim()) return { error: 'الاسم مطلوب' };
  const perms = Array.isArray(data.permissions) ? data.permissions.filter((p) => PERMISSION_KEYS.includes(p)) : [];
  const id = 'role-' + randomBytes(6).toString('hex');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO roles (id,key,name,description,permissions,is_system,created_at,updated_at) VALUES (?,?,?,?,?,0,?,?)',
  ).run(id, id, data.name.trim(), data.description || '', JSON.stringify(perms), now, now);
  return { role: getRole(db, id) };
}

export function updateRole(db, id, data) {
  const cur = getRole(db, id);
  if (!cur) return { error: 'غير موجود', status: 404 };
  const name = data.name !== undefined ? data.name : cur.name;
  const description = data.description !== undefined ? data.description : cur.description;
  const permissions = data.permissions !== undefined
    ? data.permissions.filter((p) => PERMISSION_KEYS.includes(p))
    : cur.permissions;
  db.prepare('UPDATE roles SET name=?, description=?, permissions=?, updated_at=? WHERE id=?')
    .run(name, description, JSON.stringify(permissions), new Date().toISOString(), id);
  return { role: getRole(db, id) };
}

export function deleteRole(db, id) {
  const cur = getRole(db, id);
  if (!cur) return { error: 'غير موجود', status: 404 };
  if (cur.is_system) return { error: 'لا يمكن حذف دور النظام', status: 400 };
  const used = db.prepare('SELECT COUNT(*) AS c FROM users WHERE role_id = ?').get(id).c;
  if (used > 0) return { error: 'يوجد مستخدمون مرتبطون بهذا الدور، أعد تعيينهم أولاً', status: 400 };
  db.prepare('DELETE FROM roles WHERE id = ?').run(id);
  return { ok: true };
}

// Build a SQL WHERE fragment (prefixed with AND) + params to scope project rows.
export function scopeWhere(scope, alias = 'p') {
  if (!scope || scope.isGlobal) return { clause: '', params: [] };
  const norm = expandScopeSentinels(scope);
  if (norm.isGlobal) return { clause: '', params: [] };
  const d = norm.districts;
  const s = norm.sectors;
  const conds = [];
  const params = [];
  if (d.length) {
    conds.push(`${alias}.district IN (${d.map(() => '?').join(',')})`);
    params.push(...d);
  }
  if (s.length) {
    const sub = [];
    for (const x of s) {
      if (PILLAR_IDS.includes(x)) {
        sub.push(`${alias}.pillar = ?`);
      } else {
        sub.push(`${alias}.sector = ?`);
      }
      params.push(x);
    }
    conds.push(`(${sub.join(' OR ')})`);
  }
  return { clause: conds.length ? ' AND ' + conds.join(' AND ') : '', params };
}

// True if a project is within the user's scope (empty scope = global).
export function inScope(scope, project) {
  if (!scope || scope.isGlobal) return true;
  const norm = expandScopeSentinels(scope);
  if (norm.isGlobal) return true;
  const d = norm.districts;
  const s = norm.sectors;
  if (!d.length && !s.length) return true;
  if (d.length && !d.includes(project.district)) return false;
  if (s.length) {
    const ok = s.some((x) => (PILLAR_IDS.includes(x) ? x === project.pillar : x === project.sector));
    if (!ok) return false;
  }
  return true;
}

// Build the enriched user object (id, role, permissions union, scope) from a users DB row.
export function effectivePermissions(db, userRow) {
  if (!userRow) return { permissions: [], scope: { districts: [], sectors: [] } };
  let base = [];
  if (userRow.role_id) {
    const r = getRole(db, userRow.role_id);
    if (r) base = r.permissions;
  } else if (userRow.role) {
    const r = db.prepare('SELECT permissions FROM roles WHERE key = ?').get(userRow.role);
    if (r) {
      try { base = JSON.parse(r.permissions || '[]'); } catch { base = []; }
    }
  }
  let extra = [];
  if (userRow.perms) {
    try { extra = JSON.parse(userRow.perms); } catch { extra = []; }
  }
  const all = [...new Set([...base, ...extra])];
  if (all.includes('*')) {
    return { permissions: ['*'], scope: scopeOf(userRow) };
  }
  return { permissions: all, scope: scopeOf(userRow) };
}

export function scopeOf(userRow) {
  if (!userRow) return { ...emptyScope(), isGlobal: true };
  try {
    const raw = normalizeScope(userRow.scope);
    const isGlobal = (raw.districts || []).includes(ALL_DISTRICTS_SENTINEL);
    return { districts: raw.districts, sectors: raw.sectors, isGlobal };
  } catch {
    return { ...emptyScope(), isGlobal: true };
  }
}

// True if `actorPerms` contains every permission in `required`.
function hasAllPerms(actorPerms, required) {
  if (!actorPerms.includes('*')) return required.every((p) => actorPerms.includes(p));
  return true;
}

// Prevent privilege escalation: a non-super admin may only grant permissions
// they already hold, and may never grant '*' or the super_admin role.
export function assertCanGrant(actorPerms, targetRoleKey, targetPerms) {
  if (!Array.isArray(targetPerms)) return false;
  if (targetPerms.includes('*')) return actorPerms.includes('*');
  if (targetRoleKey === 'super_admin') return actorPerms.includes('*');
  return hasAllPerms(actorPerms, targetPerms);
}
