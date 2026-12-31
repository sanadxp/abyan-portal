import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  FileText,
  ClipboardCheck,
  ShieldCheck,
  Landmark,
  Hammer,
  Flag,
  Search,
  MessageSquarePlus,
} from 'lucide-react';
import type { Project, ProjectStatus } from '../data/meta';
import { formatNum } from '../data/meta';
import {
  STAGES,
  stageOf,
  STAGE_LABEL,
  STATUS_VARIANT,
  ACTION_LABELS,
  type ProjectAction,
  type StageKey,
} from '../data/workflow';
import { Card, Badge, Button, Modal, Field, inputCls, ProgressBar, priorityVariant, useDebounced } from './ui';
import { usePermissions } from '../auth';
import { listAllActions, listProjectActions, addProjectNote, transitionProject } from '../lib/lifecycleApi';
import { STATUS_LIST } from '../data/meta';
import { TRANSITION_RULES } from '../data/workflow';

const STAGE_ICONS: Record<StageKey, typeof Clock> = {
  register: ClipboardCheck,
  sector_review: Search,
  planning_review: FileText,
  admin_review: ShieldCheck,
  approval: Landmark,
  implementation: Hammer,
  closure: Flag,
};

const STAGE_STATUSES: Record<StageKey, ProjectStatus[]> = {
  register: ['مسودة', 'بانتظار المراجعة'],
  sector_review: ['قيد المراجعة القطاعية'],
  planning_review: ['قيد المراجعة التخطيطية'],
  admin_review: [],
  approval: ['بانتظار الاعتماد'],
  implementation: ['معتمد', 'قيد التنفيذ', 'متعثر'],
  closure: ['مكتمل', 'مغلق / ملغى'],
};

const statusBadge = (s: string) => STATUS_VARIANT[s as ProjectStatus] || 'default';

function fmtDate(iso?: string) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch {
    return iso.slice(0, 10);
  }
}

