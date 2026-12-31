import { useMemo, useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Download, Search, RotateCcw, Filter, Upload, FilePlus, FileText, FileSpreadsheet, Presentation, Image as ImageIcon, FileArchive, File, Film, Newspaper, Loader2 } from 'lucide-react';
import { PILLARS, STATUS_LIST, formatCurrency, formatNum, type Project } from '../data/meta';
import type { ProjectInput } from '../store';
import { Card, Badge, Button, Modal, Field, statusVariant, priorityVariant, ProgressBar, inputCls, useDebounced } from './ui';
import { ProjectForm } from './ProjectForm';
import { listPublications, uploadPublication, updatePublication, deletePublication, fileUrl, type Publication } from '../lib/publicationsApi';
import { listNews, createNews, updateNews, deleteNews, type NewsPost } from '../lib/newsApi';
import { importProjects, type ImportResult } from '../lib/projectsApi';
import { usePermissions } from '../auth';
import ExcelJS from 'exceljs';
import { EXPORT_COLUMNS } from '../lib/projectsExport';
import { exportProjectsPdf } from '../lib/pdfWorkerClient';

interface Props {
  projects: Project[];
  addProject: (input: ProjectInput) => void;
  updateProject: (id: string, patch: Partial<ProjectInput>) => void;
  deleteProject: (id: string) => void;
  resetData: () => void;
  reload?: () => void;
}

const PAGE_SIZE = 20;

