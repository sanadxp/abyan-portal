import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Handshake,
  Map as MapIcon,
  Plus,
  Pencil,
  Trash2,
  Building2,
  RefreshCw,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import { Card, Badge, Button, Modal, Field, inputCls, useDebounced } from './ui';
import { usePermissions } from '../auth';
import { DISTRICTS, PILLARS, formatNum } from '../data/meta';
import { listProjects } from '../lib/projectsApi';
import {
  listPartners,
  createCommitment,
  updateCommitment,
  deleteCommitment,
  listCommitments,
  getMatchingMatrix,
  type Partner,
  type Commitment,
  type MatrixRow,
} from '../lib/lifecycleApi';

const COMMITMENT_STATUSES = ['قيد الدراسة', 'معتمد', 'قيد التنفيذ', 'منجز', 'متأخر', 'ملغى'];

const statusVariant: Record<string, string> = {
  'قيد الدراسة': 'default',
  'معتمد': 'primary',
  'قيد التنفيذ': 'warning',
  'منجز': 'success',
  'متأخر': 'danger',
  'ملغى': 'default',
};

const emptyCommitment = (): Partial<Commitment> => ({
  partner_id: '',
  partner_name: '',
  contact: '',
  project_id: '',
  district: DISTRICTS[0],
  sector: '',
  pillar: '',
  milestones: '',
  status: 'قيد الدراسة',
  notes: '',
});

type Tab = 'commitments' | 'matrix' | 'partners';

