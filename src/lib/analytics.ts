import type { Project } from '../data/meta';
import { PILLARS, STATUS_LIST, PRIORITY_LIST, DISTRICTS, SOURCE_LIST, mapSectorToPillar } from '../data/meta';
import { formatNum } from '../data/meta';

export const CANONICAL_DISTRICTS = DISTRICTS.filter((d) => d !== 'كل المديريات');

const DISTRICT_VARIANTS: Record<string, string> = {
  احور: 'أحور',
  موديه: 'مودية',
};

export type AnalyticsFilters = {
  district?: string;
  pillar?: string;
  status?: string;
  priority?: string;
  year?: string;
};

export function normalizeDistrict(d?: string): string | null {
  if (!d) return 'أخرى';
  const t = d.trim();
  if (t === 'كل المديريات') return null;
  if ((CANONICAL_DISTRICTS as string[]).includes(t)) return t;
  if (DISTRICT_VARIANTS[t]) return DISTRICT_VARIANTS[t];
  return 'أخرى';
}

const PILLAR_IDS = PILLARS.map((p) => p.id);

export function normalizePillar(p?: string, sector?: string): string {
  if (p && PILLAR_IDS.includes(p)) return p;
  const m = mapSectorToPillar(sector || '');
  return PILLAR_IDS.includes(m) ? m : 'GOV';
}

export function filterProjects(projects: Project[], f: AnalyticsFilters): Project[] {
  return projects.filter((p) => {
    if (f.district) {
      const nd = normalizeDistrict(p.district);
      if (nd !== f.district) return false;
    }
    if (f.pillar && normalizePillar(p.pillar, p.sector) !== f.pillar) return false;
    if (f.status && p.status !== f.status) return false;
    if (f.priority && p.priority !== f.priority) return false;
    if (f.year) {
      const y = (p.updatedAt || '').slice(0, 4);
      if (y !== f.year) return false;
    }
    return true;
  });
}

export interface Kpis {
  total: number;
  totalCost: number;
  totalBeneficiaries: number;
  avgProgressWeighted: number;
  avgProgressSimple: number;
  urgent: number;
  stalled: number;
  completed: number;
  executionRate: number;
}

export function computeKpis(projects: Project[]): Kpis {
  let totalCost = 0;
  let totalBen = 0;
  let progSum = 0;
  let wsum = 0;
  let wprog = 0;
  let urgent = 0;
  let stalled = 0;
  let completed = 0;
  for (const p of projects) {
    const cost = Number(p.cost) || 0;
    const prog = Number(p.progress) || 0;
    const ben = Number(p.beneficiaries) || 0;
    totalCost += cost;
    totalBen += ben > 0 ? ben : 0;
    progSum += prog;
    wsum += cost;
    wprog += cost * prog;
    if (p.priority === 'طارئ') urgent++;
    if (p.status === 'متعثر') stalled++;
    if (p.status === 'مكتمل') completed++;
  }
  const n = projects.length || 1;
  const weighted = wsum > 0 ? wprog / wsum : 0;
  return {
    total: projects.length,
    totalCost,
    totalBeneficiaries: totalBen,
    avgProgressWeighted: weighted,
    avgProgressSimple: progSum / n,
    urgent,
    stalled,
    completed,
    executionRate: weighted,
  };
}

export interface CountCost {
  name: string;
  count: number;
  cost: number;
}

export function byStatus(projects: Project[]): CountCost[] {
  const map = new Map<string, { count: number; cost: number }>();
  for (const s of STATUS_LIST) map.set(s, { count: 0, cost: 0 });
  for (const p of projects) {
    const e = map.get(p.status) || { count: 0, cost: 0 };
    e.count++;
    e.cost += Number(p.cost) || 0;
    map.set(p.status, e);
  }
  return STATUS_LIST.map((s) => ({ name: s, ...map.get(s)! }));
}

export interface PillarAgg extends CountCost {
  id: string;
  short: string;
}

export function byPillar(projects: Project[]): PillarAgg[] {
  const map = new Map<string, { count: number; cost: number }>();
  for (const p of PILLARS) map.set(p.id, { count: 0, cost: 0 });
  for (const p of projects) {
    const id = normalizePillar(p.pillar, p.sector);
    const e = map.get(id) || { count: 0, cost: 0 };
    e.count++;
    e.cost += Number(p.cost) || 0;
    map.set(id, e);
  }
  return PILLARS.map((p) => ({ id: p.id, name: p.name, short: p.id, ...map.get(p.id)! }));
}

export function byPriority(projects: Project[]): CountCost[] {
  const map = new Map<string, { count: number; cost: number }>();
  for (const p of PRIORITY_LIST) map.set(p, { count: 0, cost: 0 });
  for (const p of projects) {
    const e = map.get(p.priority) || { count: 0, cost: 0 };
    e.count++;
    e.cost += Number(p.cost) || 0;
    map.set(p.priority, e);
  }
  return PRIORITY_LIST.map((p) => ({ name: p, ...map.get(p)! }));
}

export function bySource(projects: Project[]): CountCost[] {
  const map = new Map<string, { count: number; cost: number }>();
  for (const s of SOURCE_LIST) map.set(s.id, { count: 0, cost: 0 });
  for (const p of projects) {
    const e = map.get(p.source) || { count: 0, cost: 0 };
    e.count++;
    e.cost += Number(p.cost) || 0;
    map.set(p.source, e);
  }
  return SOURCE_LIST.map((s) => ({ name: s.name, ...map.get(s.id)! }));
}

