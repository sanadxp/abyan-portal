import React, { useMemo, useState, useEffect } from 'react';
import { Search, FileText, MapPin, Building, X, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  PILLARS,
  STATUS_LIST,
  DISTRICTS,
  SOURCE_LIST,
  PRIORITY_LIST,
  SUB_TO_PILLAR,
  formatCurrency,
  formatNum,
  type Project,
} from '../data/meta';
import { Card, Badge, Button, statusVariant, priorityVariant, ProgressBar, Modal, inputCls, useDebounced } from './ui';
import { MobileProjectCard } from './mobile/MobileProjectCard';
import { useAuth, usePermissions } from '../auth';
import { listDocuments, uploadDocument, deleteDocument, fileUrl, type DocRow } from '../lib/modulesApi';

interface Props {
  projects: Project[];
  focusDistrict?: string | null;
  onClearFocus?: () => void;
}

const PAGE_SIZE = 25;
const SECTOR_OPTIONS = Object.keys(SUB_TO_PILLAR);
type SortKey = 'id' | 'name' | 'sector' | 'district' | 'status' | 'priority' | 'progress' | 'cost' | 'beneficiaries';

interface FilterState {
  search: string;
  status: string;
  pillar: string;
  district: string;
  source: string;
  priority: string;
  sector: string;
  costMin: string;
  costMax: string;
  benMin: string;
  benMax: string;
  sortKey: SortKey;
  sortDir: 'asc' | 'desc';
}

const DEFAULT_FILTERS: FilterState = {
  search: '',
  status: 'الكل',
  pillar: 'الكل',
  district: 'الكل',
  source: 'الكل',
  priority: 'الكل',
  sector: 'الكل',
  costMin: '',
  costMax: '',
  benMin: '',
  benMax: '',
  sortKey: 'cost',
  sortDir: 'desc',
};

