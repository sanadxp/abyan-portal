import { PILLARS, STATUS_LIST, PRIORITY_LIST, DISTRICTS } from '../../data/meta';
import type { AnalyticsFilters } from '../../lib/analytics';

const districtOptions = DISTRICTS.filter((d) => d !== 'كل المديريات');

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-[#a1a1a1]">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-[#3e3e3e] bg-[#252525] px-2 py-1.5 text-sm text-[#d4d4d4] outline-none focus:border-emerald-500 min-w-[120px]"
      >
        <option value="">الكل</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AnalyticsFiltersBar({
  filters,
  onChange,
  projects,
}: {
  filters: AnalyticsFilters;
  onChange: (p: Partial<AnalyticsFilters>) => void;
  projects: { updatedAt?: string }[];
}) {
  const years = Array.from(
    new Set(projects.map((p) => (p.updatedAt || '').slice(0, 4)).filter((y) => /^\d{4}$/.test(y))),
  ).sort();

  const clear = () =>
    onChange({ district: undefined, pillar: undefined, status: undefined, priority: undefined, year: undefined });

  return (
    <div className="bg-[#252525] rounded-2xl border border-[#3e3e3e] p-3 flex flex-wrap gap-3 items-end">
      <Select
        label="المديرية"
        value={filters.district || ''}
        onChange={(v) => onChange({ district: v || undefined })}
        options={districtOptions.map((d) => ({ value: d, label: d }))}
      />
      <Select
        label="القطاع"
        value={filters.pillar || ''}
        onChange={(v) => onChange({ pillar: v || undefined })}
        options={PILLARS.map((p) => ({ value: p.id, label: p.id }))}
      />
      <Select
        label="الحالة"
        value={filters.status || ''}
        onChange={(v) => onChange({ status: v || undefined })}
        options={STATUS_LIST.map((s) => ({ value: s, label: s }))}
      />
      <Select
        label="الأولوية"
        value={filters.priority || ''}
        onChange={(v) => onChange({ priority: v || undefined })}
        options={PRIORITY_LIST.map((s) => ({ value: s, label: s }))}
      />
      <Select
        label="السنة"
        value={filters.year || ''}
        onChange={(v) => onChange({ year: v || undefined })}
        options={years.map((y) => ({ value: y, label: y }))}
      />
      <button onClick={clear} className="text-xs text-[#87a9ff] underline px-2 py-1.5">
        مسح الفلاتر
      </button>
    </div>
  );
}