function ActionRow({ a }: { a: ProjectAction }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-[#333333] last:border-0">
      <div className="w-8 h-8 rounded-full bg-[rgba(8,66,160,0.15)] flex items-center justify-center text-[#87a9ff] text-xs font-bold shrink-0">
        {(a.actor || '?').slice(0, 1)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-[#d4d4d4]">{ACTION_LABELS[a.action] || a.action}</span>
          {a.to_status && a.to_status !== a.from_status && (
            <span className="text-xs text-[#b8b8b8]">
              {a.from_status || '—'} ← <span className="text-[#87a9ff]">{a.to_status}</span>
            </span>
          )}
        </div>
        {a.note && <p className="text-xs text-[#b8b8b8] mt-1 leading-6">{a.note}</p>}
        <p className="text-[11px] text-[#71717a] mt-0.5">
          {a.actor} · {fmtDate(a.created_at)}
        </p>
      </div>
    </div>
  );
}

const StageCard = ({
  stage,
  count,
  active,
  onClick,
}: {
  stage: (typeof STAGES)[number];
  count: number;
  active: boolean;
  onClick: () => void;
}) => {
  const Icon = STAGE_ICONS[stage.key];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-right rounded-2xl border p-4 transition-all ${
        active
          ? 'bg-[rgba(8,66,160,0.18)] border-[#0842A0]'
          : 'bg-[#252525] border-[#3e3e3e] hover:bg-[#2a2a2a]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#87a9ff]' : 'text-[#71717a]'}`} />
          <span className="text-xs text-[#b8b8b8]">المرحلة {stage.order}</span>
        </div>
        <span className="text-2xl font-bold tabular-nums text-[#d4d4d4]">{formatNum(count)}</span>
      </div>
      <p className="mt-1 text-sm font-semibold text-[#d4d4d4] leading-6">{stage.label}</p>
      <p className="text-[11px] text-[#71717a] mt-0.5 truncate">{stage.owner}</p>
    </button>
  );
};

const ProjectActionPanel = ({
  project,
  onClose,
  onChanged,
}: {
  project: Project;
  onClose: () => void;
  onChanged: () => void;
}) => {
  const { can } = usePermissions();
  const [actions, setActions] = useState<ProjectAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [toStatus, setToStatus] = useState<ProjectStatus>(project.status);
  const [tNote, setTNote] = useState('');
  const [executor, setExecutor] = useState(project.executor || '');
  const [plannedStart, setPlannedStart] = useState(project.planned_start || '');
  const [plannedEnd, setPlannedEnd] = useState(project.planned_end || '');
  const [actualBen, setActualBen] = useState(String(project.actual_beneficiaries || ''));
  const [progress, setProgress] = useState(String(project.progress || 0));
  const [closureType, setClosureType] = useState(project.closure_type || 'مغلق');
  const [transBusy, setTransBusy] = useState(false);

  const load = () => {
    setLoading(true);
    listProjectActions(project.id)
      .then((d) => setActions(d.items))
      .catch(() => setActions([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [project.id]);

  const canNote = can('projects:update') || can('projects:progress') || can('projects:review');
  const canTransition = canNote;

  const submit = async () => {
    if (!note.trim() || saving) return;
    setSaving(true);
    setErr('');
    try {
      await addProjectNote(project.id, note.trim());
      setNote('');
      load();
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const rule = TRANSITION_RULES[toStatus];
  const sameStatus = toStatus === project.status;

  const doTransition = async () => {
    if (sameStatus || transBusy) return;
    if (rule?.noteRequired && !tNote.trim()) {
      setErr('هذا الإجراء يتطلب ملاحظة توضيحية');
      return;
    }
    setTransBusy(true);
    setErr('');
    try {
      await transitionProject(project.id, {
        to_status: toStatus,
        note: tNote.trim(),
        progress: Number(progress) || 0,
        executor: executor.trim(),
        planned_start: plannedStart,
        planned_end: plannedEnd,
        actual_beneficiaries: Number(actualBen) || 0,
        closure_type: toStatus === 'مغلق / ملغى' ? closureType : undefined,
        closure_note: toStatus === 'مغلق / ملغى' ? tNote.trim() : undefined,
        approval_note: tNote.trim(),
      });
      setTNote('');
      load();
      onChanged();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر تنفيذ الانتقال');
    } finally {
      setTransBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`سجل إجراءات: ${project.name}`} size="xl">
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-[#2a2a2a] border border-[#3e3e3e] p-3">
            <p className="text-[11px] text-[#71717a]">الرقم المرجعي</p>
            <p className="text-sm font-semibold text-[#d4d4d4] mt-0.5">{project.ref_code || project.id}</p>
            <p className="text-[11px] text-[#71717a] mt-2">الحالة</p>
            <div className="mt-1"><Badge variant={statusBadge(project.status)}>{project.status}</Badge></div>
          </div>
          <div className="rounded-xl bg-[#2a2a2a] border border-[#3e3e3e] p-3">
            <p className="text-[11px] text-[#71717a]">المرحلة</p>
            <p className="text-sm font-semibold text-[#d4d4d4] mt-0.5">
              {STAGE_LABEL[stageOf(project.status, project.stage)]}
            </p>
            <p className="text-[11px] text-[#71717a] mt-2">المديرية والقطاع</p>
            <p className="text-sm text-[#b8b8b8] mt-0.5">{project.district} · {project.sector || '—'}</p>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-bold text-[#d4d4d4] mb-2">مسار الطلب</h4>
          <div className="flex flex-wrap gap-2">
            {STAGES.map((s) => {
              const activeStage = stageOf(project.status, project.stage) === s.key;
              const reached = s.order <= (STAGES.find((x) => x.key === stageOf(project.status, project.stage))?.order || 1);
              return (
                <span
                  key={s.key}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                    activeStage
                      ? 'bg-[rgba(8,66,160,0.25)] border-[#0842A0] text-[#87a9ff]'
                      : reached
                        ? 'bg-[rgba(77,182,172,0.12)] border-[rgba(77,182,172,0.3)] text-[#4db6ac]'
                        : 'bg-[#2a2a2a] border-[#3e3e3e] text-[#71717a]'
                  }`}
                >
                  {s.order}. {s.label}
                </span>
              );
            })}
          </div>
        </div>

        {canTransition && (
          <div className="rounded-xl border border-[rgba(8,66,160,0.35)] bg-[rgba(8,66,160,0.08)] p-4 space-y-3">
            <h4 className="text-sm font-bold text-[#d4d4d4]">نقل الطلب إلى حالة أخرى</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="الحالة الجديدة">
                <select className={inputCls} value={toStatus} onChange={(e) => setToStatus(e.target.value as ProjectStatus)}>
                  {STATUS_LIST.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </Field>
              <Field label="نسبة الإنجاز %">
                <input
                  type="number"
                  min={0}
                  max={100}
                  className={inputCls}
                  value={progress}
                  onChange={(e) => setProgress(e.target.value)}
                />
              </Field>
            </div>

            {(toStatus === 'معتمد' || toStatus === 'قيد التنفيذ') && (
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="الجهة المنفذة">
                  <input className={inputCls} value={executor} onChange={(e) => setExecutor(e.target.value)} />
                </Field>
                <Field label="تاريخ البدء المخطط">
                  <input type="date" className={inputCls} value={plannedStart} onChange={(e) => setPlannedStart(e.target.value)} />
                </Field>
                <Field label="تاريخ الانتهاء المخطط">
                  <input type="date" className={inputCls} value={plannedEnd} onChange={(e) => setPlannedEnd(e.target.value)} />
                </Field>
              </div>
            )}

            {toStatus === 'مكتمل' && (
              <Field label="المستفيدون الفعليون">
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  value={actualBen}
                  onChange={(e) => setActualBen(e.target.value)}
                />
              </Field>
            )}

            {toStatus === 'مغلق / ملغى' && (
              <Field label="نوع الإغلاق">
                <select className={inputCls} value={closureType} onChange={(e) => setClosureType(e.target.value)}>
                  <option value="مغلق">مغلق</option>
                  <option value="ملغى">ملغى</option>
                </select>
              </Field>
            )}

            <Field label={rule?.noteRequired ? 'ملاحظة الإجراء (إلزامية)' : 'ملاحظة الإجراء (اختيارية)'}>
              <textarea
                className={inputCls + ' min-h-[70px]'}
                value={tNote}
                onChange={(e) => setTNote(e.target.value)}
                placeholder={rule?.label || 'سبب الانتقال…'}
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#71717a]">
                الإجراء: {rule?.label || '—'} · يُسجَّل في سجل الإجراءات باسمك وتاريخه
              </p>
              <Button onClick={doTransition} disabled={sameStatus || transBusy}>
                {transBusy ? 'جارٍ التنفيذ…' : 'تنفيذ الانتقال'}
              </Button>
            </div>
            {sameStatus && <p className="text-[11px] text-[#71717a]">اختر حالة مختلفة عن الحالة الحالية.</p>}
          </div>
        )}

        {canNote && (
          <div className="rounded-xl border border-[#3e3e3e] bg-[#2a2a2a] p-4 space-y-3">
            <Field label="إضافة ملاحظة إدارية إلى سجل الإجراءات">
              <textarea
                className={inputCls + ' min-h-[80px]'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="اكتب الملاحظة…"
              />
            </Field>
            <div className="flex justify-end">
              <Button icon={MessageSquarePlus} onClick={submit} disabled={!note.trim() || saving}>
                {saving ? 'جارٍ الحفظ…' : 'إضافة ملاحظة'}
              </Button>
            </div>
          </div>
        )}

        {err && <p className="text-sm text-[#ffb4ab]">{err}</p>}

        <div>
          <h4 className="text-sm font-bold text-[#d4d4d4] mb-1">سجل الإجراءات (غير قابل للتعديل)</h4>
          {loading ? (
            <p className="text-sm text-[#71717a] py-4">جارٍ التحميل…</p>
          ) : actions.length === 0 ? (
            <p className="text-sm text-[#71717a] py-4">لا توجد إجراءات مسجلة بعد لهذا الطلب.</p>
          ) : (
            <div>{actions.map((a) => <ActionRow key={a.id} a={a} />)}</div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export const LifecycleView = ({ projects, reload }: { projects: Project[]; reload?: () => void }) => {
  const { inScope, can } = usePermissions();
  const [activeStage, setActiveStage] = useState<StageKey>('register');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Project | null>(null);
  const [log, setLog] = useState<(ProjectAction & { project_name?: string; project_district?: string })[]>([]);
  const [logLoading, setLogLoading] = useState(true);
  const dSearch = useDebounced(search, 200);

  useEffect(() => {
    setLogLoading(true);
    listAllActions(80)
      .then((d) => setLog(d.items))
      .catch(() => setLog([]))
      .finally(() => setLogLoading(false));
  }, []);

  const scoped = useMemo(() => projects.filter((p) => inScope(p)), [projects, inScope]);

  const byStage = useMemo(() => {
    const map: Record<StageKey, Project[]> = {
      register: [], sector_review: [], planning_review: [], admin_review: [],
      approval: [], implementation: [], closure: [],
    };
    for (const p of scoped) {
      const key = stageOf(p.status, p.stage);
      (map[key] || map.register).push(p);
    }
    return map;
  }, [scoped]);

  const stage = STAGES.find((s) => s.key === activeStage)!;

  const stageProjects = useMemo(() => {
    const q = dSearch.trim();
    const list = byStage[activeStage] || [];
    const filtered = q
      ? list.filter(
          (p) =>
            p.name.includes(q) || p.district.includes(q) || p.sector.includes(q) ||
            (p.ref_code || '').includes(q) || p.id.includes(q),
        )
      : list;
    return filtered.slice(0, 60);
  }, [byStage, activeStage, dSearch]);

  const stageConfirmed = stage.key === 'approval' || stage.key === 'admin_review';
  const stageNote: Record<StageKey, string> = {
    register: 'تُنشأ الطلبات هنا كمسودات عند منسق المديرية ثم تُرسل للمراجعة. لكل طلب رقم مرجعي فريد يُولَّد تلقائياً.',
    sector_review: 'يتحقق مسؤول القطاع من دخول الاحتياج في اختصاصه وكفاية تقييمه الفني ومطابقته للمشاريع القائمة.',
    planning_review: 'يقيّم مكتب التخطيط انسجام الاحتياج مع الخطة الاستراتيجية وأولوياتها وترتيبه بين الاحتياجات.',
    admin_review: 'مرحلة تحقق إجرائي ونظامي فقط: اختصاص الجهة المنفذة، اكتمال المرفقات والموافقات، وعدم وجود طلب مماثل قائم. لا تتضمن تقديراً للتكاليف.',
    approval: 'قرار المحافظ الرسمي: اعتماد، أو اعتماد بملاحظات، أو إعادة، أو إحالة. يُسجل القرار باسم صاحبه وتاريخه.',
    implementation: 'الجهة المنفذة المعتمدة تقود التنفيذ وتحدّث نسبة الإنجاز والمعالم والمستفيدين، ومكتب التخطيط يتابع ويراجع.',
    closure: 'توثيق محضر الاستلام والتسليم ومقارنة النتائج بالمؤشرات المعتمدة واستخلاص الدروس ثم الإغلاق الرسمي.',
  };
  const stageTableEmpty: Record<StageKey, string> = {
    register: 'لا توجد طلبات قيد الإعداد أو بانتظار بدء المراجعة.',
    sector_review: 'لا توجد طلبات قيد المراجعة القطاعية.',
    planning_review: 'لا توجد طلبات قيد المراجعة التخطيطية.',
    admin_review: 'هذه مرحلة تحقق إجرائي لا تحمل حالة مستقلة؛ تظهر طلباتها ضمن «الاعتماد» بحالة بانتظار الاعتماد.',
    approval: 'لا توجد طلبات مكتملة تنتظر قرار الاعتماد.',
    implementation: 'لا توجد مشاريع معتمدة أو قيد التنفيذ أو متعثرة.',
    closure: 'لا توجد مشاريع مكتملة أو مغلقة بعد.',
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4]">دورة حياة المشروع</h2>
          <p className="text-sm text-[#b8b8b8] mt-1 max-w-3xl leading-7">
            المراحل السبع لدورة حياة الاحتياج من تسجيله حتى إغلاقه وتقييم أثره، مع سجل إجراءات موثق لكل طلب.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#71717a]">
          <Clock className="w-4 h-4" />
          <span>{formatNum(scoped.length)} احتياج ضمن نطاقك</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {STAGES.map((s) => (
          <StageCard
            key={s.key}
            stage={s}
            count={byStage[s.key].length}
            active={activeStage === s.key}
            onClick={() => setActiveStage(s.key)}
          />
        ))}
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[rgba(8,66,160,0.2)] text-[#87a9ff] text-xs font-bold">
                {stage.order}
              </span>
              <h3 className="text-lg font-bold text-[#d4d4d4]">{stage.label}</h3>
            </div>
            <p className="text-sm text-[#b8b8b8] mt-2 leading-7 max-w-3xl">{stage.goal}</p>
            <p className="text-sm text-[#b8b8b8] mt-1 leading-7 max-w-3xl">{stageNote[stage.key]}</p>
            <p className="text-xs text-[#71717a] mt-1">المسؤول الرئيسي: {stage.owner}</p>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {STAGE_STATUSES[stage.key].map((st) => (
                <Badge key={st} variant={statusBadge(st)}>{st}</Badge>
              ))}
            </div>
          </div>
          <div className="w-full sm:w-72">
            <div className="relative">
              <Search className="w-4 h-4 text-[#71717a] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                className={inputCls + ' ps-9'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالاسم أو الرمز أو المديرية"
                aria-label="بحث في مشاريع المرحلة"
              />
            </div>
          </div>
        </div>

        {stageConfirmed && (
          <div className="mt-4 rounded-xl border border-[rgba(251,191,36,0.3)] bg-[rgba(251,191,36,0.08)] px-4 py-3 text-xs text-[#fbbf24] leading-6">
            هذه المرحلة تجمع الطلبات المكتملة التي تنتظر القرار الرسمي. يُسجَّل قرار الاعتماد أو الإغلاق باسم صاحبه وتاريخه في سجل الإجراءات.
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="border-b border-[#3e3e3e] text-xs text-[#b8b8b8]">
                <th className="px-3 py-2.5 font-semibold">المرجع</th>
                <th className="px-3 py-2.5 font-semibold">الاحتياج / المشروع</th>
                <th className="px-3 py-2.5 font-semibold">المديرية</th>
                <th className="px-3 py-2.5 font-semibold">القطاع</th>
                <th className="px-3 py-2.5 font-semibold">الأولوية</th>
                <th className="px-3 py-2.5 font-semibold">الحالة</th>
                <th className="px-3 py-2.5 font-semibold">الإنجاز</th>
                <th className="px-3 py-2.5 font-semibold">آخر إجراء</th>
                <th className="px-3 py-2.5 font-semibold"></th>
              </tr>
            </thead>
            <tbody>
              {stageProjects.map((p) => (
                <tr key={p.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50 transition-colors">
                  <td className="px-3 py-2.5 text-xs font-medium text-[#87a9ff] whitespace-nowrap">{p.ref_code || p.id}</td>
                  <td className="px-3 py-2.5 text-sm text-[#d4d4d4] max-w-[22rem]">
                    <span className="line-clamp-2 leading-6">{p.name}</span>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-[#b8b8b8] whitespace-nowrap">{p.district || '—'}</td>
                  <td className="px-3 py-2.5 text-xs text-[#b8b8b8] max-w-[12rem] truncate">{p.sector || '—'}</td>
                  <td className="px-3 py-2.5">
                    <Badge variant={priorityVariant(p.priority)}>{p.priority}</Badge>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant={statusBadge(p.status)}>{p.status}</Badge>
                  </td>
                  <td className="px-3 py-2.5 w-32">
                    <ProgressBar value={Number(p.progress) || 0} />
                  </td>
                  <td className="px-3 py-2.5 text-xs text-[#71717a] whitespace-nowrap">
                    {fmtDate(p.last_action_at || p.updatedAt)}
                  </td>
                  <td className="px-3 py-2.5">
                    <Button variant="outline" icon={FileText} onClick={() => setSelected(p)}>السجل</Button>
                  </td>
                </tr>
              ))}
              {stageProjects.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-10 text-center text-sm text-[#71717a]">
                    {stageTableEmpty[stage.key]}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {(byStage[activeStage]?.length || 0) > stageProjects.length && (
          <p className="text-xs text-[#71717a] mt-3">
            يُعرض أول {formatNum(stageProjects.length)} طلباً من أصل {formatNum(byStage[activeStage].length)}. استخدم البحث لتضييق النتائج.
          </p>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-bold text-[#d4d4d4]">سجل الإجراءات الأخير</h3>
          <span className="text-xs text-[#71717a]">غير قابل للتعديل أو الحذف</span>
        </div>
        {logLoading ? (
          <p className="text-sm text-[#71717a] py-4">جارٍ التحميل…</p>
        ) : log.length === 0 ? (
          <p className="text-sm text-[#71717a] py-4">
            {can('projects:view')
              ? 'لم تُسجَّل إجراءات بعد. تظهر هنا كل عمليات التسجيل والمراجعة والاعتماد والانتقال بين الحالات.'
              : 'سجل الإجراءات متاح للمستخدمين المخولين.'}
          </p>
        ) : (
          <div className="grid gap-x-8 md:grid-cols-2">
            {log.slice(0, 24).map((a) => (
              <div key={a.id} className="flex items-start gap-3 py-2.5 border-b border-[#333333]">
                <div className="w-7 h-7 rounded-full bg-[rgba(8,66,160,0.15)] flex items-center justify-center text-[#87a9ff] text-[11px] font-bold shrink-0">
                  {(a.actor || '?').slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#d4d4d4]">
                    <span className="font-semibold">{a.actor}</span> · {ACTION_LABELS[a.action] || a.action}
                    {a.project_name ? ` — ${a.project_name}` : ''}
                  </p>
                  {a.note && <p className="text-[11px] text-[#b8b8b8] mt-0.5 line-clamp-2 leading-5">{a.note}</p>}
                  <p className="text-[11px] text-[#71717a] mt-0.5">
                    {a.project_district ? `${a.project_district} · ` : ''}{fmtDate(a.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {selected && (
        <ProjectActionPanel
          project={selected}
          onClose={() => setSelected(null)}
          onChanged={() => { reload?.(); }}
        />
      )}
    </div>
  );
};

// لوحة اعتماد الطلبات — للاطلاع على ملخص المراجعات قبل القرار (المادّة 7.6)
export const ApprovalBoardView = ({ projects }: { projects: Project[] }) => {
  const { inScope } = usePermissions();
  const pending = useMemo(
    () => projects.filter((p) => inScope(p) && (p.status === 'بانتظار الاعتماد' || p.status === 'معتمد')).slice(0, 100),
    [projects, inScope],
  );
  const approved = pending.filter((p) => p.status === 'معتمد').length;
  return (
    <div className="space-y-6 animate-in">
      <div>
        <h2 className="text-2xl font-bold text-[#d4d4d4]">لوحة الاعتماد</h2>
        <p className="text-sm text-[#b8b8b8] mt-1 max-w-3xl leading-7">
          الطلبات التي أكملت المراجعات القطاعية والتخطيطية والإدارية، والمعروضة على صاحب القرار. يُسجَّل القرار باسمه وتاريخه.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-[#b8b8b8]">بانتظار الاعتماد</p>
          <p className="text-3xl font-bold text-[#fbbf24] mt-1">{formatNum(pending.length - approved)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#b8b8b8]">معتمد</p>
          <p className="text-3xl font-bold text-[#4db6ac] mt-1">{formatNum(approved)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#b8b8b8]">إجمالي المعروض</p>
          <p className="text-3xl font-bold text-[#d4d4d4] mt-1">{formatNum(pending.length)}</p>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المرجع</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الطلب</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المديرية</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الركيزة</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">التكلفة</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((p) => (
                <tr key={p.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50">
                  <td className="px-4 py-3 text-xs text-[#87a9ff] whitespace-nowrap">{p.ref_code || p.id}</td>
                  <td className="px-4 py-3 text-sm text-[#d4d4d4] max-w-[26rem]">
                    <span className="line-clamp-2 leading-6">{p.name}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#b8b8b8] whitespace-nowrap">{p.district}</td>
                  <td className="px-4 py-3 text-xs text-[#b8b8b8]">{p.pillar}</td>
                  <td className="px-4 py-3 text-xs text-[#b8b8b8] whitespace-nowrap">{formatNum(Number(p.cost) || 0)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={statusBadge(p.status)}>{p.status}</Badge>
                  </td>
                </tr>
              ))}
              {pending.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-[#71717a]">لا توجد طلبات بانتظار الاعتماد حالياً.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
