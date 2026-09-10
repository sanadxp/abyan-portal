import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = __dirname;

const rawInputPath =
  process.argv[2] || process.env.ABYAN_RAW || join(root, 'ref', 'abyan_raw.json');
const rawText = readFileSync(rawInputPath, 'utf8').replace(/^﻿/, '');
const raw = JSON.parse(rawText);

// ---- Arabic-Indic digit normalization ----
const arDigits = '٠١٢٣٤٥٦٧٨٩';
function toWestern(s) {
  return s.replace(/[٠-٩]/g, (d) => String(arDigits.indexOf(d)));
}
function parseNum(s) {
  if (!s) return 0;
  let t = toWestern(String(s));
  t = t.replace(/[^\d.]/g, '');
  if (t === '' || t === '.') return 0;
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}
function parseCost(s) {
  return parseNum(s);
}

// ---- canonical districts ----
const DISTRICTS = [
  'زنجبار', 'خنفر', 'لودر', 'مودية', 'المحفد', 'أحور', 'الوضيع', 'رصد', 'سرار', 'سباح', 'جيشان'
];
function normalizeDistrict(raw) {
  const r = String(raw || '').trim();
  if (!r) return 'أخرى';
  if (r.includes('كل المديريات')) return 'كل المديريات';
  for (const d of DISTRICTS) {
    if (r.includes(d)) return d;
  }
  return r;
}

// ---- strategic pillars (sourced from الخلاصة الشاملة.xlsx) ----
const rawPillars = JSON.parse(readFileSync(join(root, 'src/data/raw-pillars.json'), 'utf8').replace(/^﻿/, ''));

