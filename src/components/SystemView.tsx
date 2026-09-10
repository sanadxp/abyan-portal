import { useEffect, useState } from 'react';
import { ShieldAlert, MonitorSmartphone, History, Trash2, RefreshCw } from 'lucide-react';
import { Card, Badge, Button } from './ui';
import { getMissingData, listSessions, revokeSession, listAudit, type MissingData, type SessionRecord, type AuditEntry } from '../lib/systemApi';

const fmt = (iso?: string) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
};

const ISSUE_LABEL: Record<string, string> = {
  progress: 'نسبة الإنجاز',
  beneficiaries: 'المستفيدون',
  updatedAt: 'تاريخ التحديث',
};

function relativeTime(iso?: string) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `قبل ${m} د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `قبل ${h} س`;
  return `قبل ${Math.floor(h / 24)} ي`;
}

export const SystemView = () => {
  const [missing, setMissing] = useState<MissingData | null>(null);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([getMissingData().then(setMissing).catch(() => setMissing(null)), listSessions().then((d) => setSessions(d.sessions)).catch(() => setSessions([])), listAudit().then((d) => setAudit(d.entries)).catch(() => setAudit([]))])
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const onRevoke = async (id: string) => {
    if (!window.confirm('إلغاء هذه الجلسة؟')) return;
    setBusyId(id);
    try {
      await revokeSession(id);
      load();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'تعذر الإلغاء');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4]">صحة المنصة وأمانها</h2>
          <p className="text-sm text-[#a1a1a1] mt-1">لوحة لجودة البيانات، الجلسات النشطة، وسجل العمليات.</p>
        </div>
        <Button icon={RefreshCw} variant="secondary" onClick={load} disabled={loading}>
          تحديث
        </Button>
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <ShieldAlert className="w-5 h-5 text-[#fbbf24]" />
          <h3 className="text-lg font-bold text-[#d4d4d4]">البيانات المفقودة / الناقصة</h3>
        </div>
        {missing && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div className="p-3 rounded-xl bg-[#2a2a2a]">
                <p className="text-xs text-[#a1a1a1]">إجمالي المشاريع</p>
                <p className="text-xl font-bold text-[#d4d4d4] tabular-nums">{missing.total}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#2a2a2a]">
                <p className="text-xs text-[#a1a1a1]">مشاريع ناقصة</p>
                <p className="text-xl font-bold text-[#fbbf24] tabular-nums">{missing.count}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#2a2a2a]">
                <p className="text-xs text-[#a1a1a1]">بدون نسبة إنجاز</p>
                <p className="text-xl font-bold text-[#d4d4d4] tabular-nums">{missing.summary.progress}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#2a2a2a]">
                <p className="text-xs text-[#a1a1a1]">بدون مستفيدين</p>
                <p className="text-xl font-bold text-[#d4d4d4] tabular-nums">{missing.summary.beneficiaries}</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right">
                <thead>
                  <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                    <th className="px-4 py-3 font-semibold text-[#a1a1a1]">الكود</th>
                    <th className="px-4 py-3 font-semibold text-[#a1a1a1]">اسم المشروع</th>
                    <th className="px-4 py-3 font-semibold text-[#a1a1a1]">الحقول الناقصة</th>
                  </tr>
                </thead>
                <tbody>
                  {missing.items.slice(0, 50).map((it) => (
                    <tr key={it.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50">
                      <td className="px-4 py-3 text-xs font-mono font-bold text-[#d4d4d4] whitespace-nowrap">{it.id}</td>
                      <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4] max-w-xs">{it.name}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          {it.issues.map((i) => (
                            <Badge key={i} variant="warning">
                              {ISSUE_LABEL[i] || i}
                            </Badge>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {missing.items.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-10 text-center text-[#87a9ff] font-medium">
                        لا توجد بيانات ناقصة — ممتاز!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {missing.items.length > 50 && (
              <p className="text-xs text-[#71717a] mt-2">عرض أول 50 من {missing.items.length} مشروع ناقص.</p>
            )}
          </>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <MonitorSmartphone className="w-5 h-5 text-[#87a9ff]" />
          <h3 className="text-lg font-bold text-[#d4d4d4]">الجلسات النشطة</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">المستخدم</th>
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">آخر نشاط</th>
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">العنوان IP</th>
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">المتصفح</th>
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">إجراء</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50">
                  <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4] whitespace-nowrap">
                    {s.display_name || s.username}
                    <span className="block text-xs text-[#71717a]">{s.username}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#a1a1a1] whitespace-nowrap" title={fmt(s.last_seen)}>
                    {relativeTime(s.last_seen)}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-[#a1a1a1] whitespace-nowrap">{s.ip || '—'}</td>
                  <td className="px-4 py-3 text-xs text-[#a1a1a1] max-w-[200px] truncate" title={s.user_agent}>
                    {s.user_agent || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => onRevoke(s.id)} disabled={busyId === s.id} className="p-2 rounded-lg hover:bg-[rgba(248,113,113,0.12)] text-[#ffb4ab] disabled:opacity-40 disabled:cursor-not-allowed" title="إلغاء الجلسة">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {sessions.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#a1a1a1]">
                    لا توجد جلسات نشطة.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-5 h-5 text-[#818cf8]" />
          <h3 className="text-lg font-bold text-[#d4d4d4]">سجل العمليات (Audit)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">الوقت</th>
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">المستخدم</th>
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">العملية</th>
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">الكيان</th>
                <th className="px-4 py-3 font-semibold text-[#a1a1a1]">IP</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((a) => (
                <tr key={a.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50">
                  <td className="px-4 py-3 text-xs text-[#a1a1a1] whitespace-nowrap" title={fmt(a.ts)}>
                    {relativeTime(a.ts)}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#d4d4d4] whitespace-nowrap">
                    {a.actor}
                    {a.role && <span className="block text-xs text-[#71717a]">{a.role}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="default">{a.action}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#a1a1a1] whitespace-nowrap">
                    {a.entity}
                    {a.entity_id ? <span className="block text-[11px] text-[#71717a]">{a.entity_id}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-[#a1a1a1] whitespace-nowrap">{a.ip || '—'}</td>
                </tr>
              ))}
              {audit.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#a1a1a1]">
                    لا توجد عمليات مسجّلة بعد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
