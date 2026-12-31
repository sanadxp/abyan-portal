// Client-side mirror of server RBAC catalog (server/rbac.mjs).
export const PUBLIC_PERMS = [
  'projects:view',
  'news:view',
  'publications:view',
  'analytics:view',
  'reports:view',
  'partners:view',
];

export const ALL_DISTRICTS_SENTINEL = 'كل المديريات';

export interface PermissionDef {
  key: string;
  label: string;
  group: string;
}

// 22 صلاحية تشغيلية على ست مجموعات — مطابقة للخادم (server/rbac.mjs).
export const PERMISSIONS: PermissionDef[] = [
  { key: 'projects:view', label: 'عرض المشاريع والاحتياجات', group: 'المشاريع' },
  { key: 'projects:create', label: 'تسجيل احتياج جديد', group: 'المشاريع' },
  { key: 'projects:update', label: 'تعديل بيانات المشروع', group: 'المشاريع' },
  { key: 'projects:progress', label: 'تحديث الإنجاز والمتابعة', group: 'المشاريع' },
  { key: 'projects:review', label: 'المراجعة القطاعية والتخطيطية', group: 'المشاريع' },
  { key: 'news:view', label: 'عرض المستجدات', group: 'المحتوى' },
  { key: 'news:manage', label: 'نشر المستجدات', group: 'المحتوى' },
  { key: 'publications:view', label: 'عرض الإصدارات', group: 'المحتوى' },
  { key: 'publications:manage', label: 'إدارة الإصدارات', group: 'المحتوى' },
  { key: 'analytics:view', label: 'عرض لوحة القيادة والتحليلات', group: 'التحليلات والتقارير' },
  { key: 'reports:view', label: 'عرض التقارير', group: 'التحليلات والتقارير' },
  { key: 'complaints:view', label: 'عرض الشكاوى', group: 'المشاركة المجتمعية' },
  { key: 'complaints:respond', label: 'الرد على الشكاوى', group: 'المشاركة المجتمعية' },
  { key: 'proposals:view', label: 'عرض المقترحات', group: 'المشاركة المجتمعية' },
  { key: 'proposals:respond', label: 'الرد على المقترحات', group: 'المشاركة المجتمعية' },
  { key: 'partners:view', label: 'عرض الشركاء والتعهدات', group: 'الشراكات' },
  { key: 'commitments:manage', label: 'تسجيل ومتابعة التعهدات', group: 'الشراكات' },
  { key: 'documents:view', label: 'عرض مستندات المشاريع', group: 'الإدارة' },
  { key: 'documents:manage', label: 'إدارة مستندات المشاريع', group: 'الإدارة' },
  { key: 'users:manage', label: 'إدارة المستخدمين والحسابات', group: 'الإدارة' },
  { key: 'roles:manage', label: 'تعريف الأدوار والصلاحيات', group: 'الإدارة' },
  { key: 'system:view', label: 'صحة المنصة والمدقق والجلسات', group: 'الإدارة' },
];

export const PERMISSION_GROUPS: { group: string; items: PermissionDef[] }[] = (() => {
  const map = new Map<string, PermissionDef[]>();
  for (const p of PERMISSIONS) {
    if (!map.has(p.group)) map.set(p.group, []);
    map.get(p.group)!.push(p);
  }
  return [...map.entries()].map(([group, items]) => ({ group, items }));
})();

// أسماء الأدوار الأدبية الثمانية كما في المادّة 6.1 من دليل الاستخدام.
export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'المسؤول الأعلى',
  admin: 'مدير النظام',
  content_editor: 'محرر المحتوى والإصدارات',
  governorate_coordinator: 'المنسق الحكومي',
  local_authority: 'السلطة المحلية بالمديرية',
  planning_officer: 'ضابط التخطيط والقطاع',
  donor: 'الجهة المانحة',
  viewer: 'المستعرض العام',
};

export interface Scope {
  districts: string[];
  sectors: string[];
}

export const emptyScope = (): Scope => ({ districts: [], sectors: [] });

export function inScope(scope: Scope | undefined, project: { district?: string; sector?: string; pillar?: string }): boolean {
  if (!scope) return true;
  const rawD = scope.districts || [];
  const s = scope.sectors || [];
  if (rawD.includes(ALL_DISTRICTS_SENTINEL)) return true;
  const d = rawD.filter((x) => x !== ALL_DISTRICTS_SENTINEL);
  if (!d.length && !s.length) return true;
  if (d.length && !d.includes(project.district || '')) return false;
  if (s.length) {
    const ok = s.some((x) => (['FSL', 'INFRA', 'WASH', 'HUMAN', 'SOCIAL', 'GOV'].includes(x) ? x === project.pillar : x === project.sector));
    if (!ok) return false;
  }
  return true;
}
