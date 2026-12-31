import { useEffect, useMemo, useState } from 'react';
import { FileBarChart, RefreshCw, Send, Printer, CalendarDays, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Card, Badge, Button } from './ui';
import { formatNum } from '../data/meta';
import { usePermissions } from '../auth';
import {
  listMonthlyReports,
  generateMonthlyReport,
  getMonthlyReport,
  publishMonthlyReport,
  type MonthlyReport,
} from '../lib/lifecycleApi';
import { ACTION_LABELS } from '../data/workflow';

const MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const pillVariant: Record<string, string> = {
  'مسودة': 'default',
  'منشور': 'success',
};

export const MonthlyReportView = () => {
  const { can, user } = usePermissions();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [reports, setReports] = useState<MonthlyReport[]>([]);
  const [selected, setSelected] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    listMonthlyReports()
      .then((d) => {
        setReports(d.items);
        if (d.items.length && !selected) setSelected(d.items[0]);
      })
      .catch(() => setReports([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const open = async (id: string) => {
    try {
      setSelected(await getMonthlyReport(id));
    } catch {
      setErr('تعذر تحميل التقرير');
    }
  };

  const generate = async () => {
    setBusy(true);
    setErr('');
    try {
      const rep = await generateMonthlyReport(year, month);
      setSelected(rep);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر إنشاء التقرير');
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    if (!selected) return;
    setBusy(true);
    setErr('');
    try {
      const rep = await publishMonthlyReport(selected.id);
      setSelected(rep);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر نشر التقرير');
    } finally {
      setBusy(false);
    }
  };

  const years = useMemo(() => {
    const y = new Set<number>([now.getFullYear(), now.getFullYear() - 1]);
    for (const r of reports) y.add(r.year);
    return [...y].sort((a, b) => b - a);
  }, [reports, now]);

  if (!can('reports:view')) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-[#d4d4d4]">التقرير الشهري الموحّد</h2>
        <Card className="p-8 text-center text-[#b8b8b8]">ليس لديك صلاحية للوصول إلى التقارير.</Card>
      </div>
    );
  }

  const snap = selected?.snapshot;

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-start justify-between gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4]">التقرير الشهري الموحّد</h2>
          <p className="text-sm text-[#b8b8b8] mt-1 max-w-3xl leading-7">
            تقرير يُعدّ آلياً من بيانات الشهر، يُعرض على المكتب التنفيذي ضمن الدورة الشهرية للمتابعة، وتُتابع قراراته في الدورة التالية.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="px-3 py-2.5 rounded-xl border border-[#3e3e3e] bg-[#252525] text-[#d4d4d4] text-sm"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="السنة"
          >
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select
            className="px-3 py-2.5 rounded-xl border border-[#3e3e3e] bg-[#252525] text-[#d4d4d4] text-sm"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            aria-label="الشهر"
          >
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <Button icon={FileBarChart} onClick={generate} disabled={busy}>
            {busy ? 'جارٍ الإعداد…' : 'إنشاء / تحديث التقرير'}
          </Button>
          {selected && (
            <Button variant="outline" icon={Printer} onClick={() => window.print()}>طباعة</Button>
          )}
        </div>
      </div>

      {err && (
        <div className="text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-4 py-3 no-print">
          {err}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="p-4 no-print h-fit">
          <h3 className="text-sm font-bold text-[#d4d4d4] mb-3">التقارير المحفوظة</h3>
          {loading ? (
            <p className="text-xs text-[#71717a]">جارٍ التحميل…</p>
          ) : reports.length === 0 ? (
            <p className="text-xs text-[#71717a] leading-6">
              لم يُنشأ أي تقرير بعد. اختر الشهر واضغط «إنشاء / تحديث التقرير».
            </p>
          ) : (
            <div className="space-y-1.5">
              {reports.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => open(r.id)}
                  className={`w-full text-right rounded-xl px-3 py-2.5 border transition-colors ${
                    selected?.id === r.id
                      ? 'bg-[rgba(8,66,160,0.18)] border-[#0842A0]'
                      : 'bg-[#2a2a2a] border-[#3e3e3e] hover:bg-[#303030]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#d4d4d4]">{MONTHS[r.month - 1]} {r.year}</span>
                    <Badge variant={pillVariant[r.status] || 'default'}>{r.status}</Badge>
                  </div>
                  <p className="text-[11px] text-[#71717a] mt-1">{r.generated_at?.slice(0, 10) || ''}</p>
                </button>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          {!selected ? (
            <Card className="p-12 text-center text-sm text-[#71717a]">
              اختر تقريراً من القائمة أو أنشئ تقريراً جديداً.
            </Card>
          ) : (
            <>
              <Card className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold text-[#d4d4d4]">{selected.title}</h3>
                    <p className="text-xs text-[#71717a] mt-1 flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5" />
                      أُعدّ في {selected.generated_at?.slice(0, 16).replace('T', ' ')} بواسطة {selected.generated_by || '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={pillVariant[selected.status] || 'default'}>{selected.status}</Badge>
                    {selected.status !== 'منشور' && can('reports:view') && (
                      <Button icon={Send} variant="outline" onClick={publish} disabled={busy}>نشر التقرير</Button>
                    )}
                  </div>
                </div>

                {snap && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mt-5">
                      <KpiBox label="إجمالي الاحتياجات" value={formatNum(snap.totals.projects)} icon={TrendingUp} />
                      <KpiBox label="حُدّثت هذا الشهر" value={formatNum(snap.totals.updatedThisMonth)} icon={RefreshCw} />
                      <KpiBox label="معتمد" value={formatNum(snap.totals.approved)} tone="text-[#4db6ac]" icon={CheckCircle2} />
                      <KpiBox label="متعثر" value={formatNum(snap.totals.stalled)} tone="text-[#f87171]" icon={AlertTriangle} />
                    </div>

                    <div className="mt-5 rounded-xl border border-[#3e3e3e] bg-[#2a2a2a] p-4">
                      <h4 className="text-sm font-bold text-[#d4d4d4] mb-2">أبرز المؤشرات</h4>
                      <ul className="space-y-1.5">
                        {snap.highlights.map((h, i) => (
                          <li key={i} className="text-sm text-[#b8b8b8] leading-7 flex gap-2">
                            <span className="text-[#87a9ff]">•</span>
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </Card>

              {snap && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card className="p-5">
                    <h4 className="text-sm font-bold text-[#d4d4d4] mb-3">توزيع الحالات</h4>
                    <div className="space-y-2">
                      {Object.entries(snap.byStatus).map(([status, count]) => (
                        <div key={status} className="flex items-center justify-between text-xs">
                          <span className="text-[#b8b8b8]">{status}</span>
                          <span className="tabular-nums text-[#d4d4d4] font-semibold">{formatNum(count)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="p-5">
                    <h4 className="text-sm font-bold text-[#d4d4d4] mb-3">توزيع المديريات</h4>
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {Object.entries(snap.byDistrict)
                        .sort((a, b) => b[1].count - a[1].count)
                        .map(([district, v]) => (
                          <div key={district} className="flex items-center justify-between text-xs">
                            <span className="text-[#b8b8b8]">{district}</span>
                            <span className="tabular-nums text-[#d4d4d4]">
                              {formatNum(v.count)}
                              {v.stalled > 0 && <span className="text-[#f87171]"> · {formatNum(v.stalled)} متعثر</span>}
                            </span>
                          </div>
                        ))}
                    </div>
                  </Card>

                  <Card className="p-5">
                    <h4 className="text-sm font-bold text-[#d4d4d4] mb-3">الحركة خلال الشهر</h4>
                    {snap.transitions.length === 0 && snap.actions.length === 0 ? (
                      <p className="text-xs text-[#71717a] leading-6">
                        لا توجد إجراءات مسجلة خلال هذا الشهر. تُسجَّل الانتقالات والملاحظات تلقائياً عند تحديث حالات الطلبات.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {snap.transitions.length > 0 && (
                          <div>
                            <p className="text-[11px] text-[#71717a] mb-1.5">الانتقالات بين الحالات</p>
                            <div className="space-y-1.5">
                              {snap.transitions.map((t) => (
                                <div key={t.status} className="flex items-center justify-between text-xs">
                                  <span className="text-[#b8b8b8]">{t.status}</span>
                                  <span className="tabular-nums text-[#87a9ff]">{formatNum(t.count)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {snap.actions.length > 0 && (
                          <div>
                            <p className="text-[11px] text-[#71717a] mb-1.5">الإجراءات</p>
                            <div className="flex flex-wrap gap-1.5">
                              {snap.actions.map((a) => (
                                <span key={a.action} className="text-[11px] bg-[#2a2a2a] border border-[#3e3e3e] rounded-full px-2.5 py-1 text-[#b8b8b8]">
                                  {ACTION_LABELS[a.action] || a.action}: {formatNum(a.count)}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>

                  <Card className="p-5">
                    <h4 className="text-sm font-bold text-[#d4d4d4] mb-3">حسب الركائز</h4>
                    <div className="space-y-2">
                      {Object.entries(snap.byPillar).map(([pillar, v]) => (
                        <div key={pillar} className="flex items-center justify-between text-xs">
                          <span className="text-[#b8b8b8]">{pillar}</span>
                          <span className="tabular-nums text-[#d4d4d4]">
                            {formatNum(v.count)} <span className="text-[#71717a]">· ${formatNum(Math.round(v.cost))}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {user?.role_name && (
        <p className="text-[11px] text-[#71717a] no-print">
          مساحة العمل: {user.role_name} — التقرير مقيّد بنطاق صلاحياتك الجغرافي والقطاعي.
        </p>
      )}
    </div>
  );
};

const KpiBox = ({ label, value, tone, icon: Icon }: { label: string; value: string; tone?: string; icon: typeof TrendingUp }) => (
  <div className="rounded-xl border border-[#3e3e3e] bg-[#2a2a2a] p-4">
    <div className="flex items-center gap-1.5 text-xs text-[#b8b8b8]">
      <Icon className="w-3.5 h-3.5" />
      {label}
    </div>
    <p className={`text-2xl font-bold mt-1 tabular-nums ${tone || 'text-[#d4d4d4]'}`}>{value}</p>
  </div>
);