export const PartnersView = () => {
  const { can, isGlobal, user } = usePermissions();
  const canManage = can('commitments:manage');
  const [tab, setTab] = useState<Tab>('commitments');
  const [partners, setPartners] = useState<Partner[]>([]);
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string; district: string; sector: string; pillar: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState<Partial<Commitment> | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const dSearch = useDebounced(search, 200);

  const load = () => {
    setLoading(true);
    setErr('');
    Promise.all([
      listPartners().then((d) => setPartners(d.items)).catch(() => setPartners([])),
      listCommitments().then((d) => setCommitments(d.items)).catch(() => setCommitments([])),
      getMatchingMatrix().then((d) => setMatrix(d.items)).catch(() => setMatrix([])),
      listProjects().then((d) => setProjects(d)).catch(() => setProjects([])),
    ])
      .catch(() => setErr('تعذر تحميل بيانات الشركاء'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const filtered = useMemo(() => {
    const q = dSearch.trim();
    return commitments.filter(
      (c) =>
        !q ||
        c.partner_name.includes(q) ||
        c.district.includes(q) ||
        (c.sector || '').includes(q) ||
        (c.notes || '').includes(q),
    );
  }, [commitments, dSearch]);

  const stats = useMemo(() => {
    const active = commitments.filter((c) => c.status === 'قيد التنفيذ' || c.status === 'معتمد').length;
    const late = commitments.filter((c) => c.status === 'متأخر').length;
    const done = commitments.filter((c) => c.status === 'منجز').length;
    const uncovered = matrix.filter((m) => m.needs > 0 && m.activeCommitments === 0).length;
    return { total: commitments.length, active, late, done, uncovered, partners: partners.length };
  }, [commitments, matrix, partners]);

  const sectorOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects) if (p.sector) set.add(p.sector);
    return [...set].sort((a, b) => a.localeCompare(b, 'ar'));
  }, [projects]);

  const projectOptions = useMemo(() => {
    if (!editing) return [];
    return projects
      .filter((p) => (!editing.district || p.district === editing.district))
      .slice(0, 200);
  }, [projects, editing]);

  const openNew = () => {
    setEditing(emptyCommitment());
  };

  const openEdit = (c: Commitment) => setEditing({ ...c });

  const save = async () => {
    if (!editing) return;
    if (!editing.partner_name && !editing.partner_id) { setErr('اسم الجهة مطلوب'); return; }
    if (!editing.district) { setErr('المديرية مطلوبة'); return; }
    setSaving(true);
    setErr('');
    try {
      const partner = partners.find((p) => p.id === editing.partner_id);
      const payload: Partial<Commitment> = {
        ...editing,
        partner_name: editing.partner_name || partner?.name || '',
      };
      if (editing.id) await updateCommitment(editing.id, payload);
      else await createCommitment(payload);
      setEditing(null);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c: Commitment) => {
    if (!window.confirm(`حذف تعهد «${c.partner_name}» في ${c.district}؟`)) return;
    try {
      await deleteCommitment(c.id);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر الحذف');
    }
  };

  const matrixByDistrict = useMemo(() => {
    const map = new Map<string, MapRow[]>();
    for (const r of matrix) {
      if (!map.has(r.district)) map.set(r.district, []);
      map.get(r.district)!.push(r);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [matrix]);

  const tabs: { id: Tab; label: string; icon: typeof Handshake; count?: number }[] = [
    { id: 'commitments', label: 'سجل التعهدات', icon: Handshake, count: commitments.length },
    { id: 'matrix', label: 'مصفوفة المواءمة', icon: MapIcon, count: matrix.length },
    { id: 'partners', label: 'سجل الشركاء', icon: Building2, count: partners.length },
  ];

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4]">الشركاء والتعهدات</h2>
          <p className="text-sm text-[#b8b8b8] mt-1 max-w-3xl leading-7">
            سجل التعهدات ومصفوفة المواءمة بين احتياجات المديريات والشركاء العاملين فيها، ضمن نطاقك الجغرافي والقطاعي
            {user?.role_name ? ` (${user.role_name})` : ''}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" icon={RefreshCw} onClick={load}>تحديث</Button>
          {canManage && (
            <Button icon={Plus} onClick={openNew}>تعهد جديد</Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <StatCard label="إجمالي التعهدات" value={stats.total} />
        <StatCard label="تعهدات نشطة" value={stats.active} accent="text-[#fbbf24]" />
        <StatCard label="تعهدات متأخرة" value={stats.late} accent="text-[#f87171]" />
        <StatCard label="تعهدات منجزة" value={stats.done} accent="text-[#4db6ac]" />
        <StatCard label="مواضع دون تغطية" value={stats.uncovered} accent="text-[#87a9ff]" />
      </div>

      {err && (
        <div className="text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-4 py-3">
          {err}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-[#3e3e3e]">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-[#0842A0] text-[#87a9ff]'
                  : 'border-transparent text-[#b8b8b8] hover:text-[#d4d4d4]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
              {t.count != null && (
                <span className="text-[11px] bg-[#2a2a2a] rounded-full px-2 py-0.5">{formatNum(t.count)}</span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'commitments' && (
        <Card className="overflow-hidden">
          <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#333333]">
            <div className="relative w-full sm:w-80">
              <input
                className={inputCls}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث في التعهدات…"
                aria-label="بحث في التعهدات"
              />
            </div>
            <span className="text-xs text-[#71717a]">{formatNum(filtered.length)} تعهد</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right">
              <thead>
                <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                  <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الجهة</th>
                  <th className="px-4 py-3 font-semibold text-[#b8b8b8]">مسؤول الاتصال</th>
                  <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المديرية</th>
                  <th className="px-4 py-3 font-semibold text-[#b8b8b8]">القطاع</th>
                  <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المعالم</th>
                  <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الحالة</th>
                  <th className="px-4 py-3 font-semibold text-[#b8b8b8]">إجراء</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50">
                    <td className="px-4 py-3 text-sm text-[#d4d4d4] font-medium">{c.partner_name || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8]">{c.contact || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8] whitespace-nowrap">{c.district}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8] max-w-[14rem] truncate">{c.sector || c.pillar || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8] max-w-[16rem] truncate">{c.milestones || '—'}</td>
                    <td className="px-4 py-3"><Badge variant={statusVariant[c.status] || 'default'}>{c.status}</Badge></td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <div className="flex gap-1.5">
                          <Button variant="outline" icon={Pencil} onClick={() => openEdit(c)}>تعديل</Button>
                          <Button variant="ghost" icon={Trash2} onClick={() => remove(c)}>حذف</Button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#71717a]">للقراءة فقط</span>
                      )}
                    </td>
                  </tr>
                ))}
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#71717a]">
                      لا توجد تعهدات مسجلة ضمن نطاقك بعد.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'matrix' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[rgba(8,66,160,0.3)] bg-[rgba(8,66,160,0.08)] px-4 py-3 text-xs text-[#87a9ff] leading-6">
            تُقرأ المصفوفة بوصفها خريطة للفجوات يُبنى عليها توزيع الأدوار بين الشركاء، لا بوصفها أرقام إنجاز.
          </div>
          {matrixByDistrict.map(([district, rows]) => (
            <Card key={district} className="overflow-hidden">
              <div className="px-4 py-3 bg-[#2a2a2a] border-b border-[#333333] flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#d4d4d4]">مديرية {district}</h4>
                <span className="text-[11px] text-[#71717a]">{formatNum(rows.reduce((s, r) => s + r.needs, 0))} احتياج</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right">
                  <thead>
                    <tr className="border-b border-[#333333] text-xs text-[#b8b8b8]">
                      <th className="px-4 py-2.5 font-semibold">الركيزة</th>
                      <th className="px-4 py-2.5 font-semibold">الاحتياجات</th>
                      <th className="px-4 py-2.5 font-semibold">معتمد</th>
                      <th className="px-4 py-2.5 font-semibold">قيد التنفيذ</th>
                      <th className="px-4 py-2.5 font-semibold">متعثر</th>
                      <th className="px-4 py-2.5 font-semibold">التعهدات النشطة</th>
                      <th className="px-4 py-2.5 font-semibold">الفجوة</th>
                      <th className="px-4 py-2.5 font-semibold w-40">التغطية</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={`${r.district}-${r.pillar}`} className="border-b border-[#333333]">
                        <td className="px-4 py-2.5 text-xs font-semibold text-[#d4d4d4]">{r.pillar}</td>
                        <td className="px-4 py-2.5 text-xs text-[#b8b8b8] tabular-nums">{formatNum(r.needs)}</td>
                        <td className="px-4 py-2.5 text-xs text-[#4db6ac] tabular-nums">{formatNum(r.approved)}</td>
                        <td className="px-4 py-2.5 text-xs text-[#fbbf24] tabular-nums">{formatNum(r.inProgress)}</td>
                        <td className="px-4 py-2.5 text-xs text-[#f87171] tabular-nums">{formatNum(r.stalled)}</td>
                        <td className="px-4 py-2.5 text-xs text-[#87a9ff] tabular-nums">{formatNum(r.activeCommitments)}</td>
                        <td className="px-4 py-2.5 text-xs text-[#b8b8b8] tabular-nums">{formatNum(r.gap)}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-[#2a2a2a] rounded-full overflow-hidden">
                              <div
                                className={`h-2 rounded-full ${r.coverage >= 60 ? 'bg-[#4db6ac]' : r.coverage > 0 ? 'bg-[#fbbf24]' : 'bg-[#3c3c3c]'}`}
                                style={{ width: `${Math.min(100, r.coverage)}%` }}
                              />
                            </div>
                            <span className="text-[11px] text-[#b8b8b8] tabular-nums w-10 text-left">{r.coverage}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
          {!loading && matrix.length === 0 && (
            <Card className="p-12 text-center text-sm text-[#71717a]">لا توجد بيانات كافية لبناء المصفوفة ضمن نطاقك.</Card>
          )}
        </div>
      )}

      {tab === 'partners' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {partners.map((p) => (
            <Card key={p.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-[#d4d4d4] leading-snug">{p.name}</h3>
                <Badge variant={p.type === 'un' ? 'info' : 'primary'}>{p.type_label || (p.type === 'un' ? 'أممية' : 'دولية')}</Badge>
              </div>
              <div>
                <span className="block text-[#71717a] text-xs mb-0.5">القطاعات</span>
                <span className="text-sm text-[#b8b8b8] leading-6">{p.sectors || '—'}</span>
              </div>
              <div>
                <span className="block text-[#71717a] text-xs mb-0.5">المديريات المستهدفة</span>
                <span className="text-sm text-[#b8b8b8] leading-6">{p.districts || '—'}</span>
              </div>
              <div className="border-t border-[#333333] pt-3 flex items-center justify-between text-xs text-[#71717a]">
                <span>{p.contact || '—'}</span>
                <span className="inline-flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  {formatNum(p.commitments || 0)} تعهد
                </span>
              </div>
            </Card>
          ))}
          {!loading && partners.length === 0 && (
            <Card className="p-12 text-center text-sm text-[#71717a] col-span-full">سجل الشركاء فارغ.</Card>
          )}
        </div>
      )}

      {editing && (
        <Modal open onClose={() => setEditing(null)} title={editing.id ? 'تعديل تعهد' : 'تسجيل تعهد جديد'} size="lg">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الجهة الشريكة">
                <select
                  className={inputCls}
                  value={editing.partner_id || ''}
                  onChange={(e) => {
                    const p = partners.find((x) => x.id === e.target.value);
                    setEditing((c) => ({ ...c, partner_id: e.target.value, partner_name: p?.name || c?.partner_name || '' }));
                  }}
                >
                  <option value="">— اختر جهة من سجل الشركاء —</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="أو اكتب اسم الجهة">
                <input
                  className={inputCls}
                  value={editing.partner_name || ''}
                  onChange={(e) => setEditing((c) => ({ ...c, partner_name: e.target.value }))}
                  placeholder="اسم الجهة"
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="مسؤول الاتصال">
                <input
                  className={inputCls}
                  value={editing.contact || ''}
                  onChange={(e) => setEditing((c) => ({ ...c, contact: e.target.value }))}
                  placeholder="الاسم / الهاتف / البريد"
                />
              </Field>
              <Field label="المديرية المستهدفة">
                <select
                  className={inputCls}
                  value={editing.district || ''}
                  onChange={(e) => setEditing((c) => ({ ...c, district: e.target.value, project_id: '' }))}
                  disabled={!isGlobal && !!user?.scope?.districts?.length && user.scope.districts.length === 1}
                >
                  {DISTRICTS.filter((d) => d !== 'كل المديريات').map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="القطاع الفرعي">
                <input
                  className={inputCls}
                  value={editing.sector || ''}
                  onChange={(e) => setEditing((c) => ({ ...c, sector: e.target.value }))}
                  list="sector-list-partners"
                  placeholder="مثال: المياه والصرف الصحي"
                />
                <datalist id="sector-list-partners">
                  {sectorOptions.map((s) => <option key={s} value={s} />)}
                </datalist>
              </Field>
              <Field label="الركيزة">
                <select
                  className={inputCls}
                  value={editing.pillar || ''}
                  onChange={(e) => setEditing((c) => ({ ...c, pillar: e.target.value }))}
                >
                  <option value="">— اختياري —</option>
                  {PILLARS.map((p) => <option key={p.id} value={p.id}>{p.id} — {p.name.slice(0, 40)}</option>)}
                </select>
              </Field>
            </div>
            <Field label="ربط باحتياج معتمد (اختياري)">
              <select
                className={inputCls}
                value={editing.project_id || ''}
                onChange={(e) => setEditing((c) => ({ ...c, project_id: e.target.value }))}
              >
                <option value="">— دون ربط —</option>
                {projectOptions.map((p) => (
                  <option key={p.id} value={p.id}>{p.name.slice(0, 70)}</option>
                ))}
              </select>
            </Field>
            <Field label="المعالم الرئيسية">
              <textarea
                className={inputCls + ' min-h-[70px]'}
                value={editing.milestones || ''}
                onChange={(e) => setEditing((c) => ({ ...c, milestones: e.target.value }))}
                placeholder="المعالم والتواريخ المتفق عليها…"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الحالة">
                <select
                  className={inputCls}
                  value={editing.status || 'قيد الدراسة'}
                  onChange={(e) => setEditing((c) => ({ ...c, status: e.target.value }))}
                >
                  {COMMITMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="ملاحظات">
                <input
                  className={inputCls}
                  value={editing.notes || ''}
                  onChange={(e) => setEditing((c) => ({ ...c, notes: e.target.value }))}
                />
              </Field>
            </div>
            {err && <p className="text-sm text-[#ffb4ab]">{err}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>إلغاء</Button>
              <Button onClick={save} disabled={saving}>{saving ? 'جارٍ الحفظ…' : 'حفظ التعهد'}</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

type MapRow = MatrixRow;

const StatCard = ({ label, value, accent }: { label: string; value: number; accent?: string }) => (
  <Card className="p-4">
    <p className="text-xs text-[#b8b8b8]">{label}</p>
    <p className={`text-2xl font-bold mt-1 ${accent || 'text-[#d4d4d4]'}`}>{formatNum(value)}</p>
  </Card>
);

export const PartnersEmptyState = ({ children }: { children: ReactNode }) => (
  <div className="p-8 text-center text-sm text-[#71717a]">
    <AlertCircle className="w-6 h-6 mx-auto mb-2" />
    {children}
  </div>
);
