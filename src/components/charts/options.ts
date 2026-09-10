import type { EChartsOption } from 'echarts';
import { STATUS_LIST, formatNum } from '../../data/meta';
import type { CountCost } from '../../lib/analytics';
import type { PillarAgg, DistrictAgg, YearAgg } from '../../lib/analytics';

export const FONT = "'Cairo', 'Tajawal', sans-serif";

export const PILLAR_HEX: Record<string, string> = {
  FSL: '#10b981',
  INFRA: '#f59e0b',
  WASH: '#06b6d4',
  HUMAN: '#f43f5e',
  SOCIAL: '#ec4899',
  GOV: '#64748b',
};

const STATUS_HEX = ['#ef4444', '#f59e0b', '#06b6d4', '#a855f7', '#94a3b8', '#10b981'];
const PRIORITY_HEX: Record<string, string> = {
  طارئ: '#ef4444',
  متوسط: '#f59e0b',
  منخفض: '#10b981',
};

const statusColor = (name: string) => STATUS_HEX[STATUS_LIST.findIndex((s) => s === name)] || '#10b981';

export function statusPieOption(rows: CountCost[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0, textStyle: { fontFamily: FONT }, type: 'scroll' },
    series: [
      {
        type: 'pie',
        radius: ['42%', '70%'],
        center: ['50%', '44%'],
        data: rows.map((r) => ({ name: r.name, value: r.count, itemStyle: { color: statusColor(r.name) } })),
        label: { fontFamily: FONT, formatter: '{b}\n{c}' },
      },
    ],
  };
}

export function statusBarOption(rows: CountCost[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 16, bottom: 8, top: 24, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { type: 'category', data: rows.map((r) => r.name), axisLabel: { fontFamily: FONT, interval: 0, fontSize: 10, hideOverlap: true } },
    yAxis: { type: 'value' },
    series: [
      {
        type: 'bar',
        data: rows.map((r) => ({ value: r.count, itemStyle: { color: statusColor(r.name), borderRadius: [6, 6, 0, 0] } })),
        barWidth: '55%',
      },
    ],
  };
}

export function pillarBarOption(rows: PillarAgg[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 8, bottom: 8, top: 32, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { top: 0, textStyle: { fontFamily: FONT }, data: ['عدد المشاريع', 'التكلفة'] },
    xAxis: { type: 'category', data: rows.map((r) => r.id), axisLabel: { fontFamily: FONT } },
    yAxis: [
      { type: 'value', name: 'عدد' },
      { type: 'value', name: 'تكلفة', axisLabel: { formatter: (v: any) => (v / 1e6).toFixed(0) + 'M' } },
    ],
    series: [
      {
        name: 'عدد المشاريع',
        type: 'bar',
        data: rows.map((r) => ({ value: r.count, itemStyle: { color: PILLAR_HEX[r.id] || '#10b981', borderRadius: [6, 6, 0, 0] } })),
        barWidth: '45%',
      },
      { name: 'التكلفة', type: 'line', yAxisIndex: 1, data: rows.map((r) => r.cost), itemStyle: { color: '#0f766e' }, smooth: true },
    ],
  };
}

export function pillarRadarOption(rows: PillarAgg[]): EChartsOption {
  const max = Math.max(...rows.map((r) => r.count), 1);
  return {
    textStyle: { fontFamily: FONT },
    tooltip: {},
    radar: { indicator: rows.map((r) => ({ name: r.id, max })), radius: '65%' },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: rows.map((r) => r.count),
            name: 'عدد المشاريع',
            areaStyle: { opacity: 0.25 },
            lineStyle: { color: '#059669' },
            itemStyle: { color: '#059669' },
          },
        ],
      },
    ],
  };
}

export function priorityDoughnutOption(rows: CountCost[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0, textStyle: { fontFamily: FONT } },
    series: [
      {
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['50%', '44%'],
        data: rows.map((r) => ({ name: r.name, value: r.count, itemStyle: { color: PRIORITY_HEX[r.name] } })),
        label: { fontFamily: FONT, formatter: '{b}: {c}' },
      },
    ],
  };
}

export function districtBarOption(rows: DistrictAgg[], metric: 'count' | 'cost' = 'count'): EChartsOption {
  const data = [...rows].sort((a, b) => (metric === 'cost' ? a.cost - b.cost : a.count - b.count));
  const GREEN_STOPS = ['#d1fae5', '#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#059669', '#047857'];
  const max = Math.max(1, ...data.map((r) => (metric === 'cost' ? r.cost : r.count)));
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 24, bottom: 8, top: 16, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: data.map((r) => r.name), axisLabel: { fontFamily: FONT } },
    series: [
      {
        type: 'bar',
        data: data.map((r) => {
          const v = metric === 'cost' ? r.cost : r.count;
          const idx = Math.min(GREEN_STOPS.length - 1, Math.round((max ? v / max : 0) * (GREEN_STOPS.length - 1)));
          return { value: v, itemStyle: { color: GREEN_STOPS[idx], borderRadius: [0, 6, 6, 0] } };
        }),
        barWidth: '60%',
        emphasis: { itemStyle: { color: '#047857' } },
      },
    ],
  };
}

export function sectorBarOption(rows: CountCost[]): EChartsOption {
  const data = [...rows].reverse();
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 16, bottom: 8, top: 16, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { type: 'value' },
    yAxis: {
      type: 'category',
      data: data.map((r) => r.name),
      axisLabel: { fontFamily: FONT, fontSize: 10, width: 170, overflow: 'truncate' },
    },
    series: [
      {
        type: 'bar',
        data: data.map((r) => ({ value: r.count, itemStyle: { color: '#0ea5e9', borderRadius: [0, 6, 6, 0] } })),
        barWidth: '55%',
      },
    ],
  };
}

