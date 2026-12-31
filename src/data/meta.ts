// Auto-generated metadata & taxonomy for the Abyan development portal.
// Derived from abyan_data.xlsx (4 sheets, 1383 projects).
// الحالات والمراحل معتمدة من «دليل منصة بوابة أبين للتنمية» (2026).

export type ProjectSource = 'stalled' | 'completed_study' | 'estimated_value' | 'needs_study' | 'custom';

// الحالات العشر للطلب الواردة في المادّة 7.9 من دليل الاستخدام.
export type ProjectStatus =
  | 'مسودة'
  | 'بانتظار المراجعة'
  | 'قيد المراجعة القطاعية'
  | 'قيد المراجعة التخطيطية'
  | 'بانتظار الاعتماد'
  | 'معتمد'
  | 'قيد التنفيذ'
  | 'متعثر'
  | 'مكتمل'
  | 'مغلق / ملغى';

export type Priority = 'طارئ' | 'متوسط' | 'منخفض';

export interface Project {
  id: string;
  ref_code?: string;
  source: ProjectSource;
  name: string;
  sector: string;
  pillar: string;
  district: string;
  districtRaw: string;
  location: string;
  status: ProjectStatus;
  stage?: string;
  priority: Priority;
  progress: number;
  cost: number;
  beneficiaries: number;
  components: string;
  studyStatus: string;
  agency: string;
  executor?: string;
  notes: string;
  custom: boolean;
  updatedAt?: string;
  last_action_at?: string;
  planned_start?: string;
  planned_end?: string;
  approval_note?: string;
  approval_by?: string;
  approval_at?: string;
  closure_type?: string;
  closure_note?: string;
  actual_beneficiaries?: number;
}

export interface Pillar {
  id: string;
  name: string;
  color: string;
  bg: string;
  border: string;
  icon: string;
}

export const PILLARS: Pillar[] = [
  {
    "id": "FSL",
    "name": "قطاع الأمن الغذائي، الزراعة، وسبل العيش المستدامة (FSL)",
    "color": "text-emerald-600",
    "bg": "bg-emerald-100",
    "border": "border-emerald-200",
    "icon": "Sprout"
  },
  {
    "id": "INFRA",
    "name": "قطاع البنية التحتية المرنة، الطاقة، والاتصالات (Infrastructure & Energy)",
    "color": "text-amber-600",
    "bg": "bg-amber-100",
    "border": "border-amber-200",
    "icon": "Building2"
  },
  {
    "id": "WASH",
    "name": "قطاع المياه، الإصحاح البيئي، وإدارة الموارد الطبيعية (WASH & Environment)",
    "color": "text-cyan-600",
    "bg": "bg-cyan-100",
    "border": "border-cyan-200",
    "icon": "Droplets"
  },
  {
    "id": "HUMAN",
    "name": "قطاع رأس المال البشري والخدمات الاجتماعية الشاملة (Human Capital)",
    "color": "text-rose-600",
    "bg": "bg-rose-100",
    "border": "border-rose-200",
    "icon": "HeartPulse"
  },
  {
    "id": "SOCIAL",
    "name": "قطاع الحماية الاجتماعية، النازحين، والدمج المجتمعي (Protection & Inclusion)",
    "color": "text-pink-600",
    "bg": "bg-pink-100",
    "border": "border-pink-200",
    "icon": "Users"
  },
  {
    "id": "GOV",
    "name": "قطاع الحوكمة المحلية، سيادة القانون، والاستقرار المؤسسي (Governance & Security)",
    "color": "text-slate-600",
    "bg": "bg-slate-100",
    "border": "border-slate-200",
    "icon": "Landmark"
  }
];

export const STATUS_LIST: ProjectStatus[] = [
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

export const PRIORITY_LIST: Priority[] = [
  "طارئ",
  "متوسط",
  "منخفض"
];

export const SOURCE_LIST: { id: ProjectSource; name: string }[] = [
  { id: 'stalled', name: 'المشاريع المتعثرة' },
  { id: 'completed_study', name: 'ذات دراسة مكتملة' },
  { id: 'estimated_value', name: 'ذات قيمة تقديرية' },
  { id: 'needs_study', name: 'بحاجة إلى دراسة' },
  { id: 'custom', name: 'مضافة يدوياً' },
];

export const DISTRICTS: string[] = [
  "زنجبار",
  "خنفر",
  "لودر",
  "مودية",
  "المحفد",
  "أحور",
  "الوضيع",
  "رصد",
  "سرار",
  "سباح",
  "جيشان",
  "كل المديريات"
];

export const SUB_TO_PILLAR: Record<string, string> = {"الزراعة والري":"FSL","الزراعة(مركز البحوث الزراعية)":"FSL","قطاع الأسماك":"FSL","محلج القطن (الكود)":"FSL","مكتب الصناعة والتجارة":"FSL","الاشغال العامة والطرق":"INFRA","المؤسسة العامة للكهرباء ( المنطقة الوسطى)":"INFRA","المؤسسة العامة للكهرباء ( منطقة ابين )":"INFRA","الاتصالات وتقنية المعلومات":"INFRA","قطاع الوحدة التنفيذية للمشاريع":"INFRA","قطاع المعادن":"INFRA","المؤسسة المحلية للمياه والصرف الصحي (مياه الريف)":"WASH","الهيئة العامة لحماية البيئة":"WASH","الموارد المائية م/أبين":"WASH","صندوق النظافة وتحسين المدينة":"WASH","المؤسسة المحلية للمياة والصرف الصحي":"WASH","جامعة أبين":"HUMAN","التربية والتعليم":"HUMAN","التعليم الفني والتدريب المهني":"HUMAN","الصحة العامة والسكان":"HUMAN","الصحة (الادارة العامة)":"HUMAN","الصحة (المعهد الصحي)":"HUMAN","الصحة (هيئة مستشفى الرازي)":"HUMAN","الشؤون الاجتماعية والعمل":"SOCIAL","صندوق الرعاية الاجتماعية":"SOCIAL","الوحدة التنسيقية لادارة مخيمات النازحين":"SOCIAL","الشباب والرياضة":"SOCIAL","الثقافة والسياحة":"SOCIAL","قطاع الامن":"GOV","قطاع السجون":"GOV","الإدارة المحلية":"GOV","الأحوال المدنية":"GOV","الأوقاف والإرشاد":"GOV","قطاع الإعلام":"GOV"};

export const mapSectorToPillar = (sector: string): string => {
  const s = (sector || '').replace(/\s+/g, ' ').trim();
  if (SUB_TO_PILLAR[s]) return SUB_TO_PILLAR[s];
  if (/المياه|البيئة|الصرف/.test(s)) return 'WASH';
  if (/المصائد|الأسماك/.test(s)) return 'FSL';
  return 'GOV';
};

export const formatNum = (num: number) => new Intl.NumberFormat('en-US').format(num);
export const formatCurrency = (num: number) => `${formatNum(num)}`;
