// دورة حياة المشروع — المراحل السبع والحالات العشر وآلية الانتقال.
// معتمدة من الفصل السابع من «دليل منصة بوابة أبين للتنمية» (2026).

import { STATUS_LIST } from './meta';
import type { ProjectStatus } from './meta';

export type StageKey =
  | 'register'
  | 'sector_review'
  | 'planning_review'
  | 'admin_review'
  | 'approval'
  | 'implementation'
  | 'closure';

export interface StageDef {
  key: StageKey;
  order: number;
  label: string;
  goal: string;
  owner: string;
  statuses: ProjectStatus[];
}

// المراحل السبع بترتيب دورة الحياة.
export const STAGES: StageDef[] = [
  {
    key: 'register',
    order: 1,
    label: 'تسجيل الاحتياج',
    goal: 'تحويل الحاجة الميدانية إلى طلب مكتمل ومبرّر، بتحديد الفئات المستفيدة والمديرية والقطاع والركيزة.',
    owner: 'المديرية أو المكتب التنفيذي',
    statuses: ['مسودة', 'بانتظار المراجعة'],
  },
  {
    key: 'sector_review',
    order: 2,
    label: 'المراجعة القطاعية',
    goal: 'التحقق من دخول الاحتياج ضمن اختصاص القطاع، وكفاية التقييم الفني، ومطابقته للمشاريع القائمة لتفادي الازدواجية.',
    owner: 'مسؤول القطاع المختص',
    statuses: ['قيد المراجعة القطاعية'],
  },
  {
    key: 'planning_review',
    order: 3,
    label: 'المراجعة التخطيطية',
    goal: 'قياس انسجام الاحتياج مع الخطة الاستراتيجية وأولوياته، وتحديد موقعه في خريطة التغطية، وترتيبه بين الاحتياجات.',
    owner: 'مكتب التخطيط والتعاون الدولي',
    statuses: ['قيد المراجعة التخطيطية'],
  },
  {
    key: 'admin_review',
    order: 4,
    label: 'المراجعة الإدارية والنظامية',
    goal: 'التحقق من اكتمال الملف وتوافقه مع الإجراءات الإدارية المعتمدة، واختصاص الجهة المنفذة المقترحة.',
    owner: 'الإدارة المالية والإدارية',
    statuses: [],
  },
  {
    key: 'approval',
    order: 5,
    label: 'الاعتماد',
    goal: 'اتخاذ القرار الرسمي بعد اكتمال المراجعات، وتحديد الجهة المنفذة ومهلة البدء.',
    owner: 'المحافظ',
    statuses: ['بانتظار الاعتماد'],
  },
  {
    key: 'implementation',
    order: 6,
    label: 'التنفيذ والمتابعة',
    goal: 'تحويل القرار المعتمد إلى إنجاز ميداني، ومتابعته دورياً، وكشف التعثر مبكراً ومعالجته.',
    owner: 'الجهة المنفذة ومكتب التخطيط',
    statuses: ['معتمد', 'قيد التنفيذ', 'متعثر'],
  },
  {
    key: 'closure',
    order: 7,
    label: 'الإغلاق والتقييم',
    goal: 'إغلاق الاحتياج رسمياً بعد التسليم، وقياس أثره بالمؤشرات المعتمدة، واستخلاص الدروس.',
    owner: 'مكتب التخطيط والتعاون الدولي',
    statuses: ['مكتمل', 'مغلق / ملغى'],
  },
];

export const STAGE_BY_KEY = new Map(STAGES.map((s) => [s.key, s]));

