import { useState, useEffect } from 'react';
import { Search, AlertTriangle, Send } from 'lucide-react';
import { Card, Badge, Button, inputCls } from './ui';
import { trackRequest, listPublicResponses, type TrackedRequest, type PublishedResponse } from '../lib/lifecycleApi';
import { usePermissions } from '../auth';

const STATUS_VARIANT: Record<string, string> = {
  'جديد': 'info',
  'قيد المعالجة': 'warning',
  'تم الحل': 'success',
  'مرفوض': 'danger',
  'مغلق': 'default',
};

export const TrackRequestView = () => {
  const { can } = usePermissions();
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<TrackedRequest | null>(null);
  const [tab, setTab] = useState<'complaints' | 'proposals'>('complaints');
  const [published, setPublished] = useState<PublishedResponse[]>([]);
  const [loadingPub, setLoadingPub] = useState(true);

  useEffect(() => {
    setLoadingPub(true);
    listPublicResponses(tab)
      .then((d) => setPublished(d.items))
      .catch(() => setPublished([]))
      .finally(() => setLoadingPub(false));
  }, [tab]);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ref.trim()) return;
    setBusy(true);
    setErr('');
    setResult(null);
    try {
      setResult(await trackRequest(ref.trim()));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'تعذر البحث');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h2 className="text-2xl font-bold text-[#d4d4d4]">تتبّع الطلب</h2>
        <p className="text-sm text-[#b8b8b8] mt-1 max-w-3xl leading-7">
          أدخل الرقم المرجعي الذي حصلت عليه عند تقديم الشكوى أو المقترح لمعرفة مرحلة الطلب الحالية، والجهة المعالجة،
          والموعد المتوقع للرد. يظهر الرد الرسمي كما هو موثق دون وساطة.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={search} className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[240px]">
            <label className="block text-sm font-medium text-[#b8b8b8] mb-1.5" htmlFor="track-ref">
              الرقم المرجعي
            </label>
            <input
              id="track-ref"
              className={inputCls}
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="مثال: C-20261230-A1B2 أو P-20261230-C3D4"
            />
          </div>
          <Button type="submit" icon={Search} disabled={busy || !ref.trim()}>
            {busy ? 'جارٍ البحث…' : 'تتبّع الطلب'}
          </Button>
        </form>
        {err && (
          <div className="mt-4 text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-4 py-3">
            {err}
          </div>
        )}
      </Card>

      {result && (
        <Card className="p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] text-[#71717a]">{result.type} · الرقم المرجعي</p>
              <h3 className="text-lg font-bold text-[#87a9ff] mt-0.5">{result.ref_code}</h3>
              {result.title && <p className="text-sm text-[#d4d4d4] mt-1">{result.title}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={STATUS_VARIANT[result.status] || 'default'}>{result.status}</Badge>
              {result.overdue && (
                <Badge variant="danger">
                  <AlertTriangle className="w-3 h-3 inline me-1" />
                  تجاوز المهلة
                </Badge>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <InfoBox label="المديرية" value={result.district || '—'} />
            <InfoBox label="القطاع" value={result.sector || '—'} />
            <InfoBox label="الموعد المتوقع للرد" value={result.due_date || '—'} />
          </div>

          <div className="rounded-xl border border-[#3e3e3e] bg-[#2a2a2a] p-4">
            <p className="text-xs text-[#71717a] mb-1.5">الرد الرسمي</p>
            {result.response ? (
              <>
                <p className="text-sm text-[#d4d4d4] leading-7 whitespace-pre-wrap">{result.response}</p>
                {result.response_published_at && (
                  <p className="text-[11px] text-[#71717a] mt-2">نُشر الرد في {result.response_published_at.slice(0, 10)}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-[#71717a]">لم يُنشر رد رسمي على هذا الطلب بعد. يُحدَّث حال الطلب تلقائياً عند صدور الرد.</p>
            )}
          </div>

          <p className="text-[11px] text-[#71717a]">
            قُدّم الطلب في {result.created_at?.slice(0, 10)} · آخر تحديث {result.updated_at?.slice(0, 10)}
          </p>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="px-5 pt-2 flex flex-wrap items-center justify-between gap-3 border-b border-[#333333]">
          <h3 className="text-lg font-bold text-[#d4d4d4]">الردود الرسمية المنشورة</h3>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setTab('complaints')}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
                tab === 'complaints' ? 'border-[#0842A0] text-[#87a9ff]' : 'border-transparent text-[#b8b8b8]'
              }`}
            >
              الشكاوى
            </button>
            <button
              type="button"
              onClick={() => setTab('proposals')}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
                tab === 'proposals' ? 'border-[#0842A0] text-[#87a9ff]' : 'border-transparent text-[#b8b8b8]'
              }`}
            >
              المقترحات
            </button>
          </div>
        </div>
        <div className="divide-y divide-[#333333] max-h-[520px] overflow-y-auto">
          {loadingPub ? (
            <p className="p-6 text-sm text-[#71717a]">جارٍ التحميل…</p>
          ) : published.length === 0 ? (
            <p className="p-6 text-sm text-[#71717a] leading-7">
              لا توجد ردود منشورة بعد. تُنشر الردود الرسمية المعتمدة دون بيانات شخصية.
            </p>
          ) : (
            published.map((p) => (
              <div key={p.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="text-xs font-semibold text-[#87a9ff]">{p.ref_code}</span>
                  <Badge variant={STATUS_VARIANT[p.status] || 'default'}>{p.status}</Badge>
                  <span className="text-[11px] text-[#71717a]">{p.district} · {p.sector || '—'}</span>
                </div>
                {p.title && <p className="text-sm font-semibold text-[#d4d4d4]">{p.title}</p>}
                <p className="text-xs text-[#b8b8b8] leading-6 line-clamp-2 mt-0.5">{p.description}</p>
                <div className="mt-2 rounded-lg bg-[#2a2a2a] border border-[#3e3e3e] px-3 py-2">
                  <p className="text-xs text-[#d4d4d4] leading-6 whitespace-pre-wrap">{p.response}</p>
                </div>
                <p className="text-[11px] text-[#71717a] mt-1.5">
                  نُشر في {p.response_published_at?.slice(0, 10) || p.updated_at?.slice(0, 10)}
                </p>
              </div>
            ))
          )}
        </div>
      </Card>

      {can('complaints:view') && (
        <p className="text-xs text-[#71717a] flex items-center gap-1.5">
          <Send className="w-3.5 h-3.5" />
          لإدارة الشكاوى والمقترحات والردود عليها انتقل إلى قسم الإدارة.
        </p>
      )}
    </div>
  );
};

const InfoBox = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl border border-[#3e3e3e] bg-[#2a2a2a] p-3">
    <p className="text-[11px] text-[#71717a]">{label}</p>
    <p className="text-sm text-[#d4d4d4] mt-0.5">{value}</p>
  </div>
);
