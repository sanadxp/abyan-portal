import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Card, Badge, Button, Field, inputCls, Modal, statusVariant } from './ui';
import { usePermissions } from '../auth';
import { listProposals, respondProposal, type Proposal } from '../lib/modulesApi';

const STATUS_OPTIONS = ['جديد', 'قيد المعالجة', 'تم الحل', 'مرفوض'];

export const ProposalsView = () => {
  const { can } = usePermissions();
  const [items, setItems] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState<Proposal | null>(null);
  const [status, setStatus] = useState('');
  const [response, setResponse] = useState('');
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    listProposals().then((d) => setItems(d.items)).catch(() => setItems([])).finally(() => setLoading(false));
  };
  useEffect(load, []);

  if (!can('proposals:view')) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-[#d4d4d4]">مقترحات المواطنين</h2>
        <Card className="p-8 text-center text-[#b8b8b8]">ليس لديك صلاحية للوصول إلى المقترحات.</Card>
      </div>
    );
  }

  const openRespond = (p: Proposal) => {
    setSel(p);
    setStatus(p.status);
    setResponse(p.response || '');
    setErr('');
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await respondProposal(sel!.id, { status, response });
      setSel(null);
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر الحفظ');
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h2 className="text-2xl font-bold text-[#d4d4d4]">مقترحات المواطنين</h2>
        <p className="text-sm text-[#b8b8b8] mt-1">مقترحات المواطنين الواردة عبر صفحة التواصل (مُصفاة حسب مديريتك).</p>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المرجع</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">العنوان</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المواطن</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المديرية</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الحالة</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">إجراء</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50 transition-colors">
                  <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4]">{p.ref_code}</td>
                  <td className="px-4 py-3 text-sm text-[#d4d4d4]">{p.title}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8]">{p.citizen_name || '—'}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8]">{p.district || '—'}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant((p.status as any) || 'بحاجة لدراسة')}>{p.status}</Badge></td>
                  <td className="px-4 py-3">
                    <Button variant="outline" icon={CheckCircle2} onClick={() => openRespond(p)}>رد</Button>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-[#b8b8b8]">لا توجد مقترحات</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!sel} onClose={() => setSel(null)} title={`رد على المقترح ${sel?.ref_code || ''}`} size="lg">
        {sel && (
          <form onSubmit={submit} className="space-y-4">
            <div className="text-sm text-[#b8b8b8] bg-[#2a2a2a] rounded-xl p-3 border border-[#3e3e3e]">
              <p><span className="font-medium">العنوان:</span> {sel.title}</p>
              <p className="mt-2"><span className="font-medium">الوصف:</span> {sel.description}</p>
              {sel.response && <p className="mt-2"><span className="font-medium">رد سابق:</span> {sel.response}</p>}
            </div>
            {err && <div className="text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-3 py-2">{err}</div>}
            <Field label="الحالة">
              <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="الرد">
              <textarea className={inputCls + ' min-h-[100px]'} value={response} onChange={(e) => setResponse(e.target.value)} />
            </Field>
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