export const STATUS_TO_STAGE: Record<ProjectStatus, StageKey> = {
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

export const STAGE_LABEL: Record<StageKey, string> = Object.fromEntries(
  STAGES.map((s) => [s.key, s.label]),
) as Record<StageKey, string>;

export const stageOf = (status?: string, stage?: string): StageKey => {
  if (stage && STAGE_BY_KEY.has(stage as StageKey)) return stage as StageKey;
  if (status && status in STATUS_TO_STAGE) return STATUS_TO_STAGE[status as ProjectStatus];
  return 'register';
};

// تحويل الحالات التشغيلية القديمة إلى حالات دورة الحياة العشر.
export const LEGACY_STATUS_MAP: Record<string, ProjectStatus> = {
  'متعثر': 'متعثر',
  'قيد التنفيذ': 'قيد التنفيذ',
  'مكتمل': 'مكتمل',
  'دراسة مكتملة': 'بانتظار الاعتماد',
  'بحاجة لدراسة': 'قيد المراجعة القطاعية',
  'قيمة تقديرية': 'قيد المراجعة التخطيطية',
};

export const legacyToLifecycle = (status?: string): ProjectStatus => {
  if (!status) return 'مسودة';
  if (LEGACY_STATUS_MAP[status]) return LEGACY_STATUS_MAP[status];
  if ((STATUS_LIST as string[]).includes(status)) return status as ProjectStatus;
  return 'مسودة';
};

export type TransitionKind = 'neutral' | 'review' | 'approve' | 'risk' | 'success' | 'close';

export interface TransitionRule {
  perm: string;
  label: string;
  kind: TransitionKind;
  noteRequired?: boolean;
  fields?: string[];
}

// قواعد الانتقال بين الحالات — التطبيق الوسط: لا يُفرض ترتيب صارم،
// لكن لكل حالة مسؤول صلاحية وحقول مطلوبة عند الإقرار.
export const TRANSITION_RULES: Record<ProjectStatus, TransitionRule> = {
  'مسودة': { perm: 'projects:progress', label: 'إرجاع إلى المسودة', kind: 'neutral' },
  'بانتظار المراجعة': { perm: 'projects:create', label: 'إرسال الطلب', kind: 'neutral' },
  'قيد المراجعة القطاعية': { perm: 'projects:review', label: 'استلام للمراجعة القطاعية', kind: 'review' },
  'قيد المراجعة التخطيطية': { perm: 'projects:review', label: 'إحالة إلى المراجعة التخطيطية', kind: 'review' },
  'بانتظار الاعتماد': { perm: 'projects:review', label: 'إحالة إلى الاعتماد', kind: 'review' },
  'معتمد': {
    perm: 'projects:review',
    label: 'اعتماد',
    kind: 'approve',
    noteRequired: true,
    fields: ['executor', 'planned_start'],
  },
  'قيد التنفيذ': { perm: 'projects:progress', label: 'بدء التنفيذ', kind: 'neutral' },
  'متعثر': { perm: 'projects:progress', label: 'الإبلاغ عن تعثر', kind: 'risk', noteRequired: true },
  'مكتمل': { perm: 'projects:progress', label: 'إنجاز المشروع', kind: 'success', fields: ['actual_beneficiaries'] },
  'مغلق / ملغى': {
    perm: 'projects:review',
    label: 'إغلاق / إلغاء',
    kind: 'close',
    noteRequired: true,
    fields: ['closure_type'],
  },
};

export const ACTION_LABELS: Record<string, string> = {
  create: 'تسجيل احتياج',
  submit: 'إرسال الطلب',
  transition: 'انتقال حالة',
  review: 'مراجعة',
  approve: 'اعتماد',
  progress: 'تحديث إنجاز',
  note: 'ملاحظة إدارية',
  document: 'إرفاق وثيقة',
  close: 'إغلاق',
  import: 'استيراد',
  update: 'تعديل بيانات',
};

export const CLOSURE_TYPES = ['مغلق', 'ملغى'] as const;

// مصفوفة الأدوار عبر المراحل (المادّة 7.10): يقرر / يقود / يشارك / يراجع / يطلع.
export type StageMode = 'يقرر' | 'يقود' | 'يشارك' | 'يراجع' | 'يطلع' | '—';

export interface RoleStageCell {
  role: string;
  roleKey: string;
  modes: Partial<Record<StageKey, StageMode>>;
}

export const STAGE_ROLE_MATRIX: RoleStageCell[] = [
  { role: 'المحافظ', roleKey: 'governor', modes: { approval: 'يقرر' } },
  { role: 'مكتب التخطيط والتعاون الدولي', roleKey: 'planning_officer', modes: { planning_review: 'يقود', sector_review: 'يشارك', approval: 'يشارك', implementation: 'يراجع', closure: 'يقود', admin_review: 'يطلع', register: 'يطلع' } },
  { role: 'القطاعات', roleKey: 'sector', modes: { sector_review: 'يقود', planning_review: 'يطلع', implementation: 'يشارك', register: 'يطلع' } },
  { role: 'المديريات والمكاتب التنفيذية', roleKey: 'local_authority', modes: { register: 'يقود', sector_review: 'يطلع', planning_review: 'يطلع', implementation: 'يشارك', closure: 'يشارك' } },
  { role: 'الجهة المنفذة', roleKey: 'executor', modes: { implementation: 'يقود', closure: 'يشارك' } },
  { role: 'الإدارة المالية والإدارة', roleKey: 'finance', modes: { admin_review: 'يقود', register: 'يطلع' } },
  { role: 'الرقابة الداخلية', roleKey: 'audit', modes: { closure: 'يراجع', implementation: 'يطلع' } },
  { role: 'الشركاء', roleKey: 'donor', modes: { implementation: 'يطلع' } },
  { role: 'المواطنون', roleKey: 'citizen', modes: { register: 'يشارك', closure: 'يطلع' } },
];

export const STATUS_VARIANT: Record<ProjectStatus, string> = {
  'مسودة': 'default',
  'بانتظار المراجعة': 'info',
  'قيد المراجعة القطاعية': 'info',
  'قيد المراجعة التخطيطية': 'info',
  'بانتظار الاعتماد': 'warning',
  'معتمد': 'primary',
  'قيد التنفيذ': 'warning',
  'متعثر': 'danger',
  'مكتمل': 'success',
  'مغلق / ملغى': 'default',
};

export const STATUS_ORDER: Record<ProjectStatus, number> = {
  'مسودة': 0,
  'بانتظار المراجعة': 1,
  'قيد المراجعة القطاعية': 2,
  'قيد المراجعة التخطيطية': 3,
  'بانتظار الاعتماد': 4,
  'معتمد': 5,
  'قيد التنفيذ': 6,
  'متعثر': 7,
  'مكتمل': 8,
  'مغلق / ملغى': 9,
};

// نموذج البطاقة الزمنية لسجل إجراءات المشروع.
export interface ProjectAction {
  id: string;
  project_id: string;
  actor: string;
  actor_role: string;
  action: string;
  from_status: string | null;
  to_status: string | null;
  from_stage: string | null;
  to_stage: string | null;
  note: string;
  created_at: string;
}
