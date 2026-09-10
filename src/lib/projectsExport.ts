import { PILLARS, SOURCE_LIST, type Project, formatCurrency, formatNum } from '../data/meta';

export interface ColumnDef {
  header: string;
  key: keyof Project | 'pillarName' | 'sourceName' | 'costFmt' | 'beneficiariesFmt' | 'progressFmt' | 'updatedAtFmt';
  get: (p: Project) => unknown;
  type: 'text' | 'number' | 'date';
}

export function pillarName(id: string): string {
  return PILLARS.find((x) => x.id === id)?.name || id || '—';
}

export function sourceName(id: string): string {
  return SOURCE_LIST.find((x) => x.id === id)?.name || id || '—';
}

export const EXPORT_COLUMNS: ColumnDef[] = [
  { header: 'الكود', key: 'id', get: (p) => p.id, type: 'text' },
  { header: 'المصدر', key: 'sourceName', get: (p) => sourceName(p.source), type: 'text' },
  { header: 'الاسم', key: 'name', get: (p) => p.name, type: 'text' },
  { header: 'القطاع الفرعي', key: 'sector', get: (p) => p.sector, type: 'text' },
  { header: 'الركيزة الاستراتيجية', key: 'pillarName', get: (p) => pillarName(p.pillar), type: 'text' },
  { header: 'المديرية', key: 'district', get: (p) => p.district, type: 'text' },
  { header: 'الموقع', key: 'location', get: (p) => p.location, type: 'text' },
  { header: 'الحالة', key: 'status', get: (p) => p.status, type: 'text' },
  { header: 'الأولوية', key: 'priority', get: (p) => p.priority, type: 'text' },
  { header: 'نسبة الإنجاز %', key: 'progress', get: (p) => p.progress, type: 'number' },
  { header: 'التكلفة', key: 'costFmt', get: (p) => formatCurrency(p.cost || 0), type: 'text' },
  { header: 'المستفيدون', key: 'beneficiariesFmt', get: (p) => formatNum(p.beneficiaries || 0), type: 'text' },
  { header: 'الدراسة', key: 'studyStatus', get: (p) => p.studyStatus, type: 'text' },
  { header: 'الجهات المنفذة', key: 'agency', get: (p) => p.agency, type: 'text' },
  { header: 'مكونات المشروع', key: 'components', get: (p) => p.components, type: 'text' },
  { header: 'الملاحظات', key: 'notes', get: (p) => p.notes, type: 'text' },
  { header: 'تاريخ التحديث', key: 'updatedAtFmt', get: (p) => (p.updatedAt ? p.updatedAt.slice(0, 10) : ''), type: 'date' },
];

export function exportRowAsArray(p: Project): unknown[] {
  return EXPORT_COLUMNS.map((c) => c.get(p));
}

export function exportHeaders(): string[] {
  return EXPORT_COLUMNS.map((c) => c.header);
}
