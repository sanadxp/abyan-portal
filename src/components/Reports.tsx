import React, { useMemo } from 'react';
import { FileText, Download, Printer, TrendingUp, AlertTriangle, Users } from 'lucide-react';
import { PILLARS, STATUS_LIST, PRIORITY_LIST, formatNum, type Project } from '../data/meta';
import { PILLAR_BAR } from '../lib/pillarColors';
import { avgBeneficiaries } from '../lib/stats';
import { Badge, Button } from './ui';

interface Props {
  projects: Project[];
}

export const ReportsView = ({ projects }: Props) => {
  const report = useMemo(() => {
    const totalCost = projects.reduce((s, p) => s + (p.cost || 0), 0);
    const totalBen = avgBeneficiaries(projects);
    const byStatus: Record<string, number> = {};
    const byPillar = PILLARS.map((p) => {
      const items = projects.filter((x) => x.pillar === p.id);
      return { ...p, count: items.length, cost: items.reduce((s, x) => s + (x.cost || 0), 0) };
    });
    for (const p of projects) byStatus[p.status] = (byStatus[p.status] || 0) + 1;
    const byPriority: Record<string, number> = {};
    for (const p of projects) byPriority[p.priority] = (byPriority[p.priority] || 0) + 1;
    const urgent = projects.filter((p) => p.priority === 'طارئ').length;
    const stalled = projects.filter((p) => p.status === 'متعثر' || p.status === 'قيد التنفيذ').length;
    return { totalCost, totalBen, byStatus, byPillar, byPriority, urgent, stalled, count: projects.length };
  }, [projects]);

  const csvField = (v: unknown): string => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };

  const exportCsv = () => {
    const headers = ['الكود', 'الاسم', 'القطاع', 'الركيزة', 'المديرية', 'الحالة', 'الأولوية', 'الإنجاز', 'التكلفة', 'المستفيدون'];
    const lines = projects.map((p) =>
      [p.id, p.name, p.sector, PILLARS.find((x) => x.id === p.pillar)?.name, p.district, p.status, p.priority, p.progress, p.cost, p.beneficiaries]
        .map(csvField)
        .join(','),
    );
    const csv = '﻿' + [headers.map(csvField).join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'abyan_report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between print:hidden">
        <h2 className="text-2xl font-bold text-[#d4d4d4]">التقارير التحليلية</h2>
        <div className="flex gap-3">
          <Button icon={Download} variant="secondary" onClick={exportCsv}>تصدير CSV</Button>
          <Button icon={Printer} variant="outline" onClick={() => window.print()}>طباعة التقرير</Button>
        </div>
      </div>

      <div className="bg-[#252525] rounded-2xl border border-[#3e3e3e] p-8 print:shadow-none">
        <div className="text-center border-b border-[#333333] pb-6 mb-6">
          <h1 className="text-2xl font-bold text-[#d4d4d4]">التقرير التحليلي الشامل</h1>
          <p className="text-[#b8b8b8] mt-1">الخطة الاستراتيجية لمحافظة أبين 2026 - 2031</p>
          <p className="text-xs text-[#71717a] mt-2">تاريخ الإصدار: {new Date().toLocaleDateString('ar-EG')}</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Summary icon={TrendingUp} color="text-[#60a5fa]" bg="bg-[rgba(96,165,250,0.15)]" title="إجمالي الاحتياج" value={`$${formatNum(report.totalCost)}`} />
          <Summary icon={FileText} color="text-[#b8b8b8]" bg="bg-[#2a2a2a]" title="عدد المشاريع" value={formatNum(report.count)} />
          <Summary icon={AlertTriangle} color="text-[#ffb4ab]" bg="bg-[rgba(248,113,113,0.15)]" title="مشاريع متعثرة/قيد التنفيذ" value={formatNum(report.stalled)} />
          <Summary icon={Users} color="text-[#87a9ff]" bg="bg-[rgba(8,66,160,0.15)]" title="متوسط المستفيدين لكل مشروع" value={formatNum(report.totalBen)} />
        </div>

        <section className="mb-8">
          <h3 className="text-lg font-bold text-[#d4d4d4] mb-4">التوزيع حسب الركيزة الاستراتيجية</h3>
          <div className="space-y-3">
            {report.byPillar.map((p) => {
              const share = report.totalCost ? Math.round((p.cost / report.totalCost) * 100) : 0;
              return (
                <div key={p.id} className="flex items-center justify-between gap-4">
                  <span className="text-sm text-[#d4d4d4] w-64 truncate">{p.name}</span>
                  <div className="flex-1 bg-[#2a2a2a] rounded-full h-3 overflow-hidden">
                    <div className={`h-3 rounded-full ${PILLAR_BAR[p.id]}`} style={{ width: `${share}%` }} />
                  </div>
                  <span className="text-sm font-bold text-[#d4d4d4] tabular-nums w-32 text-left">${formatNum(p.cost)}</span>
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <section>
            <h3 className="text-lg font-bold text-[#d4d4d4] mb-4">حسب الحالة</h3>
            <div className="space-y-2">
              {STATUS_LIST.map((k) => (
                <div key={k} className="flex justify-between border-b border-[#333333] pb-2">
                  <span className="text-sm text-[#b8b8b8]">{k}</span>
                  <Badge>{formatNum(report.byStatus[k] || 0)}</Badge>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h3 className="text-lg font-bold text-[#d4d4d4] mb-4">حسب الأولوية</h3>
            <div className="space-y-2">
              {PRIORITY_LIST.map((k) => (
                <div key={k} className="flex justify-between border-b border-[#333333] pb-2">
                  <span className="text-sm text-[#b8b8b8]">{k}</span>
                  <Badge variant={k === 'طارئ' ? 'danger' : k === 'متوسط' ? 'warning' : 'default'}>{formatNum(report.byPriority[k] || 0)}</Badge>
                </div>
              ))}
            </div>
          </section>
        </div>

        <p className="text-xs text-[#71717a] mt-8 text-center">
          مصدر البيانات: ملف abyan_data.xlsx (خطة الاحتياجات والتدخلات الإنسانية والتعافي بمحافظة أبين).
        </p>
      </div>
    </div>
  );
};

const Summary = ({ icon: Icon, color, bg, title, value }: { icon: React.ComponentType<{ className?: string }>; color: string; bg: string; title: string; value: string }) => (
  <div className="bg-[#2a2a2a] rounded-xl p-4 flex items-center gap-3">
    <div className={`p-3 rounded-xl ${bg} ${color}`}><Icon className="w-5 h-5" /></div>
    <div>
      <p className="text-xs text-[#b8b8b8]">{title}</p>
      <p className="text-lg font-bold text-[#d4d4d4] tabular-nums">{value}</p>
    </div>
  </div>
);
