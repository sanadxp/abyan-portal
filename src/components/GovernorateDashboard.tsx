import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Project } from '../data/meta';
import { formatNum } from '../data/meta';
import { districts } from '../data/districts';
import { districtStats } from '../data/districtStats';
import { DistrictMapView } from './DistrictMap';
import {
  computeKpis,
  filterProjects,
  byStatus,
  byPillar,
  byPriority,
  byDistrict,
  bySector,
  bySource,
  byYear,
  buildInsights,
  formatCompact,
  type AnalyticsFilters,
} from '../lib/analytics';
import { EChart } from './charts/EChart';
import {
  statusPieOption,
  statusBarOption,
  pillarBarOption,
  pillarRadarOption,
  priorityDoughnutOption,
  districtBarOption,
  sectorBarOption,
  sourceBarOption,
  timelineLineOption,
  populationBarOption,
  genderStackedOption,
  areaBarOption,
  displacedBarOption,
  livelihoodStackedOption,
  coverageBarOption,
} from './charts/options';
import { AnalyticsFiltersBar } from './analytics/AnalyticsFilters';

const nameToId = new Map(districts.map((d) => [d.name, d.id] as const));

function Kpi({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col gap-1">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={`text-2xl font-bold ${accent || 'text-slate-800'}`}>{value}</span>
      {sub && <span className="text-[11px] text-slate-400">{sub}</span>}
    </div>
  );
}

function ChartCard({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold text-slate-700 text-sm">{title}</h3>
        {right}
      </div>
      {children}
    </div>
  );
}

function CollapsibleSection({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 w-full text-right mb-3 group"
      >
        <h3 className="text-lg font-bold text-slate-800">{title}</h3>
        <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && children}
    </div>
  );
}

