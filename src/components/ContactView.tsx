import { useState } from 'react';
import { Mail, Phone, MapPin, Send, CheckCircle2, MessageSquareWarning, Lightbulb } from 'lucide-react';
import { Card, Button, Field, inputCls } from './ui';
import { DISTRICTS } from '../data/meta';
import { submitComplaint, submitProposal } from '../lib/modulesApi';

const PublicForm = ({ kind }: { kind: 'complaint' | 'proposal' }) => {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [district, setDistrict] = useState(DISTRICTS[0]);
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [sent, setSent] = useState(false);
  const [refCode, setRefCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sector, setSector] = useState('');
  const isComplaint = kind === 'complaint';
  const titleLabel = isComplaint ? 'موضوع الشكوى' : 'عنوان المقترح';
  const titlePlaceholder = isComplaint ? 'مثال: تعثر في تنفيذ مشروع' : 'مثال: مقترح إنشاء وحدة صحية';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!name.trim() || !detail.trim()) return;
    setBusy(true);
    try {
      let res: { ref_code?: string };
      if (isComplaint) {
        res = await submitComplaint({ name, contact, district, sector, subject: title, message: detail });
      } else {
        res = await submitProposal({ name, contact, district, sector, title, message: detail });
      }
      setRefCode(res?.ref_code || '');
      setSent(true);
      setSector('');
      setName('');
      setContact('');
      setDistrict(DISTRICTS[0]);
      setTitle('');
      setDetail('');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'تعذر الإرسال');
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-10 text-[#87a9ff]">
        <CheckCircle2 className="w-12 h-12 mb-3" />
        <p className="text-lg font-bold text-[#d4d4d4]">تم استلام {isComplaint ? 'شكواك' : 'مقترحك'} بنجاح</p>
        <p className="text-sm text-[#b8b8b8] mt-1">شكراً لمشاركتك؛ ستتم متابعة الطلب من قبل الجهة المختصة.</p>
        {refCode && (
          <div className="mt-4 rounded-xl border border-[rgba(8,66,160,0.35)] bg-[rgba(8,66,160,0.1)] px-5 py-3">
            <p className="text-xs text-[#b8b8b8]">رقمك المرجعي لمتابعة الطلب</p>
            <p className="text-2xl font-bold text-[#87a9ff] tracking-wider mt-1" dir="ltr">{refCode}</p>
            <p className="text-[11px] text-[#71717a] mt-1">احفظ الرقم واستخدمه في صفحة «تتبّع الطلب» لمعرفة حالة طلبك والرد الرسمي عليه.</p>
          </div>
        )}
        <Button variant="outline" className="mt-4" onClick={() => setSent(false)}>
          تقديم {isComplaint ? 'شكوى' : 'مقترح'} آخر
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="الاسم">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم الكامل" />
        </Field>
        <Field label="وسيلة التواصل (بريد/هاتف)">
          <input className={inputCls} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="اختياري" dir="ltr" />
        </Field>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="المديرية">
          <select className={inputCls} value={district} onChange={(e) => setDistrict(e.target.value)}>
            {DISTRICTS.filter((d) => d !== 'كل المديريات').map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>
        <Field label="القطاع المعني">
          <input
            className={inputCls}
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            placeholder="مثال: المياه والصرف الصحي"
          />
        </Field>
      </div>
      <Field label={titleLabel}>
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={titlePlaceholder} />
      </Field>
      <Field label={isComplaint ? 'تفاصيل الشكوى' : 'تفاصيل المقترح'}>
        <textarea rows={5} className={inputCls} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="اكتب التفاصيل هنا..." />
      </Field>
      {err && <p className="text-sm text-[#ffb4ab]">{err}</p>}
      <div className="flex justify-end">
        <Button type="submit" icon={Send} disabled={busy}>
          {busy ? 'جارٍ الإرسال...' : isComplaint ? 'إرسال الشكوى' : 'إرسال المقترح'}
        </Button>
      </div>
    </form>
  );
};

export const ContactView = () => {
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cMessage, setCMessage] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !cEmail.trim() || !cMessage.trim()) return;
    setSent(true);
    setCName('');
    setCEmail('');
    setCMessage('');
  };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h2 className="text-2xl font-bold text-[#d4d4d4] flex items-center gap-2">
          <Mail className="w-6 h-6 text-[#87a9ff]" />
          تواصل معنا
        </h2>
        <p className="text-sm text-[#b8b8b8] mt-1">يسعدنا تلقي استفساراتكم وملاحظاتكم، وشكاواكم ومقترحاتكم حول بوابة أبين للتنمية.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-4">
          <Card className="p-5 flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[rgba(8,66,160,0.15)] text-[#87a9ff]">
              <MapPin className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#d4d4d4]">العنوان</p>
              <p className="text-sm text-[#b8b8b8] mt-0.5">محافظة أبين — مركز المحافظة</p>
            </div>
          </Card>
          <Card className="p-5 flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[rgba(8,66,160,0.15)] text-[#87a9ff]">
              <Phone className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#d4d4d4]">الهاتف</p>
              <p className="text-sm text-[#b8b8b8] mt-0.5" dir="ltr">+967 XXX XXX XXX</p>
            </div>
          </Card>
          <Card className="p-5 flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[rgba(8,66,160,0.15)] text-[#87a9ff]">
              <Mail className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#d4d4d4]">البريد الإلكتروني</p>
              <p className="text-sm text-[#b8b8b8] mt-0.5" dir="ltr">info@abyan.gov.ye</p>
            </div>
          </Card>
        </div>

        <Card className="lg:col-span-2 p-6">
          {sent ? (
            <div className="flex flex-col items-center justify-center text-center py-12 text-[#87a9ff]">
              <CheckCircle2 className="w-14 h-14 mb-3" />
              <p className="text-lg font-bold text-[#d4d4d4]">تم إرسال رسالتك بنجاح</p>
              <p className="text-sm text-[#b8b8b8] mt-1">شكراً لتواصلك معنا، سنرد عليك في أقرب وقت.</p>
              <Button variant="outline" className="mt-4" onClick={() => setSent(false)}>
                إرسال رسالة أخرى
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Field label="الاسم">
                <input className={inputCls} value={cName} onChange={(e) => setCName(e.target.value)} placeholder="الاسم الكامل" />
              </Field>
              <Field label="البريد الإلكتروني">
                <input type="email" className={inputCls} value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="example@domain.com" dir="ltr" />
              </Field>
              <Field label="الرسالة">
                <textarea rows={5} className={inputCls} value={cMessage} onChange={(e) => setCMessage(e.target.value)} placeholder="اكتب رسالتك هنا..." />
              </Field>
              <div className="flex justify-end">
                <Button type="submit" icon={Send}>
                  إرسال
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="text-lg font-bold text-[#d4d4d4] flex items-center gap-2 mb-4">
            <MessageSquareWarning className="w-5 h-5 text-[#fbbf24]" />
            تقديم شكوى
          </h3>
          <p className="text-sm text-[#b8b8b8] mb-4">يمكنك تقديم شكوى حول أي مشروع أو خدمة دون تسجيل دخول.</p>
          <PublicForm kind="complaint" />
        </Card>
        <Card className="p-6">
          <h3 className="text-lg font-bold text-[#d4d4d4] flex items-center gap-2 mb-4">
            <Lightbulb className="w-5 h-5 text-[#87a9ff]" />
            مقترح مواطن
          </h3>
          <p className="text-sm text-[#b8b8b8] mb-4">شاركنا أفكارك ومقترحاتك التطويرية للمحافظة.</p>
          <PublicForm kind="proposal" />
        </Card>
      </div>
    </div>
  );
};
