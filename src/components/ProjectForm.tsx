import { useState } from 'react';
import {
  PILLARS,
  STATUS_LIST,
  PRIORITY_LIST,
  DISTRICTS,
  mapSectorToPillar,
  type Project,
  type ProjectStatus,
  type Priority,
} from '../data/meta';
import type { ProjectInput } from '../store';
import { useAuth } from '../auth';
import { Modal, Field, inputCls, Button } from './ui';

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: ProjectInput) => void;
  initial?: Project | null;
}

const empty: ProjectInput = {
  name: '',
  sector: '',
  pillar: 'GOV',
  district: DISTRICTS[0],
  location: '',
  status: 'بحاجة لدراسة',
  priority: 'متوسط',
  progress: 0,
  cost: 0,
  beneficiaries: 0,
  components: '',
  studyStatus: '',
  agency: '',
  notes: '',
};

export const ProjectForm = ({ open, onClose, onSubmit, initial }: Props) => {
  const { user } = useAuth();
  const scopeDistricts = user?.scope?.districts?.length ? user.scope.districts : null;
  const scopeSectors = user?.scope?.sectors?.length ? user.scope.sectors : null;
  const districtOptions = scopeDistricts ?? DISTRICTS;
  const sectorOptions = scopeSectors;

  const buildInitial = (): ProjectInput => {
    if (initial) return toInput(initial);
    const district = scopeDistricts?.[0] ?? empty.district;
    const sector = sectorOptions?.[0] ?? '';
    return { ...empty, district, sector, pillar: sector ? mapSectorToPillar(sector) : empty.pillar };
  };
  const [form, setForm] = useState<ProjectInput>(buildInitial());
  const [sectorTouched, setSectorTouched] = useState(false);

  const set = <K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const onSectorChange = (value: string) => {
    setForm((f) => ({ ...f, sector: value, pillar: mapSectorToPillar(value) }));
    setSectorTouched(true);
  };

  const submit = () => {
    if (!form.name.trim()) return;
    onSubmit({
      ...form,
      name: form.name.trim(),
      sector: form.sector.trim(),
      location: form.location.trim(),
      components: form.components.trim(),
      studyStatus: form.studyStatus.trim(),
      agency: form.agency.trim(),
      notes: form.notes.trim(),
      cost: Number(form.cost) || 0,
      beneficiaries: Number(form.beneficiaries) || 0,
      progress: Math.max(0, Math.min(100, Number(form.progress) || 0)),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `تعديل المشروع ${initial.id}` : 'إضافة مشروع جديد'}
      size="xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <Field label="اسم المشروع">
            <input className={inputCls} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="مثال: استكمال سد حسان الاستراتيجي" />
          </Field>
        </div>
        <Field label={sectorOptions ? 'القطاع / المرفق (محدود بنطاقك)' : 'القطاع / المرفق'}>
          {sectorOptions ? (
            <select className={inputCls} value={form.sector} onChange={(e) => onSectorChange(e.target.value)}>
              {sectorOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          ) : (
            <input className={inputCls} value={form.sector} onChange={(e) => onSectorChange(e.target.value)} placeholder="مثال: الزراعة والري" />
          )}
        </Field>
        <Field label="الركيزة الاستراتيجية">
          <select className={inputCls} disabled={!!sectorOptions} value={form.pillar} onChange={(e) => set('pillar', e.target.value)}>
            {PILLARS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {sectorTouched && (
            <span className="text-xs text-emerald-600 mt-1 inline-block">تم التحديد التلقائي: {PILLARS.find((p) => p.id === form.pillar)?.name}</span>
          )}
        </Field>
        <Field label={scopeDistricts ? 'المديرية (محدودة بنطاقك)' : 'المديرية'}>
          <select className={inputCls} value={form.district} onChange={(e) => set('district', e.target.value)}>
            {districtOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </Field>
        <Field label="المنطقة / الموقع">
          <input className={inputCls} value={form.location} onChange={(e) => set('location', e.target.value)} />
        </Field>
        <Field label="حالة المشروع">
          <select className={inputCls} value={form.status} onChange={(e) => set('status', e.target.value as ProjectStatus)}>
            {STATUS_LIST.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="الأولوية">
          <select className={inputCls} value={form.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
            {PRIORITY_LIST.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="نسبة الإنجاز (%)">
          <input type="number" min={0} max={100} className={inputCls} value={form.progress} onChange={(e) => set('progress', Number(e.target.value))} />
        </Field>
        <Field label="التكلفة التقديرية (دولار)">
          <input type="number" min={0} className={inputCls} value={form.cost} onChange={(e) => set('cost', Number(e.target.value))} />
        </Field>
        <Field label="عدد المستهدفين (نسمة)">
          <input type="number" min={0} className={inputCls} value={form.beneficiaries} onChange={(e) => set('beneficiaries', Number(e.target.value))} />
        </Field>
        <Field label="حالة الدراسة / الجهة المنفذة">
          <input className={inputCls} value={form.studyStatus || form.agency} onChange={(e) => { set('studyStatus', e.target.value); set('agency', e.target.value); }} placeholder="متوفرة / غير متوفرة / قيمة تقديرية" />
        </Field>
        <div className="md:col-span-2">
          <Field label="مكونات المشروع">
            <textarea className={inputCls + ' min-h-[80px]'} value={form.components} onChange={(e) => set('components', e.target.value)} />
          </Field>
        </div>
        <div className="md:col-span-2">
          <Field label="ملاحظات">
            <textarea className={inputCls + ' min-h-[60px]'} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="flex justify-end gap-3 mt-6">
        <Button variant="outline" onClick={onClose}>
          إلغاء
        </Button>
        <Button onClick={submit} disabled={!form.name.trim()}>
          {initial ? 'حفظ التعديلات' : 'إضافة المشروع'}
        </Button>
      </div>
    </Modal>
  );
};

function toInput(p: Project): ProjectInput {
  return {
    name: p.name,
    sector: p.sector,
    pillar: p.pillar,
    district: p.district,
    location: p.location,
    status: p.status,
    priority: p.priority,
    progress: p.progress,
    cost: p.cost,
    beneficiaries: p.beneficiaries,
    components: p.components,
    studyStatus: p.studyStatus,
    agency: p.agency,
    notes: p.notes,
  };
}