export const ProjectsDirectoryView = ({ projects, focusDistrict, onClearFocus }: Props) => {
  const [f, setF] = useState<FilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [detail, setDetail] = useState<Project | null>(null);
  const { user } = useAuth();
  const { can } = usePermissions();
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [docLoading, setDocLoading] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);

  const loadDocs = async (projectId: string) => {
    setDocLoading(true);
    try {
      setDocs((await listDocuments(projectId)).items);
    } finally {
      setDocLoading(false);
    }
  };

  useEffect(() => {
    if (detail && user && can('projects:documents')) loadDocs(detail.id);
    else setDocs([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, user]);

  const uploadDoc = async () => {
    if (!docFile || !detail) return;
    try {
      await uploadDocument(detail.id, docFile);
      setDocFile(null);
      await loadDocs(detail.id);
    } catch (e) {
      window.alert('تعذر رفع الوثيقة: ' + (e instanceof Error ? e.message : ''));
    }
  };
  const removeDoc = async (id: string) => {
    try {
      await deleteDocument(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } catch (e) {
      window.alert('تعذر الحذف: ' + (e instanceof Error ? e.message : ''));
    }
  };

  const dSearch = useDebounced(f.search, 200);

  React.useEffect(() => {
    if (focusDistrict) {
      patch({ district: focusDistrict });
      onClearFocus?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusDistrict]);

  const patch = (p: Partial<FilterState>) => {
    setF((prev) => ({ ...prev, ...p }));
    setPage(1);
  };

  const resetFilters = () => {
    setF(DEFAULT_FILTERS);
    setPage(1);
  };

  const clearChip = (key: keyof FilterState) => {
    if (key === 'costMin' || key === 'costMax' || key === 'benMin' || key === 'benMax') patch({ [key]: '' } as Partial<FilterState>);
    else patch({ [key]: 'الكل' } as Partial<FilterState>);
  };

  const toggleSort = (key: SortKey) => {
    setF((prev) => {
      if (prev.sortKey === key) return { ...prev, sortDir: prev.sortDir === 'asc' ? 'desc' : 'asc' };
      const textKeys: SortKey[] = ['id', 'name', 'sector', 'district', 'status', 'priority'];
      return { ...prev, sortKey: key, sortDir: textKeys.includes(key) ? 'asc' : 'desc' };
    });
    setPage(1);
  };

  const activeChips = useMemo(() => {
    const chips: { key: keyof FilterState; label: string }[] = [];
    if (f.status !== 'الكل') chips.push({ key: 'status', label: `الحالة: ${f.status}` });
    if (f.pillar !== 'الكل') chips.push({ key: 'pillar', label: `الركيزة: ${PILLARS.find((p) => p.id === f.pillar)?.name || f.pillar}` });
    if (f.district !== 'الكل') chips.push({ key: 'district', label: `المديرية: ${f.district}` });
    if (f.source !== 'الكل') chips.push({ key: 'source', label: `المصدر: ${SOURCE_LIST.find((s) => s.id === f.source)?.name || f.source}` });
    if (f.priority !== 'الكل') chips.push({ key: 'priority', label: `الأولوية: ${f.priority}` });
    if (f.sector !== 'الكل') chips.push({ key: 'sector', label: `القطاع: ${f.sector}` });
    if (f.costMin) chips.push({ key: 'costMin', label: `التكلفة ≥ ${formatCurrency(Number(f.costMin))}` });
    if (f.costMax) chips.push({ key: 'costMax', label: `التكلفة ≤ ${formatCurrency(Number(f.costMax))}` });
    if (f.benMin) chips.push({ key: 'benMin', label: `المستفيدون ≥ ${formatNum(Number(f.benMin))}` });
    if (f.benMax) chips.push({ key: 'benMax', label: `المستفيدون ≤ ${formatNum(Number(f.benMax))}` });
    return chips;
  }, [f]);

  const filtered = useMemo(() => {
    const q = dSearch.trim();
    const costMin = f.costMin ? Number(f.costMin) : -Infinity;
    const costMax = f.costMax ? Number(f.costMax) : Infinity;
    const benMin = f.benMin ? Number(f.benMin) : -Infinity;
    const benMax = f.benMax ? Number(f.benMax) : Infinity;
    const result = projects.filter((p) => {
      const mSearch = !q || p.name.includes(q) || p.id.includes(q);
      const mStatus = f.status === 'الكل' || p.status === f.status;
      const mPillar = f.pillar === 'الكل' || p.pillar === f.pillar;
      const mDistrict = f.district === 'الكل' || p.district === f.district;
      const mSource = f.source === 'الكل' || p.source === f.source;
      const mPriority = f.priority === 'الكل' || p.priority === f.priority;
      const mSector = f.sector === 'الكل' || p.sector === f.sector;
      const mCost = (p.cost || 0) >= costMin && (p.cost || 0) <= costMax;
      const mBen = (p.beneficiaries || 0) >= benMin && (p.beneficiaries || 0) <= benMax;
      return mSearch && mStatus && mPillar && mDistrict && mSource && mPriority && mSector && mCost && mBen;
    });
    const dir = f.sortDir === 'asc' ? 1 : -1;
    const textKeys = ['id', 'name', 'sector', 'district', 'status', 'priority'];
    result.sort((a, b) => {
      let av: number | string;
      let bv: number | string;
      switch (f.sortKey) {
        case 'id':
          av = a.id; bv = b.id; break;
        case 'name':
          av = a.name; bv = b.name; break;
        case 'sector':
          av = a.sector; bv = b.sector; break;
        case 'district':
          av = a.district; bv = b.district; break;
        case 'status':
          av = STATUS_LIST.indexOf(a.status); bv = STATUS_LIST.indexOf(b.status); break;
        case 'priority':
          av = PRIORITY_LIST.indexOf(a.priority); bv = PRIORITY_LIST.indexOf(b.priority); break;
        case 'progress':
          av = a.progress; bv = b.progress; break;
        case 'beneficiaries':
          av = a.beneficiaries; bv = b.beneficiaries; break;
        default:
          av = a.cost; bv = b.cost;
      }
      if (textKeys.includes(f.sortKey)) return String(av).localeCompare(String(bv), 'ar') * dir;
      return ((av as number) - (bv as number)) * dir;
    });
    return result;
  }, [projects, dSearch, f]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const totalCost = filtered.reduce((s, p) => s + (p.cost || 0), 0);

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <h2 className="text-2xl font-bold text-[#d4d4d4]">دليل المشاريع الإقليمي</h2>
        <div className="flex gap-3">
          <Button icon={SlidersHorizontal} variant="outline" onClick={() => setShowAdvanced((v) => !v)}>
            فلاتر متقدمة
          </Button>
          <Button icon={FileText} variant="secondary" onClick={() => window.print()}>
            طباعة
          </Button>
        </div>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#71717a]" />
            <input
              className={inputCls + ' pr-10'}
              placeholder="بحث باسم المشروع أو الكود"
              value={f.search}
              onChange={(e) => patch({ search: e.target.value })}
            />
          </div>
          <select className={inputCls + ' w-full lg:w-auto'} value={f.pillar} onChange={(e) => patch({ pillar: e.target.value })}>
            <option value="الكل">كل الركائز</option>
            {PILLARS.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select className={inputCls + ' w-full lg:w-auto'} value={f.sector} onChange={(e) => patch({ sector: e.target.value })}>
            <option value="الكل">كل القطاعات الفرعية</option>
            {SECTOR_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select className={inputCls + ' w-full lg:w-auto'} value={f.district} onChange={(e) => patch({ district: e.target.value })}>
            <option value="الكل">كل المديريات</option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <Button icon={SlidersHorizontal} variant="outline" onClick={() => setShowAdvanced((v) => !v)}>
            خيارات متقدمة
          </Button>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-[#333333]">
            <div>
              <label className="block text-xs font-medium text-[#b8b8b8] mb-1.5">الحالة</label>
              <select className={inputCls} value={f.status} onChange={(e) => patch({ status: e.target.value })}>
                <option value="الكل">كل الحالات</option>
                {STATUS_LIST.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#b8b8b8] mb-1.5">الأولوية</label>
              <select className={inputCls} value={f.priority} onChange={(e) => patch({ priority: e.target.value })}>
                <option value="الكل">كل الأولويات</option>
                {PRIORITY_LIST.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#b8b8b8] mb-1.5">المصدر</label>
              <select className={inputCls} value={f.source} onChange={(e) => patch({ source: e.target.value })}>
                <option value="الكل">كل المصادر</option>
                {SOURCE_LIST.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#b8b8b8] mb-1.5">نطاق التكلفة (من)</label>
              <input type="number" className={inputCls} placeholder="0" value={f.costMin} onChange={(e) => patch({ costMin: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#b8b8b8] mb-1.5">نطاق التكلفة (إلى)</label>
              <input type="number" className={inputCls} placeholder="∞" value={f.costMax} onChange={(e) => patch({ costMax: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#b8b8b8] mb-1.5">نطاق المستفيدين (من)</label>
              <input type="number" className={inputCls} placeholder="0" value={f.benMin} onChange={(e) => patch({ benMin: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#b8b8b8] mb-1.5">نطاق المستفيدين (إلى)</label>
              <input type="number" className={inputCls} placeholder="∞" value={f.benMax} onChange={(e) => patch({ benMax: e.target.value })} />
            </div>
          </div>
        )}

        {activeChips.length > 0 && (
          <div className="flex flex-wrap gap-2 items-center">
            {activeChips.map((c) => (
              <button
                key={c.key}
                onClick={() => clearChip(c.key)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-[rgba(8,66,160,0.1)] text-[#87a9ff] border border-[rgba(8,66,160,0.25)] hover:bg-[rgba(8,66,160,0.15)] transition"
              >
                {c.label}
                <X className="w-3.5 h-3.5" />
              </button>
            ))}
            <button onClick={resetFilters} className="text-xs font-medium text-[#b8b8b8] underline hover:text-[#d4d4d4]">
              مسح الكل
            </button>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden hidden lg:block">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <SortableTh label="الكود" sortKey="id" active={f.sortKey === 'id'} dir={f.sortDir} onSort={toggleSort} />
                <SortableTh label="اسم المشروع" sortKey="name" active={f.sortKey === 'name'} dir={f.sortDir} onSort={toggleSort} />
                <SortableTh label="القطاع" sortKey="sector" active={f.sortKey === 'sector'} dir={f.sortDir} onSort={toggleSort} />
                <SortableTh label="المديرية" sortKey="district" active={f.sortKey === 'district'} dir={f.sortDir} onSort={toggleSort} />
                <SortableTh label="الحالة" sortKey="status" active={f.sortKey === 'status'} dir={f.sortDir} onSort={toggleSort} />
                <SortableTh label="الأولوية" sortKey="priority" active={f.sortKey === 'priority'} dir={f.sortDir} onSort={toggleSort} />
                <SortableTh label="الإنجاز" sortKey="progress" active={f.sortKey === 'progress'} dir={f.sortDir} onSort={toggleSort} />
                <SortableTh label="التكلفة" sortKey="cost" active={f.sortKey === 'cost'} dir={f.sortDir} onSort={toggleSort} />
                <SortableTh label="المستفيدون" sortKey="beneficiaries" active={f.sortKey === 'beneficiaries'} dir={f.sortDir} onSort={toggleSort} />
              </tr>
            </thead>
            <tbody>
              {pageItems.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => setDetail(p)}
                  className="border-b border-[#333333] hover:bg-[rgba(8,66,160,0.08)] transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3 text-xs font-mono font-bold text-[#d4d4d4] whitespace-nowrap">{p.id}</td>
                  <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4] max-w-xs">{p.name}</td>
                  <td className="px-4 py-3 text-xs text-[#b8b8b8]">{p.sector}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8] whitespace-nowrap">{p.district}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(p.status)}>{p.status}</Badge></td>
                  <td className="px-4 py-3"><Badge variant={priorityVariant(p.priority)}>{p.priority}</Badge></td>
                  <td className="px-4 py-3"><ProgressBar value={p.progress} /></td>
                  <td className="px-4 py-3 text-sm font-bold text-[#d4d4d4] tabular-nums whitespace-nowrap">{formatCurrency(p.cost)}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8] tabular-nums whitespace-nowrap">{formatNum(p.beneficiaries)}</td>
                </tr>
              ))}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-[#b8b8b8]">لا توجد نتائج مطابقة</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {pageCount > 1 && (
          <div className="flex items-center justify-center gap-2 p-4 border-t border-[#333333]">
            <Button variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage === 1}>السابق</Button>
            <span className="text-sm text-[#b8b8b8] tabular-nums">{safePage} من {pageCount}</span>
            <Button variant="outline" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={safePage === pageCount}>التالي</Button>
          </div>
        )}
      </Card>

      <div className="lg:hidden space-y-3">
        <div className="flex items-center justify-between">
          <select
            className={inputCls + ' w-auto text-xs py-1.5'}
            value={`${f.sortKey}-${f.sortDir}`}
            onChange={(e) => {
              const [key, dir] = e.target.value.split('-') as [SortKey, 'asc' | 'desc'];
              setF((prev) => ({ ...prev, sortKey: key, sortDir: dir }));
              setPage(1);
            }}
          >
            <option value="cost-desc">الأعلى تكلفة</option>
            <option value="cost-asc">الأقل تكلفة</option>
            <option value="name-asc">الاسم (أ-ي)</option>
            <option value="priority-asc">الأولوية</option>
            <option value="status-asc">الحالة</option>
          </select>
          <span className="text-xs text-[#71717a] tabular-nums">{filtered.length} مشروع</span>
        </div>
        {pageItems.map((p) => (
          <MobileProjectCard key={p.id} project={p} onClick={() => setDetail(p)} />
        ))}
        {pageItems.length === 0 && (
          <div className="text-center py-12 text-[#b8b8b8] text-sm">لا توجد نتائج مطابقة</div>
        )}
        {pageCount > 1 && (
          <div className="flex items-center justify-center gap-2 py-4">
            <Button variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage === 1}>السابق</Button>
            <span className="text-sm text-[#b8b8b8] tabular-nums">{safePage} من {pageCount}</span>
            <Button variant="outline" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={safePage === pageCount}>التالي</Button>
          </div>
        )}
      </div>

      <div className="flex justify-between items-center text-sm text-[#b8b8b8]">
        <span>عرض {formatNum(filtered.length)} من {formatNum(projects.length)} مشروع</span>
        <span className="font-bold tabular-nums">إجمالي التكلفة المفلترة: ${formatNum(totalCost)}</span>
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.name || ''} size="lg">
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant={statusVariant(detail.status)}>{detail.status}</Badge>
              <Badge variant={priorityVariant(detail.priority)}>{detail.priority}</Badge>
              <Badge>{PILLARS.find((p) => p.id === detail.pillar)?.name}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Info icon={MapPin} label="المديرية" value={detail.district} />
              <Info icon={Building} label="الموقع" value={detail.location || '—'} />
              <Info label="القطاع" value={detail.sector} />
              <Info label="الجهة/الدراسة" value={detail.agency || detail.studyStatus || '—'} />
              <Info label="التكلفة" value={formatCurrency(detail.cost)} />
              <Info label="المستفيدون" value={`${formatNum(detail.beneficiaries)} نسمة`} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#d4d4d4] mb-1">نسبة الإنجاز</p>
              <ProgressBar value={detail.progress} />
            </div>
            {detail.components && (
              <div>
                <p className="text-sm font-semibold text-[#d4d4d4] mb-1">مكونات المشروع</p>
                <p className="text-sm text-[#b8b8b8] whitespace-pre-line leading-relaxed bg-[#2a2a2a] rounded-xl p-3">{detail.components}</p>
              </div>
            )}
            {detail.notes && (
              <div>
                <p className="text-sm font-semibold text-[#d4d4d4] mb-1">ملاحظات</p>
                <p className="text-sm text-[#b8b8b8] bg-[#2a2a2a] rounded-xl p-3">{detail.notes}</p>
              </div>
            )}
            {user && can('documents:view') && (
              <div>
                <p className="text-sm font-semibold text-[#d4d4d4] mb-2">وثائق المشروع</p>
                {docLoading ? (
                  <p className="text-xs text-[#71717a]">جارٍ التحميل...</p>
                ) : docs.length === 0 ? (
                  <p className="text-xs text-[#71717a]">لا توجد وثائق بعد.</p>
                ) : (
                  <ul className="space-y-2">
                    {docs.map((d) => (
                      <li key={d.id} className="flex items-center justify-between gap-2 bg-[#2a2a2a] rounded-xl p-2">
                        <a href={fileUrl(d.file_name)} target="_blank" rel="noreferrer" className="text-sm text-[#87a9ff] hover:underline flex items-center gap-1 min-w-0">
                          <FileText className="w-4 h-4 shrink-0" />
                          <span className="truncate">{d.original_name}</span>
                        </a>
                        <button onClick={() => removeDoc(d.id)} className="p-1 rounded-lg hover:bg-[rgba(248,113,113,0.12)] text-[#ffb4ab]" title="حذف">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2 items-center mt-3">
                  <input
                    type="file"
                    className="text-xs text-[#b8b8b8] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[rgba(8,66,160,0.1)] file:text-[#87a9ff]"
                    onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                  />
                  <Button variant="outline" onClick={uploadDoc} disabled={!docFile}>
                    رفع الوثيقة
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

const SortableTh = ({
  label,
  sortKey,
  active,
  dir,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  active: boolean;
  dir: 'asc' | 'desc';
  onSort: (k: SortKey) => void;
}) => (
  <th className="px-4 py-3 font-semibold whitespace-nowrap">
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`inline-flex items-center gap-1 transition-colors ${active ? 'text-[#87a9ff]' : 'text-[#b8b8b8] hover:text-[#d4d4d4]'}`}
    >
      {label}
      <span className="text-[10px] leading-none">{active ? (dir === 'asc' ? '▲' : '▼') : '⇅'}</span>
    </button>
  </th>
);

const Info = ({ icon: Icon, label, value }: { icon?: React.ComponentType<{ className?: string }>; label: string; value: string }) => (
  <div className="bg-[#2a2a2a] rounded-xl p-3">
    <p className="text-xs text-[#71717a] mb-1 flex items-center gap-1">
      {Icon && <Icon className="w-3.5 h-3.5" />}
      {label}
    </p>
    <p className="text-sm font-bold text-[#d4d4d4]">{value}</p>
  </div>
);