export interface DistrictAgg extends CountCost {
  ben: number;
  stalled: number;
  avgProgress: number;
  executionRate: number;
}

export function byDistrict(projects: Project[]): DistrictAgg[] {
  const map = new Map<string, { count: number; cost: number; ben: number; progSum: number; stalled: number; progW: number }>();
  for (const name of CANONICAL_DISTRICTS) map.set(name, { count: 0, cost: 0, ben: 0, progSum: 0, stalled: 0, progW: 0 });
  const other = { count: 0, cost: 0, ben: 0, progSum: 0, stalled: 0, progW: 0 };
  for (const p of projects) {
    const nd = normalizeDistrict(p.district);
    if (nd === null) continue;
    const tgt = map.get(nd) || other;
    const cost = Number(p.cost) || 0;
    const prog = Number(p.progress) || 0;
    tgt.count++;
    tgt.cost += cost;
    tgt.ben += Number(p.beneficiaries) > 0 ? Number(p.beneficiaries) : 0;
    tgt.progSum += prog;
    if (p.status === 'متعثر') tgt.stalled++;
    tgt.progW += cost * prog;
  }
  const arr: DistrictAgg[] = [...map.entries()].map(([name, v]) => ({
    name,
    count: v.count,
    cost: v.cost,
    ben: v.ben,
    stalled: v.stalled,
    avgProgress: v.count ? v.progSum / v.count : 0,
    executionRate: v.cost > 0 ? v.progW / v.cost : 0,
  }));
  if (other.count > 0) {
    arr.push({
      name: 'أخرى',
      count: other.count,
      cost: other.cost,
      ben: other.ben,
      stalled: other.stalled,
      avgProgress: other.count ? other.progSum / other.count : 0,
      executionRate: other.cost > 0 ? other.progW / other.cost : 0,
    });
  }
  return arr.sort((a, b) => b.count - a.count);
}

export function bySector(projects: Project[], top = 10): CountCost[] {
  const map = new Map<string, { count: number; cost: number }>();
  for (const p of projects) {
    const s = (p.sector || 'غير محدد').trim();
    const e = map.get(s) || { count: 0, cost: 0 };
    e.count++;
    e.cost += Number(p.cost) || 0;
    map.set(s, e);
  }
  return [...map.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.count - a.count)
    .slice(0, top);
}

export interface YearAgg {
  year: string;
  count: number;
}

export function byYear(projects: Project[]): YearAgg[] {
  const map = new Map<string, number>();
  for (const p of projects) {
    const y = (p.updatedAt || '').slice(0, 4);
    if (/^\d{4}$/.test(y)) map.set(y, (map.get(y) || 0) + 1);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([year, count]) => ({ year, count }));
}

export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toFixed(1) + ' مليار';
  if (abs >= 1e6) return (n / 1e6).toFixed(1) + ' مليون';
  if (abs >= 1e3) return (n / 1e3).toFixed(0) + ' ألف';
  return formatNum(n);
}

export function buildInsights(kpis: Kpis, pillars: PillarAgg[], dists: DistrictAgg[]): string[] {
  const out: string[] = [];
  const d = dists.filter((x) => x.name !== 'أخرى');
  if (d.length) {
    const top = d[0];
    const bottom = d[d.length - 1];
    out.push(
      `سجّلت مديرية «${top.name}» أعلى تغطية بـ ${formatNum(top.count)} مشروعاً، في حين جاءت «${bottom.name}» الأقل بـ ${formatNum(bottom.count)} مشروعاً — ما يبرز فجوة تنموية تستوجب أولوية في التخطيط المقبل.`,
    );
  }
  out.push(
    `تبلغ نسبة التنفيذ الكلية للمحافظة نحو ${Math.round(kpis.executionRate * 100)}%، فيما يوجد ${formatNum(kpis.stalled)} مشروعاً متعثراً من أصل ${formatNum(kpis.total)} مشروعاً.`,
  );
  const sortedP = [...pillars].sort((a, b) => b.cost - a.cost);
  if (sortedP.length) {
    const topP = sortedP[0];
    const lowP = sortedP[sortedP.length - 1];
    out.push(
      `القطاع الأكثر تمويلاً هو «${topP.id}» بكلفة تقديرية تبلغ ${formatCompact(topP.cost)}، بينما نال قطاع «${lowP.id}» أدنى تخصيص مالي رغم أهميته.`,
    );
  }
  out.push(
    `تضم المحافظة ${formatNum(kpis.urgent)} مشروعاً ذا أولوية «طارئة»، ما يستدعي تدخلاً عاجلاً لتقليص الفجوة الإنسانية.`,
  );
  const stalledDist = [...d].filter((x) => x.stalled > 0).sort((a, b) => b.stalled - a.stalled)[0];
  if (stalledDist) {
    out.push(
      `تتركز المشاريع المتعثرة بشكل لافت في مديرية «${stalledDist.name}» (${formatNum(stalledDist.stalled)} مشروعاً)، ما يتطلب مراجعة معوقات التنفيذ.`,
    );
  }
  return out;
}