export function GovernorateDashboard({
  projects,
  onSelectDistrict,
}: {
  projects: Project[];
  onSelectDistrict?: (id: string) => void;
}) {
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const [distMetric, setDistMetric] = useState<'count' | 'cost'>('count');

  const filtered = useMemo(() => filterProjects(projects, filters), [projects, filters]);
  const kpis = useMemo(() => computeKpis(filtered), [filtered]);
  const statuses = useMemo(() => byStatus(filtered), [filtered]);
  const pillars = useMemo(() => byPillar(filtered), [filtered]);
  const priorities = useMemo(() => byPriority(filtered), [filtered]);
  const dists = useMemo(() => byDistrict(filtered), [filtered]);
  const sectors = useMemo(() => bySector(filtered, 10), [filtered]);
  const sources = useMemo(() => bySource(filtered), [filtered]);
  const insights = useMemo(() => buildInsights(kpis, pillars, dists), [kpis, pillars, dists]);

  const years = useMemo(() => byYear(filtered), [filtered]);
  const totalPopulation = districtStats.reduce((s, d) => s + d.population, 0);
  const totalArea = districtStats.reduce((s, d) => s + d.area, 0);
  const totalDisplaced = districtStats.reduce((s, d) => s + d.displaced, 0);
  const coveragePct = totalPopulation ? Math.round((kpis.totalBeneficiaries / totalPopulation) * 100) : 0;
  const popRows = districtStats.map((d) => ({ name: d.district, population: d.population }));
  const genderRows = districtStats.map((d) => ({ name: d.district, males: d.males, females: d.females }));
  const areaRows = districtStats.map((d) => ({ name: d.district, area: d.area, density: d.area ? Math.round(d.population / d.area) : 0 }));
  const displacedRows = districtStats.map((d) => ({ name: d.district, displaced: d.displaced }));
  const livelihoodRows = districtStats.map((d) => ({ name: d.district, farmers: d.farmers, fishermen: d.fishermen }));
  const coverageRows = districtStats.map((d) => {
    const agg = dists.find((x) => x.name === d.district);
    return { name: d.district, ben: agg?.ben || 0, population: d.population };
  });

  const districtClick = onSelectDistrict
    ? (params: any) => {
        const id = nameToId.get(params.name);
        if (id) onSelectDistrict(id);
      }
    : undefined;

  return (
    <section className="mt-6">
      <div className="flex items-end justify-between flex-wrap gap-3 mb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">لوحة معلومات محافظة أبين</h2>
          <p className="text-sm text-slate-500">
            تحليلات استراتيجية للمشاريع واحتياجات المديريات — منصة أبين للتنمية 2026–2031
          </p>
        </div>
        <span className="text-xs text-slate-400">
          السجلات المعروضة: {formatNum(filtered.length)} من {formatNum(projects.length)}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        <Kpi label="إجمالي المشاريع" value={formatNum(kpis.total)} accent="text-emerald-700" />
        <Kpi label="الميزانية التقديرية" value={'$' + formatCompact(kpis.totalCost)} />
        <Kpi label="المستفيدون" value={formatCompact(kpis.totalBeneficiaries)} />
        <Kpi label="نسبة التنفيذ" value={Math.round(kpis.executionRate) + '%'} accent="text-teal-700" />
        <Kpi label="طارئة" value={formatNum(kpis.urgent)} accent="text-rose-600" />
        <Kpi label="متعثرة" value={formatNum(kpis.stalled)} accent="text-red-600" />
        <Kpi label="مكتملة" value={formatNum(kpis.completed)} accent="text-emerald-600" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi label="عدد السكان" value={formatCompact(totalPopulation)} accent="text-sky-700" />
        <Kpi label="المساحة" value={formatNum(totalArea) + ' كم²'} />
        <Kpi label="النازحون (تقريبي)" value={formatCompact(totalDisplaced)} accent="text-rose-600" />
        <Kpi label="نسبة التغطية" value={coveragePct + '%'} accent="text-teal-700" sub="المستفيدون ÷ السكان" />
      </div>

      <div className="my-4">
        <AnalyticsFiltersBar filters={filters} onChange={(p) => setFilters((f) => ({ ...f, ...p }))} projects={projects} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="توزيع المشاريع حسب الحالة">
          <EChart option={statusPieOption(statuses)} height={260} />
        </ChartCard>
        <ChartCard title="عدد المشاريع حسب الحالة">
          <EChart option={statusBarOption(statuses)} height={260} />
        </ChartCard>
        <ChartCard title="التوزيع حسب القطاع (العمود)">
          <EChart option={pillarBarOption(pillars)} height={260} />
        </ChartCard>
        <ChartCard title="التوزيع النسبي حسب القطاع (رادار)">
          <EChart option={pillarRadarOption(pillars)} height={260} />
        </ChartCard>
        <ChartCard title="توزيع الأولويات">
          <EChart option={priorityDoughnutOption(priorities)} height={260} />
        </ChartCard>
        <ChartCard title="توزيع المشاريع حسب المصدر">
          <EChart option={sourceBarOption(sources)} height={260} />
        </ChartCard>
        <ChartCard
          title="التوزيع حسب المديرية"
          right={
            <div className="flex gap-1 text-xs">
              <button
                className={`px-2 py-1 rounded ${distMetric === 'count' ? 'bg-emerald-100 text-emerald-700' : 'text-slate-500'}`}
                onClick={() => setDistMetric('count')}
              >
                العدد
              </button>
              <button
                className={`px-2 py-1 rounded ${distMetric === 'cost' ? 'bg-emerald-100 text-emerald-700' : 'text-slate-500'}`}
                onClick={() => setDistMetric('cost')}
              >
                التكلفة
              </button>
            </div>
          }
        >
          <EChart option={districtBarOption(dists, distMetric)} height={280} onEvents={districtClick ? { click: districtClick } : undefined} />
          {onSelectDistrict && <p className="text-[11px] text-slate-400 mt-1">اضغط على مديرية لعرض تفاصيلها</p>}
        </ChartCard>
        <ChartCard title="أبرز القطاعات الفرعية">
          <EChart option={sectorBarOption(sectors)} height={280} />
        </ChartCard>
        <ChartCard title="المشاريع حسب سنة التحديث">
          <EChart option={timelineLineOption(years)} height={260} />
        </ChartCard>
      </div>

      <CollapsibleSection title="اللمحة السكانية والاجتماعية">
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          <ChartCard title="توزيع السكان حسب المديرية"><EChart option={populationBarOption(popRows)} height={260} /></ChartCard>
          <ChartCard title="توزيع الذكور والإناث"><EChart option={genderStackedOption(genderRows)} height={260} /></ChartCard>
          <ChartCard title="المساحة والكثافة السكانية"><EChart option={areaBarOption(areaRows)} height={260} /></ChartCard>
          <ChartCard title="النازحون لكل مديرية"><EChart option={displacedBarOption(displacedRows)} height={260} /></ChartCard>
          <ChartCard title="المزارعون مقابل الصيادون"><EChart option={livelihoodStackedOption(livelihoodRows)} height={260} /></ChartCard>
          <ChartCard title="التغطية: المستفيدون مقابل السكان"><EChart option={coverageBarOption(coverageRows)} height={260} /></ChartCard>
        </div>
      </CollapsibleSection>

      <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-0 overflow-hidden">
          <DistrictMapView
            projects={filtered}
            onSelectDistrict={onSelectDistrict ? (name) => {
              const id = nameToId.get(name);
              if (id) onSelectDistrict(id);
            } : () => {}}
          />
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <h3 className="font-semibold text-slate-700 text-sm mb-3">التحليل الاستراتيجي</h3>
          <ul className="space-y-2">
            {insights.map((t, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-600 leading-relaxed">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
