import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Card, Badge, Button, Field, inputCls, Modal } from './ui';
import { usePermissions } from '../auth';
import { PERMISSION_GROUPS } from '../lib/rbac';
import { listRoles, createRole, updateRole, deleteRole, type RoleRecord } from '../lib/usersApi';

export const RolesView = () => {
  const { can } = usePermissions();
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<RoleRecord | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', permissions: [] as string[] });
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    listRoles()
      .then((d) => setRoles(d.roles))
      .catch(() => setRoles([]))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  if (!can('roles:manage')) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-slate-800">الأدوار والصلاحيات</h2>
        <Card className="p-8 text-center text-slate-500">ليس لديك صلاحية للوصول إلى تعريف الأدوار.</Card>
      </div>
    );
  }

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', permissions: [] });
    setFormErr('');
    setShowForm(true);
  };
  const openEdit = (r: RoleRecord) => {
    setEditing(r);
    setForm({ name: r.name, description: r.description, permissions: [...r.permissions] });
    setFormErr('');
    setShowForm(true);
  };

  const togglePerm = (key: string) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(key) ? f.permissions.filter((p) => p !== key) : [...f.permissions, key],
    }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    setSaving(true);
    try {
      if (editing) await updateRole(editing.id, form);
      else await createRole(form);
      setShowForm(false);
      load();
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (r: RoleRecord) => {
    if (r.is_system) return;
    if (!window.confirm(`حذف الدور "${r.name}"؟`)) return;
    try {
      await deleteRole(r.id);
      load();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'تعذر الحذف');
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">الأدوار والصلاحيات</h2>
          <p className="text-sm text-slate-500 mt-1">عرّف أدوارًا بصلاحيات مرنة قابلة للتعديل.</p>
        </div>
        <Button icon={Plus} onClick={openCreate}>دور جديد</Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs">
                <th className="px-4 py-3 font-semibold text-slate-600">الدور</th>
                <th className="px-4 py-3 font-semibold text-slate-600">الوصف</th>
                <th className="px-4 py-3 font-semibold text-slate-600">عدد الصلاحيات</th>
                <th className="px-4 py-3 font-semibold text-slate-600">النوع</th>
                <th className="px-4 py-3 font-semibold text-slate-600">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3 text-sm font-medium text-slate-800">{r.name}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{r.description}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">
                    {r.permissions.includes('*') ? 'كل الصلاحيات' : r.permissions.length}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={r.is_system ? 'info' : 'default'}>{r.is_system ? 'نظامي' : 'مخصص'}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(r)} className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-600" title="تعديل">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => onDelete(r)} disabled={r.is_system} className="p-2 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-40 disabled:cursor-not-allowed" title="حذف">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && roles.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-12 text-center text-slate-500">لا توجد أدوار</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={showForm} onClose={() => setShowForm(false)} title={editing ? 'تعديل دور' : 'دور جديد'} size="xl">
        <form onSubmit={submit} className="space-y-5">
          {formErr && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{formErr}</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="اسم الدور"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field label="الوصف"><input className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-2">الصلاحيات</h4>
            <div className="space-y-4">
              {PERMISSION_GROUPS.map((grp) => (
                <div key={grp.group} className="border border-slate-200 rounded-xl p-3">
                  <p className="text-xs font-bold text-slate-500 mb-2">{grp.group}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {grp.items.map((p) => (
                      <label key={p.key} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={form.permissions.includes(p.key)} onChange={() => togglePerm(p.key)} className="accent-emerald-600 w-4 h-4" />
                        {p.label}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button>
            <Button type="submit" disabled={saving}>{saving ? 'جارٍ الحفظ…' : 'حفظ'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
