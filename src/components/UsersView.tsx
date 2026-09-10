import { useEffect, useState } from 'react';
import { KeyRound, Trash2, UserPlus, ShieldCheck } from 'lucide-react';
import { Card, Badge, Button, Field, inputCls, Modal } from './ui';
import { useAuth } from '../auth';
import { DISTRICTS, SUB_TO_PILLAR } from '../data/meta';
import {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  changePassword,
  listRoles,
  type UserRecord,
  type RoleRecord,
} from '../lib/usersApi';
import type { Scope } from '../lib/rbac';

const SECTORS = Object.keys(SUB_TO_PILLAR);
const SCOPE_DISTRICTS = DISTRICTS.filter((d) => d !== 'كل المديريات');

export const UsersView = () => {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<UserRecord | null>(null);
  const [form, setForm] = useState({
    username: '',
    displayName: '',
    password: '',
    roleId: '',
    scope: { districts: [], sectors: [] } as Scope,
  });
  const [formErr, setFormErr] = useState('');
  const [pwUser, setPwUser] = useState<UserRecord | null>(null);
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwErr, setPwErr] = useState('');

  const load = () => {
    setLoading(true);
    Promise.all([listUsers(), listRoles()])
      .then(([u, r]) => {
        setUsers(u.users);
        setRoles(r.roles);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ username: '', displayName: '', password: '', roleId: roles[0]?.id || '', scope: { districts: [], sectors: [] } });
    setFormErr('');
    setShowForm(true);
  };
  const openEdit = (u: UserRecord) => {
    setEditing(u);
    setForm({
      username: u.username,
      displayName: u.display_name,
      password: '',
      roleId: u.role_id || roles[0]?.id || '',
      scope: u.scope && Array.isArray(u.scope.districts) ? u.scope : { districts: [], sectors: [] },
    });
    setFormErr('');
    setShowForm(true);
  };

  const toggle = (dim: 'districts' | 'sectors', val: string) => {
    setForm((f) => {
      const cur = f.scope[dim];
      const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val];
      return { ...f, scope: { ...f.scope, [dim]: next } };
    });
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    try {
      const payload: any = {
        username: form.username,
        displayName: form.displayName,
        roleId: form.roleId,
        scope: form.scope,
      };
      if (form.password) payload.password = form.password;
      if (editing) {
        await updateUser(editing.id, payload);
      } else {
        if (!form.password) return setFormErr('كلمة المرور مطلوبة عند الإنشاء');
        await createUser(payload);
      }
      setShowForm(false);
      load();
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : 'تعذر الإنشاء');
    }
  };

  const onDelete = async (u: UserRecord) => {
    if (!window.confirm(`حذف المستخدم "${u.username}"؟`)) return;
    try {
      await deleteUser(u.id);
      load();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'تعذر الحذف');
    }
  };

  const toggleActive = async (u: UserRecord) => {
    try {
      await updateUser(u.id, { active: !(u.active === 1 || u.active === true) });
      load();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'تعذر التحديث');
    }
  };

  const submitPw = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr('');
    try {
      await changePassword(pwUser!.id, {
        currentPassword: pwUser!.id === me?.id ? pw.current : undefined,
        newPassword: pw.next,
      });
      setPwUser(null);
      setPw({ current: '', next: '' });
    } catch (e) {
      setPwErr(e instanceof Error ? e.message : 'تعذر التغيير');
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4]">إدارة المستخدمين والصلاحيات</h2>
          <p className="text-sm text-[#b8b8b8] mt-1">إضافة مستخدمين بأدوار مرنة ونطاق صلاحيات (مديرية/قطاع).</p>
        </div>
        <Button icon={UserPlus} onClick={openCreate}>مستخدم جديد</Button>
      </div>

      {showForm && (
        <Card className="p-5">
          <form onSubmit={submitForm} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {formErr && <div className="md:col-span-2 text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-3 py-2">{formErr}</div>}
            <Field label="اسم المستخدم"><input className={inputCls} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required disabled={!!editing} /></Field>
            <Field label="الاسم المعروض"><input className={inputCls} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} /></Field>
            <Field label={editing ? 'كلمة المرور (اتركها فارغة للإبقاء)' : 'كلمة المرور'}>
              <input type="password" className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required={!editing} />
            </Field>
            <Field label="الدور">
              <select className={inputCls} value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}{r.is_system ? ' (نظامي)' : ''}</option>)}
              </select>
            </Field>
            <div className="md:col-span-2">
              <p className="text-sm font-medium text-[#b8b8b8] mb-1.5">نطاق الصلاحيات (مديرية)</p>
              <div className="flex flex-wrap gap-2">
                {SCOPE_DISTRICTS.map((d) => (
                  <button type="button" key={d} onClick={() => toggle('districts', d)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${form.scope.districts.includes(d) ? 'bg-[#0842A0] text-white border-emerald-600' : 'bg-[#252525] text-[#b8b8b8] border-[#3e3e3e] hover:bg-[#2a2a2a]'}`}>
                    {d}
                  </button>
                ))}
                {form.scope.districts.length === 0 && <span className="text-xs text-[#71717a]">عام (كل المديريات)</span>}
              </div>
            </div>
            <div className="md:col-span-2">
              <p className="text-sm font-medium text-[#b8b8b8] mb-1.5">نطاق الصلاحيات (القطاع الفرعي)</p>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1 border border-[#3e3e3e] rounded-xl">
                {SECTORS.map((s) => (
                  <button type="button" key={s} onClick={() => toggle('sectors', s)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${form.scope.sectors.includes(s) ? 'bg-[#0842A0] text-white border-emerald-600' : 'bg-[#252525] text-[#b8b8b8] border-[#3e3e3e] hover:bg-[#2a2a2a]'}`}>
                    {s}
                  </button>
                ))}
                {form.scope.sectors.length === 0 && <span className="text-xs text-[#71717a]">عام (كل القطاعات)</span>}
              </div>
            </div>
            <div className="md:col-span-2 flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button>
              <Button type="submit">{editing ? 'حفظ' : 'إنشاء'}</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">اسم المستخدم</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الاسم المعروض</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الدور</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">النطاق</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الحالة</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50 transition-colors">
                  <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4]">{u.username}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8]">{u.display_name}</td>
                  <td className="px-4 py-3">{u.role_name ? <Badge variant="info">{u.role_name}</Badge> : <Badge>{u.role}</Badge>}</td>
                  <td className="px-4 py-3 text-xs text-[#b8b8b8] max-w-[260px]">
                    {(!u.scope || (!u.scope.districts?.length && !u.scope.sectors?.length)) ? 'عام' :
                      <>
                        {u.scope.districts?.map((d) => <span key={d} className="inline-block bg-[#2a2a2a] rounded px-1.5 py-0.5 ml-1 mb-1">{d}</span>)}
                        {u.scope.sectors?.map((s) => <span key={s} className="inline-block bg-[rgba(8,66,160,0.1)] text-[#87a9ff] rounded px-1.5 py-0.5 ml-1 mb-1">{s}</span>)}
                      </>}
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggleActive(u)} className="text-xs font-medium underline-offset-2 hover:underline">
                      {u.active === 1 || u.active === true ? <span className="text-[#87a9ff]">نشط</span> : <span className="text-[#71717a]">معطّل</span>}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button onClick={() => { setPwUser(u); setPw({ current: '', next: '' }); setPwErr(''); }} className="p-2 rounded-lg hover:bg-[rgba(8,66,160,0.1)] text-[#87a9ff]" title="تغيير كلمة المرور"><KeyRound className="w-4 h-4" /></button>
                      <button onClick={() => openEdit(u)} className="p-2 rounded-lg hover:bg-[#2a2a2a] text-[#b8b8b8]" title="تعديل"><ShieldCheck className="w-4 h-4" /></button>
                      <button onClick={() => onDelete(u)} disabled={u.id === me?.id} className="p-2 rounded-lg hover:bg-[rgba(248,113,113,0.12)] text-[#ffb4ab] disabled:opacity-40 disabled:cursor-not-allowed" title="حذف"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && users.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-[#b8b8b8]">لا يوجد مستخدمون</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!pwUser} onClose={() => setPwUser(null)} title={`تغيير كلمة المرور — ${pwUser?.username}`}>
        <form onSubmit={submitPw} className="space-y-4">
          {pwUser?.id === me?.id && (
            <Field label="كلمة المرور الحالية"><input type="password" className={inputCls} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
          )}
          <Field label="كلمة المرور الجديدة"><input type="password" className={inputCls} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required /></Field>
          {pwErr && <div className="text-sm text-[#ffb4ab] bg-[rgba(248,113,113,0.12)] border border-[rgba(255,180,171,0.25)] rounded-xl px-3 py-2">{pwErr}</div>}
          <Button type="submit" className="w-full">حفظ كلمة المرور</Button>
        </form>
      </Modal>
    </div>
  );
};
