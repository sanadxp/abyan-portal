import { useEffect, useMemo, useState } from 'react';
import { Gauge, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Card, Badge, Button } from './ui';
import { formatNum } from '../data/meta';
import { usePermissions } from '../auth';
import { getDataQuality, type DistrictQuality } from '../lib/lifecycleApi';
import { getMissingData, type MissingData } from '../lib/systemApi';

const pct = (n: number) => `${Math.round(n)}%`;

const Bar = ({ value }: { value: number }) => {
  const color = value >= 80 ? 'bg-[#4db6ac]' : value >= 50 ? 'bg-[#fbbf24]' : 'bg-[#f87171]';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-[#2a2a2a] rounded-full overflow-hidden">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
      <span className="text-[11px] text-[#b8b8b8] tabular-nums w-10 text-left">{pct(value)}</span>
    </div>
  );
};

export const DataQualityView = () => {
  const { can } = usePermissions();
  const [rows, setRows] = useState<DistrictQuality[]>([]);
  const [missing, setMissing] = useState<MissingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    setErr('');
    Promise.all([
      getDataQuality().then((d) => setRows(d.items)).catch(() => setRows([])),
      can('projects:view') ? getMissingData().then(setMissing).catch(() => setMissing(null)) : Promise.resolve(null),
    ])
      .catch(() => setErr('تعذر تحميل مؤشرات الاكتمال'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const overall = useMemo(() => {
    const totalFields = rows.reduce((s, r) => s + r.fields, 0);
    const filled = rows.reduce((s, r) => s + r.filled, 0);
    return totalFields ? Math.round((filled / totalFields) * 100) : 0;
  }, [rows]);

  const totals = useMemo(
    () => ({
      projects: rows.reduce((s, r) => s + r.total, 0),
      missingProgress: rows.reduce((s, r) => s + r.missingProgress, 0),
      missingBeneficiaries: rows.reduce((s, r) => s + r.missingBeneficiaries, 0),
      missingUpdatedAt: rows.reduce((s, r) => s + r.missingUpdatedAt, 0),
      missingExecutor: rows.reduce((s, r) => s + r.missingExecutor, 0),
      missingDates: rows.reduce((s, r) => s + r.missingDates, 0),
    }),
    [rows],
  );

  if (!can('reports:view')) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-[#d4d4d4]">اكتمال البيانات وجودتها</h2>
        <Card className="p-8 text-center text-[#b8b8b8]">ليس لديك صلاحية للوصول إلى مؤشرات اكتمال البيانات.</Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4]">اكتمال البيانات وجودتها</h2>
          <p className="text-sm text-[#b8b8b8] mt-1 max-w-3xl leading-7">
            مؤشرات اكتمال البيانات لكل مديرية، لمعرفة أين تنقص المعلومة ومن يجب أن يستكملها قبل استخدام البيانات في القرار.
            هذه أداة لتحسين الإدخال، لا لتصنيف الجهات.
          </p>
        </div>
        <Button variant="outline" icon={RefreshCw} onClick={load}>تحديث</Button>
      </div>

      {err && (
        <div className="text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-4 py-3">
          {err}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="bg-[#252525] rounded-2xl border border-[#3e3e3e] p-4">
          <p className="text-xs text-[#b8b8b8]">الاكتمال الإجمالي</p>
          <p className={`text-3xl font-bold mt-1 ${overall >= 80 ? 'text-[#4db6ac]' : overall >= 50 ? 'text-[#fbbf24]' : 'text-[#f87171]'}`}>
            {pct(overall)}
          </p>
        </div>
        <MiniStat label="إجمالي السجلات" value={totals.projects} />
        <MiniStat label="بلا نسبة إنجاز" value={totals.missingProgress} warn />
        <MiniStat label="بلا مستفيدين" value={totals.missingBeneficiaries} warn />
        <MiniStat label="بلا جهة منفذة" value={totals.missingExecutor} warn />
        <MiniStat label="بلا تواريخ" value={totals.missingDates} warn />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المديرية</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">السجلات</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">بلا إنجاز</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">بلا مستفيدين</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">بلا تحديث</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">بلا جهة منفذة</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">بلا تواريخ</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8] w-44">نسبة الاكتمال</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.district} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50">
                  <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4]">{r.district}</td>
                  <td className="px-4 py-3 text-xs text-[#b8b8b8] tabular-nums">{formatNum(r.total)}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#fbbf24]">{formatNum(r.missingProgress)}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#fbbf24]">{formatNum(r.missingBeneficiaries)}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#fbbf24]">{formatNum(r.missingUpdatedAt)}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#fbbf24]">{formatNum(r.missingExecutor)}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#fbbf24]">{formatNum(r.missingDates)}</td>
                  <td className="px-4 py-3"><Bar value={r.completeness} /></td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-[#71717a]">لا توجد بيانات ضمن نطاقك.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {missing && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-bold text-[#d4d4d4]">أولوية الاستكمال</h3>
            <div className="flex items-center gap-2 text-xs text-[#71717a]">
              <AlertTriangle className="w-4 h-4" />
              {formatNum(missing.count)} سجل ينقصه حقل أو أكثر من {formatNum(missing.total)}
            </div>
          </div>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="border-b border-[#3e3e3e] text-xs text-[#b8b8b8]">
                  <th className="px-3 py-2.5 font-semibold">المشروع</th>
                  <th className="px-3 py-2.5 font-semibold">الحقول الناقصة</th>
                </tr>
              </thead>
              <tbody>
                {missing.items.slice(0, 50).map((m) => (
                  <tr key={m.id} className="border-b border-[#333333]">
                    <td className="px-3 py-2.5 text-xs text-[#d4d4d4] max-w-[30rem] truncate">{m.name}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {m.issues.includes('progress') && <Badge variant="warning">نسبة الإنجاز</Badge>}
                        {m.issues.includes('beneficiaries') && <Badge variant="warning">المستفيدون</Badge>}
                        {m.issues.includes('updatedAt') && <Badge variant="warning">تاريخ التحديث</Badge>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="rounded-xl border border-[rgba(8,66,160,0.3)] bg-[rgba(8,66,160,0.08)] px-4 py-3 text-xs text-[#87a9ff] leading-6 flex gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          تُحدَّث البيانات دورياً من الجهات المنفذة والإدارات وتُراجع ربع سنوياً. البيانات الأولية الموروثة لا تتضمن حقول
          تواريخ كافية، لذلك تظهر بعض المؤشرات الزمنية فارغة حتى تُدخل التواريخ.
        </span>
      </div>
    </div>
  );
};

const MiniStat = ({ label, value, warn }: { label: string; value: number; warn?: boolean }) => (
  <div className="bg-[#252525] rounded-2xl border border-[#3e3e3e] p-4">
    <p className="text-xs text-[#b8b8b8]">{label}</p>
    <p className={`text-2xl font-bold mt-1 tabular-nums ${warn ? 'text-[#fbbf24]' : 'text-[#d4d4d4]'}`}>{formatNum(value)}</p>
  </div>
);

export const DataQualityIcon = Gauge;