const PILLAR_STYLE = {
  FSL: { color: 'text-emerald-600', bg: 'bg-emerald-100', border: 'border-emerald-200', icon: 'Sprout' },
  INFRA: { color: 'text-amber-600', bg: 'bg-amber-100', border: 'border-amber-200', icon: 'Building2' },
  WASH: { color: 'text-cyan-600', bg: 'bg-cyan-100', border: 'border-cyan-200', icon: 'Droplets' },
  HUMAN: { color: 'text-rose-600', bg: 'bg-rose-100', border: 'border-rose-200', icon: 'HeartPulse' },
  SOCIAL: { color: 'text-pink-600', bg: 'bg-pink-100', border: 'border-pink-200', icon: 'Users' },
  GOV: { color: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200', icon: 'Landmark' },
};

function primaryToId(primary) {
  if (/الأمن الغذائي/.test(primary)) return 'FSL';
  if (/البنية التحتية/.test(primary)) return 'INFRA';
  if (/المياه/.test(primary)) return 'WASH';
  if (/رأس المال البشري/.test(primary)) return 'HUMAN';
  if (/الحماية الاجتماعية/.test(primary)) return 'SOCIAL';
  if (/الحوكمة المحلية/.test(primary)) return 'GOV';
  return 'GOV';
}

const PILLARS = [];
const SUB_TO_PILLAR = {};
const seenPillar = {};
for (const row of rawPillars) {
  const sub = String(row.sub || '').replace(/\s+/g, ' ').trim();
  if (!sub) continue;
  if (sub === 'الإجمالي' || sub.includes('المرافق')) continue;
  const pid = primaryToId(String(row.primary || ''));
  if (!seenPillar[pid]) {
    seenPillar[pid] = true;
    PILLARS.push({ id: pid, name: String(row.primary || '').replace(/\s+/g, ' ').trim(), ...PILLAR_STYLE[pid] });
  }
  SUB_TO_PILLAR[sub] = pid;
}

function mapSectorToPillar(sector) {
  const s = String(sector || '').replace(/\s+/g, ' ').trim();
  if (SUB_TO_PILLAR[s]) return SUB_TO_PILLAR[s];
  if (/المياه|البيئة|الصرف/.test(s)) return 'WASH';
  if (/المصائد|الأسماك/.test(s)) return 'FSL';
  return 'GOV';
}

function sourceOf(sheetName) {
  const n = String(sheetName || '');
  if (n.includes('المشاريع المتعثرة')) return 'stalled';
  return '-sheet';
}

function deriveFromStudy(studyStatus) {
  const v = String(studyStatus || '');
  if (v.includes('قيمة تقديرية')) return { source: 'estimated_value', status: 'قيمة تقديرية' };
  if (v.includes('غير متوفرة')) return { source: 'needs_study', status: 'بحاجة لدراسة' };
  return { source: 'completed_study', status: 'دراسة مكتملة' };
}

const STATUS_LIST = ['متعثر', 'قيد التنفيذ', 'دراسة مكتملة', 'بحاجة لدراسة', 'قيمة تقديرية', 'مكتمل'];
const PRIORITY_LIST = ['طارئ', 'متوسط', 'منخفض'];

function parsePriority(s) {
  const v = String(s || '').trim();
  if (PRIORITY_LIST.includes(v)) return v;
  return 'متوسط';
}

const projects = [];
let counters = { stalled: 0, completed_study: 0, estimated_value: 0, needs_study: 0 };

for (const sheet of raw) {
  const baseSrc = sourceOf(sheet.sheet);
  for (const row of sheet.rows) {
    const idx = String(row[0] || '').trim();
    if (!/^\d+$/.test(idx)) continue;
    let name, sector, district, location, status, progress, agency, cost, beneficiaries, priority, components, studyStatus, notes, src;
    if (baseSrc === 'stalled') {
      src = 'stalled';
      sector = row[1] || '';
      name = row[2] || '';
      district = row[3] || '';
      location = row[4] || '';
      status = row[5] || 'متعثر';
      progress = parseNum(row[6]);
      agency = row[7] || '';
      cost = parseCost(row[8]);
      notes = row[9] || '';
      beneficiaries = 0;
      priority = 'متوسط';
      components = '';
      studyStatus = 'متوفرة';
    } else {
      sector = row[1] || '';
      name = row[2] || '';
      district = row[3] || '';
      location = row[4] || '';
      components = row[5] || '';
      priority = parsePriority(row[6]);
      beneficiaries = parseNum(row[7]);
      studyStatus = row[8] || '';
      cost = parseCost(row[9]);
      notes = row[10] || '';
      const d = deriveFromStudy(studyStatus);
      src = d.source;
      status = d.status;
      progress = status === 'مكتمل' ? 100 : 0;
      agency = '';
    }
    if (!name) continue;
    counters[src]++;
    const idPrefix = { stalled: 'ST', completed_study: 'CS', estimated_value: 'EV', needs_study: 'NS' }[src];
    const id = `${idPrefix}-${String(counters[src]).padStart(3, '0')}`;
    projects.push({
      id,
      source: src,
      name: name.trim(),
      sector: sector.trim(),
      pillar: mapSectorToPillar(sector),
      district: normalizeDistrict(district),
      districtRaw: district.trim(),
      location: (location || '').trim(),
      status: status.trim(),
      priority: priority,
      progress: Math.max(0, Math.min(100, Math.round(progress))),
      cost,
      beneficiaries,
      components: (components || '').trim(),
      studyStatus: (studyStatus || '').trim(),
      agency: (agency || '').trim(),
      notes: (notes || '').trim(),
      custom: false,
    });
  }
}

// ---- write types/meta file ----
mkdirSync(join(root, 'src/data'), { recursive: true });

const metaTs = `// Auto-generated metadata & taxonomy for the Abyan development portal.
// Derived from abyan_data.xlsx (4 sheets, ${projects.length} projects).

export type ProjectSource = 'stalled' | 'completed_study' | 'estimated_value' | 'needs_study' | 'custom';
export type ProjectStatus = 'متعثر' | 'قيد التنفيذ' | 'دراسة مكتملة' | 'بحاجة لدراسة' | 'قيمة تقديرية' | 'مكتمل';
export type Priority = 'طارئ' | 'متوسط' | 'منخفض';

export interface Project {
  id: string;
  source: ProjectSource;
  name: string;
  sector: string;
  pillar: string;
  district: string;
  districtRaw: string;
  location: string;
  status: ProjectStatus;
  priority: Priority;
  progress: number;
  cost: number;
  beneficiaries: number;
  components: string;
  studyStatus: string;
  agency: string;
  notes: string;
  custom: boolean;
  updatedAt?: string;
}

export interface Pillar {
  id: string;
  name: string;
  color: string;
  bg: string;
  border: string;
  icon: string;
}

export const PILLARS: Pillar[] = ${JSON.stringify(PILLARS, null, 2)};

export const STATUS_LIST: ProjectStatus[] = ${JSON.stringify(STATUS_LIST, null, 2)};
export const PRIORITY_LIST: Priority[] = ${JSON.stringify(PRIORITY_LIST, null, 2)};
export const SOURCE_LIST: { id: ProjectSource; name: string }[] = [
  { id: 'stalled', name: 'المشاريع المتعثرة' },
  { id: 'completed_study', name: 'ذات دراسة مكتملة' },
  { id: 'estimated_value', name: 'ذات قيمة تقديرية' },
  { id: 'needs_study', name: 'بحاجة إلى دراسة' },
  { id: 'custom', name: 'مضافة يدوياً' },
];

export const DISTRICTS: string[] = ${JSON.stringify(DISTRICTS.concat(['كل المديريات']), null, 2)};

export const SUB_TO_PILLAR: Record<string, string> = ${JSON.stringify(SUB_TO_PILLAR)};

export const mapSectorToPillar = (sector: string): string => {
  const s = (sector || '').replace(/\\s+/g, ' ').trim();
  if (SUB_TO_PILLAR[s]) return SUB_TO_PILLAR[s];
  if (/المياه|البيئة|الصرف/.test(s)) return 'WASH';
  if (/المصائد|الأسماك/.test(s)) return 'FSL';
  return 'GOV';
};

export const formatNum = (num: number) => new Intl.NumberFormat('en-US').format(num);
export const formatCurrency = (num: number) => \`\${formatNum(num)}\`;
`;

writeFileSync(join(root, 'src/data/meta.ts'), metaTs, 'utf8');

// ---- write seed projects as JSON (avoids TS union-type explosion) ----
writeFileSync(join(root, 'src/data/projects.json'), JSON.stringify(projects), 'utf8');

const dataIndex = `// Auto-generated. Re-exports the seed dataset from projects.json with a typed cast.
import raw from './projects.json';
import type { Project } from './meta';

export const SEED_PROJECTS = raw as Project[];
`;
writeFileSync(join(root, 'src/data/index.ts'), dataIndex, 'utf8');

console.log('Generated', projects.length, 'projects');
console.log('By source:', JSON.stringify(counters));
const pillarCounts = {};
for (const p of projects) pillarCounts[p.pillar] = (pillarCounts[p.pillar] || 0) + 1;
console.log('By pillar:', JSON.stringify(pillarCounts));