export function timelineLineOption(rows: YearAgg[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 16, bottom: 8, top: 24, containLabel: true },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: rows.map((r) => r.year), axisLabel: { fontFamily: FONT } },
    yAxis: { type: 'value', name: 'مشاريع' },
    series: [
      {
        type: 'line',
        data: rows.map((r) => r.count),
        smooth: true,
        areaStyle: { opacity: 0.15, color: '#059669' },
        itemStyle: { color: '#059669' },
        lineStyle: { width: 3 },
      },
    ],
  };
}

const SOURCE_COLORS = ['#ef4444', '#06b6d4', '#94a3b8', '#a855f7', '#10b981'];

export function sourceBarOption(rows: CountCost[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 16, bottom: 8, top: 24, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: {
      type: 'category',
      data: rows.map((r) => r.name),
      axisLabel: { fontFamily: FONT, interval: 0, fontSize: 9, hideOverlap: true },
    },
    yAxis: { type: 'value' },
    series: [
      {
        type: 'bar',
        data: rows.map((r, i) => ({
          value: r.count,
          itemStyle: { color: SOURCE_COLORS[i % SOURCE_COLORS.length], borderRadius: [6, 6, 0, 0] },
        })),
        barWidth: '55%',
      },
    ],
  };
}

export function populationBarOption(rows: { name: string; population: number }[]): EChartsOption {
  const data = [...rows].sort((a, b) => b.population - a.population);
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 24, bottom: 8, top: 16, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (p: any) => `${p[0].name}: ${formatNum(p[0].value)} نسمة` },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: data.map((r) => r.name), axisLabel: { fontFamily: FONT } },
    series: [
      {
        type: 'bar',
        data: data.map((r) => ({ value: r.population, itemStyle: { color: '#0ea5e9', borderRadius: [0, 6, 6, 0] } })),
        barWidth: '60%',
      },
    ],
  };
}

export function genderStackedOption(rows: { name: string; males: number; females: number }[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 24, bottom: 8, top: 32, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { top: 0, textStyle: { fontFamily: FONT }, data: ['ذكور', 'إناث'] },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: rows.map((r) => r.name), axisLabel: { fontFamily: FONT } },
    series: [
      { name: 'ذكور', type: 'bar', stack: 'g', data: rows.map((r) => r.males), itemStyle: { color: '#0ea5e9' }, barWidth: '60%' },
      { name: 'إناث', type: 'bar', stack: 'g', data: rows.map((r) => r.females), itemStyle: { color: '#ec4899' } },
    ],
  };
}

export function areaBarOption(rows: { name: string; area: number; density: number }[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 8, bottom: 8, top: 32, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { top: 0, textStyle: { fontFamily: FONT }, data: ['المساحة (كم²)', 'الكثافة/كم²'] },
    xAxis: { type: 'category', data: rows.map((r) => r.name), axisLabel: { fontFamily: FONT, fontSize: 10, hideOverlap: true } },
    yAxis: [
      { type: 'value', name: 'كم²' },
      { type: 'value', name: 'نسمة/كم²' },
    ],
    series: [
      { name: 'المساحة (كم²)', type: 'bar', data: rows.map((r) => r.area), itemStyle: { color: '#22c55e', borderRadius: [6, 6, 0, 0] }, barWidth: '50%' },
      { name: 'الكثافة/كم²', type: 'line', yAxisIndex: 1, data: rows.map((r) => r.density), itemStyle: { color: '#f59e0b' }, smooth: true },
    ],
  };
}

export function displacedBarOption(rows: { name: string; displaced: number }[]): EChartsOption {
  const data = [...rows].sort((a, b) => b.displaced - a.displaced);
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 24, bottom: 8, top: 16, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (p: any) => `${p[0].name}: ${formatNum(p[0].value)} نازح` },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: data.map((r) => r.name), axisLabel: { fontFamily: FONT } },
    series: [
      {
        type: 'bar',
        data: data.map((r) => ({ value: r.displaced, itemStyle: { color: '#f43f5e', borderRadius: [0, 6, 6, 0] } })),
        barWidth: '60%',
      },
    ],
  };
}

export function livelihoodStackedOption(rows: { name: string; farmers: number; fishermen: number }[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 24, bottom: 8, top: 32, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { top: 0, textStyle: { fontFamily: FONT }, data: ['مزارعون', 'صيادون'] },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: rows.map((r) => r.name), axisLabel: { fontFamily: FONT } },
    series: [
      { name: 'مزارعون', type: 'bar', stack: 'l', data: rows.map((r) => r.farmers), itemStyle: { color: '#16a34a' }, barWidth: '60%' },
      { name: 'صيادون', type: 'bar', stack: 'l', data: rows.map((r) => r.fishermen), itemStyle: { color: '#06b6d4' } },
    ],
  };
}

export function coverageBarOption(rows: { name: string; ben: number; population: number }[]): EChartsOption {
  return {
    textStyle: { fontFamily: FONT },
    grid: { left: 8, right: 24, bottom: 8, top: 32, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { top: 0, textStyle: { fontFamily: FONT }, data: ['المستفيدون', 'السكان'] },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: rows.map((r) => r.name), axisLabel: { fontFamily: FONT } },
    series: [
      { name: 'المستفيدون', type: 'bar', data: rows.map((r) => r.ben), itemStyle: { color: '#059669', borderRadius: [0, 6, 6, 0] }, barWidth: '55%' },
      { name: 'السكان', type: 'bar', data: rows.map((r) => r.population), itemStyle: { color: '#cbd5e1', borderRadius: [0, 6, 6, 0] } },
    ],
  };
}