export const AdminView = ({ projects, addProject, updateProject, deleteProject, resetData, reload }: Props) => {
  const { can, inScope, user } = usePermissions();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('الكل');
  const [pillarFilter, setPillarFilter] = useState('الكل');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ phase: string; percent: number } | null>(null);

  const dSearch = useDebounced(search, 200);

  const filtered = useMemo(() => {
    const q = dSearch.trim();
    return projects.filter((p) => {
      if (!inScope(p)) return false;
      const mSearch =
        !q ||
        p.name.includes(q) ||
        p.district.includes(q) ||
        p.id.includes(q) ||
        p.sector.includes(q);
      const mStatus = statusFilter === 'الكل' || p.status === statusFilter;
      const mPillar = pillarFilter === 'الكل' || p.pillar === pillarFilter;
      return mSearch && mStatus && mPillar;
    });
  }, [projects, dSearch, statusFilter, pillarFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (p: Project) => {
    setEditing(p);
    setFormOpen(true);
  };
  const onSubmit = async (input: ProjectInput) => {
    try {
      if (editing) await updateProject(editing.id, input);
      else await addProject(input);
      setFormOpen(false);
      setEditing(null);
    } catch (e) {
      window.alert('تعذر الحفظ: ' + (e instanceof Error ? e.message : ''));
    }
  };
  const onDelete = async (p: Project) => {
    if (window.confirm(`هل تريد حذف المشروع "${p.name}"؟`)) {
      try {
        await deleteProject(p.id);
      } catch (e) {
        window.alert('تعذر الحذف: ' + (e instanceof Error ? e.message : ''));
      }
    }
  };

  const csvField = (v: unknown): string => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };

  const exportCsv = () => {
    const headers = EXPORT_COLUMNS.map((c) => c.header);
    const lines = filtered.map((p) => EXPORT_COLUMNS.map((c) => csvField(c.get(p))).join(','));
    const csv = '﻿' + [headers.map(csvField).join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'abyan_projects.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalCost = filtered.reduce((s, p) => s + (p.cost || 0), 0);
  const canCreate = can('projects:create');
  const canImport = !!user && ['super_admin', 'admin'].includes(user.role);
  const canExport = can('projects:view');
  const canDeleteP = !!user && ['super_admin', 'admin'].includes(user.role);

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('المشاريع');
    ws.columns = EXPORT_COLUMNS.map((c) => ({ header: c.header, key: c.key as string, width: 22 }));
    for (const p of filtered) {
      const row: Record<string, unknown> = {};
      EXPORT_COLUMNS.forEach((c) => { row[c.key as string] = c.get(p); });
      ws.addRow(row);
    }
    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };
    headerRow.alignment = { horizontal: 'center', vertical: 'middle', readingOrder: 'rtl' };
    headerRow.commit();
    ws.views = [{ rightToLeft: true, state: 'frozen', ySplit: 1 }];
    const buf = await wb.xlsx.writeBuffer();
    downloadBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'abyan_projects.xlsx');
  };

  const exportPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfProgress({ phase: 'loading-font', percent: 0 });
    try {
      const { promise } = exportProjectsPdf(filtered, {
        onProgress: (p) => setPdfProgress({ phase: p.phase, percent: p.percent }),
      });
      const blob = await promise;
      downloadBlob(blob, 'abyan_projects.pdf');
    } catch (e) {
      window.alert('تعذر إنشاء ملف PDF: ' + (e instanceof Error ? e.message : ''));
    } finally {
      setPdfBusy(false);
      setPdfProgress(null);
    }
  };

  const downloadTemplate = async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('المشاريع');
    ws.columns = [
      { header: 'الاسم', key: 'name' },
      { header: 'القطاع', key: 'sector' },
      { header: 'المديرية', key: 'district' },
      { header: 'الموقع', key: 'location' },
      { header: 'الحالة', key: 'status' },
      { header: 'الأولوية', key: 'priority' },
      { header: 'الإنجاز', key: 'progress' },
      { header: 'التكلفة', key: 'cost' },
      { header: 'المستفيدون', key: 'beneficiaries' },
      { header: 'الدراسة', key: 'studyStatus' },
    ];
    const buf = await wb.xlsx.writeBuffer();
    downloadBlob(
      new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      'abyan_projects_template.xlsx',
    );
  };

  const doImport = async () => {
    if (!importFile) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.set('file', importFile);
      const res = await importProjects(fd);
      setImportResult(res);
      if (res.inserted > 0) reload?.();
    } catch (e) {
      window.alert('تعذر الاستيراد: ' + (e instanceof Error ? e.message : ''));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4]">لوحة تحكم المشاريع</h2>
          <p className="text-sm text-[#b8b8b8] mt-1">
            إدارة كاملة: عرض، تعديل، وإضافة المشاريع. التعديلات تُحفظ على الخادم وتتطلب تسجيل الدخول.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canCreate && (
            <Button icon={Plus} onClick={openAdd}>
              مشروع جديد
            </Button>
          )}
          {canExport && (
            <>
              <Button icon={Download} variant="secondary" onClick={exportCsv} disabled={pdfBusy}>
                تصدير CSV
              </Button>
              <Button icon={FileSpreadsheet} variant="secondary" onClick={exportExcel} disabled={pdfBusy}>
                Excel
              </Button>
              <Button
                icon={pdfBusy ? Loader2 : FileText}
                variant="secondary"
                onClick={exportPdf}
                disabled={pdfBusy}
                className={pdfBusy ? '[&_svg]:animate-spin' : ''}
              >
                {pdfBusy
                  ? pdfProgress
                    ? `PDF ${pdfProgress.percent}%`
                    : 'جاري الإنشاء...'
                  : 'PDF'}
              </Button>
            </>
          )}
          {canImport && (
            <Button icon={Upload} variant="secondary" onClick={() => { setImportResult(null); setImportFile(null); setImportOpen(true); }}>
              استيراد Excel
            </Button>
          )}
          {canDeleteP && (
            <Button
              icon={RotateCcw}
              variant="outline"
              onClick={async () => {
                if (window.confirm('إعادة تعيين البيانات إلى النسخة الأصلية من ملف الإكسل؟')) {
                  try {
                    await resetData();
                  } catch (e) {
                    window.alert('تعذرت الاستعادة: ' + (e instanceof Error ? e.message : ''));
                  }
                }
              }}
            >
              استعادة الأصل
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-[#b8b8b8]">إجمالي المشاريع</p>
          <p className="text-xl font-bold text-[#d4d4d4] tabular-nums">{formatNum(filtered.length)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#b8b8b8]">التكلفة المفلترة</p>
          <p className="text-xl font-bold text-[#d4d4d4] tabular-nums">${formatNum(totalCost)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#b8b8b8]">المضافة يدوياً</p>
          <p className="text-xl font-bold text-[#d4d4d4] tabular-nums">{formatNum(projects.filter((p) => p.custom).length)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#b8b8b8]">الصفحة</p>
          <p className="text-xl font-bold text-[#d4d4d4] tabular-nums">
            {safePage} / {pageCount}
          </p>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#71717a]" />
            <input
              className={inputCls + ' pr-10'}
              placeholder="بحث بالاسم أو الكود أو المديرية أو القطاع..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <Filter className="w-4 h-4 text-[#71717a]" />
            <select className={inputCls + ' w-auto'} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="الكل">كل الحالات</option>
              {STATUS_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select className={inputCls + ' w-auto'} value={pillarFilter} onChange={(e) => { setPillarFilter(e.target.value); setPage(1); }}>
              <option value="الكل">كل الركائز</option>
              {PILLARS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الكود</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">اسم المشروع</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">القطاع</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">المديرية</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الحالة</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الأولوية</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8] w-40">الإنجاز</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">التكلفة</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((p) => (
                <tr key={p.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50 transition-colors">
                  <td className="px-4 py-3 text-xs font-mono font-bold text-[#d4d4d4] whitespace-nowrap">{p.id}</td>
                  <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4] max-w-xs">{p.name}</td>
                  <td className="px-4 py-3 text-xs text-[#b8b8b8]">{p.sector}</td>
                  <td className="px-4 py-3 text-sm text-[#b8b8b8] whitespace-nowrap">{p.district}</td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={priorityVariant(p.priority)}>{p.priority}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <ProgressBar value={p.progress} />
                  </td>
                  <td className="px-4 py-3 text-sm font-bold text-[#d4d4d4] tabular-nums whitespace-nowrap">{formatCurrency(p.cost)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(p)} className="p-2 rounded-lg hover:bg-[rgba(8,66,160,0.1)] text-[#87a9ff]" title="تعديل">
                        <Pencil className="w-4 h-4" />
                      </button>
                       <button onClick={() => onDelete(p)} disabled={!canDeleteP} className="p-2 rounded-lg hover:bg-[rgba(248,113,113,0.12)] text-[#ffb4ab] disabled:opacity-40 disabled:cursor-not-allowed" title="حذف">
                         <Trash2 className="w-4 h-4" />
                       </button>
                    </div>
                  </td>
                </tr>
              ))}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-[#b8b8b8]">
                    لا توجد مشاريع مطابقة
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {pageCount > 1 && (
          <div className="flex items-center justify-center gap-2 p-4 border-t border-[#333333]">
            <Button variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage === 1}>
              السابق
            </Button>
            <span className="text-sm text-[#b8b8b8] tabular-nums">
              {safePage} من {pageCount}
            </span>
            <Button variant="outline" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={safePage === pageCount}>
              التالي
            </Button>
          </div>
        )}
      </Card>

      <ProjectForm key={editing?.id ?? 'new'} open={formOpen} onClose={() => { setFormOpen(false); setEditing(null); }} onSubmit={onSubmit} initial={editing} />

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="استيراد المشاريع من Excel" size="lg">
        <div className="space-y-4">
          <p className="text-sm text-[#b8b8b8]">
            استخدم نفس أعمدة ملف التصدير (بدون عمود «الكود»). تشتق المنصة القطاع الاستراتيجي من عمود «القطاع» (الفرعي) وتولّد كودًا متسلسلًا لكل قطاع مثل <span className="font-mono">FSL-001</span>.
            الصفوف التي بها اسم فارغ أو حالة/أولوية غير صالحة تُتخطّى ويُبلَّغ عنها.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" icon={Download} onClick={downloadTemplate}>
              تنزيل نموذج فارغ
            </Button>
          </div>
          <Field label="ملف Excel (.xlsx)">
            <input
              type="file"
              accept=".xlsx"
              className="block w-full text-sm text-[#b8b8b8] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[rgba(8,66,160,0.1)] file:text-[#87a9ff] file:font-medium hover:file:bg-[rgba(8,66,160,0.15)]"
              onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
            />
          </Field>
          {importResult && (
            <div className={`text-sm rounded-xl p-3 ${importResult.skipped ? 'bg-[rgba(251,191,36,0.12)] text-[#fbbf24]' : 'bg-[rgba(8,66,160,0.1)] text-[#87a9ff]'}`}>
              <p>تم استيراد <b>{importResult.inserted}</b> مشروعًا.</p>
              {importResult.skipped > 0 && (
                <>
                  <p className="mt-1">تم تخطّي <b>{importResult.skipped}</b> صفًا:</p>
                  <ul className="list-disc pr-5 mt-1 space-y-0.5">
                    {importResult.errors.slice(0, 10).map((e, i) => (
                      <li key={i}>صف {e.row}: {e.reason}</li>
                    ))}
                    {importResult.errors.length > 10 && <li>وغيرها...</li>}
                  </ul>
                </>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              إغلاق
            </Button>
            <Button icon={Upload} onClick={doImport} disabled={importing || !importFile}>
              {importing ? 'جارٍ الاستيراد...' : 'استيراد'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.webp,.svg,.txt,.csv,.zip,.rar';

const pubIcon = (mime: string) => {
  if (mime === 'application/pdf') return FileText;
  if (mime.includes('spreadsheet') || mime === 'application/vnd.ms-excel') return FileSpreadsheet;
  if (mime.includes('presentation') || mime === 'application/vnd.ms-powerpoint') return Presentation;
  if (mime.startsWith('image/')) return ImageIcon;
  if (mime === 'application/zip' || mime === 'application/x-rar-compressed') return FileArchive;
  if (mime === 'text/plain' || mime === 'text/csv') return FileText;
  if (mime.startsWith('text/') || mime.includes('word')) return FileText;
  return File;
};

const formatBytes = (n: number) => {
  if (!n) return '0 KB';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return iso;
  }
};

export const PublicationsManagerView = () => {
  const [items, setItems] = useState<Publication[]>([]);
  const [ready, setReady] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Publication | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    listPublications()
      .then(setItems)
      .catch(() => {})
      .finally(() => setReady(true));
  };
  useEffect(load, []);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setCategory('');
    setDescription('');
    setFile(null);
    setFormOpen(true);
  };
  const openEdit = (p: Publication) => {
    setEditing(p);
    setTitle(p.title);
    setCategory(p.category || '');
    setDescription(p.description || '');
    setFile(null);
    setFormOpen(true);
  };

  const submit = async () => {
    if (!title.trim()) {
      window.alert('العنوان مطلوب');
      return;
    }
    if (!editing && !file) {
      window.alert('الملف مطلوب');
      return;
    }
    const fd = new FormData();
    fd.set('title', title);
    fd.set('category', category);
    fd.set('description', description);
    if (file) fd.set('file', file);
    setSaving(true);
    try {
      if (editing) await updatePublication(editing.id, fd);
      else await uploadPublication(fd);
      setFormOpen(false);
      load();
    } catch (e) {
      window.alert('تعذر الحفظ: ' + (e instanceof Error ? e.message : ''));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (p: Publication) => {
    if (!window.confirm(`حذف الإصدار "${p.title}"؟`)) return;
    try {
      await deletePublication(p.id);
      load();
    } catch {
      window.alert('تعذر الحذف');
    }
  };

  return (
    <div className="space-y-4 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#d4d4d4]">إدارة الإصدارات</h2>
          <p className="text-sm text-[#b8b8b8] mt-1">رفع وتسجيل الإصدارات الرسمية وتعديل بياناتها أو حذفها.</p>
        </div>
        <Button icon={FilePlus} onClick={openAdd}>
          إضافة إصدار
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الملف</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">العنوان</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">التصنيف</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">التاريخ</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الحجم</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => {
                const Icon = pubIcon(p.mimeType);
                return (
                  <tr key={p.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50 transition-colors">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[rgba(8,66,160,0.1)] text-[#87a9ff]">
                        <Icon className="w-4 h-4" />
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4] max-w-xs">{p.title}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8]">{p.category || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8] whitespace-nowrap">{formatDate(p.uploadedAt)}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8] whitespace-nowrap">{formatBytes(p.sizeBytes)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <a
                          href={fileUrl(p.id, false)}
                          download
                          className="p-2 rounded-lg hover:bg-[rgba(8,66,160,0.1)] text-[#87a9ff]"
                          title="تنزيل"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                        <button onClick={() => openEdit(p)} className="p-2 rounded-lg hover:bg-[rgba(8,66,160,0.1)] text-[#87a9ff]" title="تعديل">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => onDelete(p)} className="p-2 rounded-lg hover:bg-[rgba(248,113,113,0.12)] text-[#ffb4ab]" title="حذف">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {ready && items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-[#b8b8b8]">
                    لا توجد إصدارات بعد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'تعديل إصدار' : 'إضافة إصدار'} size="lg">
        <div className="space-y-4">
          <Field label="عنوان الإصدار">
            <input
              className={inputCls}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: الخطة الاستراتيجية 2026-2031"
            />
          </Field>
          <Field label="التصنيف (حقل حر)">
            <input
              className={inputCls}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="مثال: إصدارات الخطط التنموية"
            />
          </Field>
          <Field label="وصف مختصر">
            <textarea className={inputCls} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <Field label={editing ? 'استبدال الملف (اختياري)' : 'الملف'}>
            <input
              type="file"
              accept={ACCEPT}
              className="block w-full text-sm text-[#b8b8b8] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[rgba(8,66,160,0.1)] file:text-[#87a9ff] file:font-medium hover:file:bg-[rgba(8,66,160,0.15)]"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {editing && <p className="text-xs text-[#71717a] mt-1">اتركه فارغاً للإبقاء على الملف الحالي.</p>}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              إلغاء
            </Button>
            <Button icon={Upload} onClick={submit} disabled={saving}>
              {saving ? 'جارٍ الحفظ...' : 'حفظ'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const NEWS_ACCENTS = [
  { label: 'أخضر', value: 'bg-[rgba(8,66,160,0.15)] text-[#87a9ff]' },
  { label: 'سماوي', value: 'bg-[rgba(103,232,249,0.15)] text-[#67e8f9]' },
  { label: 'كهرماني', value: 'bg-[rgba(251,191,36,0.15)] text-[#fbbf24]' },
  { label: 'وردي', value: 'bg-rose-100 text-rose-700' },
  { label: 'نيلي', value: 'bg-indigo-100 text-indigo-700' },
];
const NEWS_ACCEPT = '.png,.jpg,.jpeg,.gif,.webp,.mp4,.webm,.ogg,.mov';

const newsMediaIcon = (p: NewsPost) => {
  if (p.video) return Film;
  if (p.image) return ImageIcon;
  return Newspaper;
};

export const NewsManagerView = () => {
  const [items, setItems] = useState<NewsPost[]>([]);
  const [ready, setReady] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<NewsPost | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [accent, setAccent] = useState(NEWS_ACCENTS[0].value);
  const [pinned, setPinned] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setReady(false);
    listNews()
      .then(setItems)
      .catch(() => {})
      .finally(() => setReady(true));
  };
  useEffect(load, []);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setCategory('');
    setDate(new Date().toISOString().slice(0, 10));
    setExcerpt('');
    setBody('');
    setAccent(NEWS_ACCENTS[0].value);
    setPinned(false);
    setImage(null);
    setVideo(null);
    setFormOpen(true);
  };
  const openEdit = (p: NewsPost) => {
    setEditing(p);
    setTitle(p.title);
    setCategory(p.category || '');
    setDate(p.date || new Date().toISOString().slice(0, 10));
    setExcerpt(p.excerpt || '');
    setBody(p.body || '');
    setAccent(p.accent || NEWS_ACCENTS[0].value);
    setPinned(!!p.pinned);
    setImage(null);
    setVideo(null);
    setFormOpen(true);
  };

  const submit = async () => {
    if (!title.trim()) {
      window.alert('العنوان مطلوب');
      return;
    }
    if (!body.trim()) {
      window.alert('نص الخبر مطلوب');
      return;
    }
    const fd = new FormData();
    fd.set('title', title);
    fd.set('category', category);
    fd.set('date', date);
    fd.set('excerpt', excerpt);
    fd.set('body', body);
    fd.set('accent', accent);
    fd.set('pinned', pinned ? '1' : '0');
    if (image) fd.set('image', image);
    if (video) fd.set('video', video);
    setSaving(true);
    try {
      if (editing) await updateNews(editing.id, fd);
      else await createNews(fd);
      setFormOpen(false);
      load();
    } catch (e) {
      window.alert('تعذر الحفظ: ' + (e instanceof Error ? e.message : ''));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (p: NewsPost) => {
    if (!window.confirm(`حذف الخبر "${p.title}"؟`)) return;
    try {
      await deleteNews(p.id);
      load();
    } catch {
      window.alert('تعذر الحذف');
    }
  };

  return (
    <div className="space-y-4 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#d4d4d4]">إدارة المستجدات</h2>
          <p className="text-sm text-[#b8b8b8] mt-1">إضافة وتعديل وحذف الأخبار التي تظهر في الصفحة الرئيسية.</p>
        </div>
        <Button icon={Plus} onClick={openAdd}>
          إضافة خبر
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-[#2a2a2a] border-b border-[#3e3e3e] text-xs">
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">الوسيط</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">العنوان</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">التصنيف</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">التاريخ</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">مثبّت</th>
                <th className="px-4 py-3 font-semibold text-[#b8b8b8]">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => {
                const Icon = newsMediaIcon(p);
                return (
                  <tr key={p.id} className="border-b border-[#333333] hover:bg-[#2a2a2a]/50 transition-colors">
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${p.accent}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-[#d4d4d4] max-w-xs">{p.title}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8]">{p.category || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8] whitespace-nowrap">{p.date}</td>
                    <td className="px-4 py-3 text-xs text-[#b8b8b8]">
                      {p.pinned ? <span className="text-[#fbbf24] font-semibold">نعم</span> : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(p)} className="p-2 rounded-lg hover:bg-[rgba(8,66,160,0.1)] text-[#87a9ff]" title="تعديل">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => onDelete(p)} className="p-2 rounded-lg hover:bg-[rgba(248,113,113,0.12)] text-[#ffb4ab]" title="حذف">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {ready && items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-[#b8b8b8]">
                    لا توجد مستجدات بعد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'تعديل خبر' : 'إضافة خبر'} size="lg">
        <div className="space-y-4">
          <Field label="عنوان الخبر">
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان الخبر" />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="التصنيف">
              <input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="مثال: إعلانات" />
            </Field>
            <Field label="التاريخ">
              <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <Field label="مقتطف قصير">
            <textarea className={inputCls} rows={2} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} placeholder="ملخّص يظهر في البطاقة" />
          </Field>
          <Field label="نص الخبر الكامل">
            <textarea className={inputCls} rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="تفاصيل الخبر" />
          </Field>
          <Field label="لون الشارة">
            <select className={inputCls} value={accent} onChange={(e) => setAccent(e.target.value)}>
              {NEWS_ACCENTS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm text-[#d4d4d4]">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            تثبيت الخبر في الأعلى
          </label>
          <Field label={editing ? 'استبدال الصورة (اختياري)' : 'صورة (اختياري)'}>
            <input
              type="file"
              accept={NEWS_ACCEPT}
              className="block w-full text-sm text-[#b8b8b8] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[rgba(8,66,160,0.1)] file:text-[#87a9ff] file:font-medium hover:file:bg-[rgba(8,66,160,0.15)]"
              onChange={(e) => setImage(e.target.files?.[0] ?? null)}
            />
            {editing && <p className="text-xs text-[#71717a] mt-1">اتركه فارغاً للإبقاء على الوسيط الحالي.</p>}
          </Field>
          <Field label={editing ? 'استبدال الفيديو (اختياري)' : 'فيديو (اختياري)'}>
            <input
              type="file"
              accept={NEWS_ACCEPT}
              className="block w-full text-sm text-[#b8b8b8] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[rgba(8,66,160,0.1)] file:text-[#87a9ff] file:font-medium hover:file:bg-[rgba(8,66,160,0.15)]"
              onChange={(e) => setVideo(e.target.files?.[0] ?? null)}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              إلغاء
            </Button>
            <Button icon={Upload} onClick={submit} disabled={saving}>
              {saving ? 'جارٍ الحفظ...' : 'حفظ'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
