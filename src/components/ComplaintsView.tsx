import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Megaphone } from 'lucide-react';
import { Card, Badge, Button, Field, inputCls, Modal, statusVariant } from './ui';
import { usePermissions } from '../auth';
import { listComplaints, respondComplaint, type Complaint } from '../lib/modulesApi';

const STATUS_OPTIONS = ['جديد', 'قيد المعالجة', 'تم الحل', 'مرفوض', 'مغلق'];

export const ComplaintsView = () => {
  const { can } = usePermissions();
  const [items, setItems] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState<Complaint | null>(null);
  const [status, setStatus] = useState('');
  const [response, setResponse] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [published, setPublished] = useState(false);
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    listComplaints().then((d) => setItems(d.items)).catch(() => setItems([])).finally(() => setLoading(false));
  };
  useEffect(load, []);

  if (!can('complaints:view')) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-[#d4d4d4]">الشكاوي</h2>
        <Card className="p-8 text-center text-[#b8b8b8]">ليس لديك صلاحية للوصول إلى الشكاوي.</Card>
      </div>
    );
  }

  const openRespond = (c: Complaint) => {
    setSel(c);
    setStatus(c.status);
    setResponse(c.response || '');
    setDueDate(c.due_date || '');
    setPublished(Number(c.published || 0) === 1);
    setErr('');
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await respondComplaint(sel!.id, { status, response, published, due_date: dueDate });
      setSel(null);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر الحفظ');
    }
  };

  const dueLabel = (c: Complaint) => {
    if (!c.due_date) return '—';
    if (Number(c.published || 0) === 1) return `${c.due_date} · منشور`;
    if (c.overdue) return `${c.due_date} · متأخر`;
    return c.due_date;
  };
  const dueCls = (c: Complaint) => {
    if (Number(c.published || 0) === 1) return 'text-[#4db6ac]';
    if (c.overdue) return 'text-[#f87171]';
    return 'text-[#b8b8b8]';
  };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h2 className="text-2xl font-bold text-[#d4d4d4]">الشكاوي</h2>
        <p className="text-sm text-[#b8b8b8] mt-1 leading-7 max-w-3xl">
          شكاوي المواطنين الواردة عبر صفحة التواصل، مُصفاة حسب مديريتك وقطاعك. لكل طلب رقم مرجعي ومهلة للرد، ويُنشر الرد الرسمي بعد اعتماده دون بيانات شخصية.
        </p>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المرجع</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المواطن</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المديرية</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">القطاع</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الموعد / النشر</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الحالة</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">إجراء</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50 transition-colors">
                  <td className="px-4 py-3 text-xs font-medium text-[#87a9ff] whitespace-nowrap">{c.ref_code}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8]">{c.citizen_name || '—'}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8]">{c.district || '—'}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8] max-w-[12rem] truncate">{c.sector || c.category || '—'}</td>
                  <td className={`px-4 py-3 text-xs whitespace-nowrap ${dueCls(c)}`}>
                    <span className="inline-flex items-center gap-1">
                      {c.overdue && Number(c.published || 0) !== 1 && <AlertTriangle className="w-3.5 h-3.5" />}
                      {Number(c.published || 0) === 1 && <Megaphone className="w-3.5 h-3.5" />}
                      {dueLabel(c)}
                    </span>
                  </td>
                  <td className="px-4 py-3"><Badge variant={statusVariant((c.status as any) || 'مسودة')}>{c.status}</Badge></td>
                  <td className="px-4 py-3">
                    <Button variant="outline" icon={CheckCircle2} onClick={() => openRespond(c)}>رد</Button>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-[#b8b8b8]">لا توجد شكاوي ضمن نطاقك</td></tr>
              )}
              {loading && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-[#71717a]">جارٍ التحميل…</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!sel} onClose={() => setSel(null)} title={`رد على الشكوى ${sel?.ref_code || ''}`} size="lg">
        {sel && (
          <form onSubmit={submit} className="space-y-4">
            <div className="text-sm text-[#b8b8b8] bg-[#2a2a2a] rounded-xl p-3 border border-[#3e3e3e] space-y-1.5">
              <p><span className="font-medium">الوصف:</span> {sel.description}</p>
              <p className="text-xs text-[#71717a]">المديرية: {sel.district || '—'} · القطاع: {sel.sector || '—'} · قُدم في {sel.created_at?.slice(0, 10)}</p>
              {sel.response && <p className="mt-2"><span className="font-medium">رد سابق:</span> {sel.response}</p>}
            </div>
            {err && <div className="text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-3 py-2">{err}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الحالة">
                <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="الموعد النهائي للرد">
                <input type="date" className={inputCls} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </Field>
            </div>
            <Field label="الرد الرسمي">
              <textarea className={inputCls + ' min-h-[100px]'} value={response} onChange={(e) => setResponse(e.target.value)} />
            </Field>
            <label className="flex items-start gap-2 text-sm text-[#b8b8b8] cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 accent-[#0842A0]"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
              />
              <span>
                نشر الرد رسمياً في صفحة «تتبّع الطلب» (يظهر دون اسم مقدم الطلب أو بيانات اتصاله).
              </span>
            </label>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => setSel(null)}>إلغاء</Button>
              <Button type="submit">حفظ الرد</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
