import type { EChartsOption } from 'echarts';
import { STATUS_LIST, formatNum } from '../../data/meta';
import type { CountCost } from '../../lib/analytics';
import type { PillarAgg, DistrictAgg, YearAgg } from '../../lib/analytics';

export const FONT = "'Cairo', 'Tajawal', sans-serif";
const DARK_THEME = {
  textStyle: { color: '#b8b8b8', fontFamily: FONT },
  tooltip: { backgroundColor: '#2a2a2a', borderColor: '#3e3e3e', textStyle: { color: '#d4d4d4' } },
  legend: { textStyle: { color: '#b8b8b8', fontFamily: FONT } },
  xAxis: { axisLine: { lineStyle: { color: '#3e3e3e' } }, axisTick: { lineStyle: { color: '#3e3e3e' } }, axisLabel: { color: '#b8b8b8' }, splitLine: { lineStyle: { color: '#2a2a2a' } } },
  yAxis: { axisLine: { lineStyle: { color: '#3e3e3e' } }, axisTick: { lineStyle: { color: '#3e3e3e' } }, axisLabel: { color: '#b8b8b8' }, splitLine: { lineStyle: { color: '#2a2a2a' } } },
};

export const PILLAR_HEX: Record<string, string> = {
  FSL: '#4db6ac',
  INFRA: '#fbbf24',
  WASH: '#67e8f9',
  HUMAN: '#f87171',
  SOCIAL: '#f472b6',
  GOV: '#94a3b8',
};

const STATUS_HEX = [
  '#94a3b8',
  '#67e8f9',
  '#a78bfa',
  '#818cf8',
  '#fbbf24',
  '#22c55e',
  '#f59e0b',
  '#f87171',
  '#4db6ac',
  '#71717a',
];
const PRIORITY_HEX: Record<string, string> = {
  طارئ: '#f87171',
  متوسط: '#fbbf24',
  منخفض: '#4db6ac',
};

const statusColor = (name: string) => STATUS_HEX[STATUS_LIST.findIndex((s) => s === name)] || '#4db6ac';

export function statusPieOption(rows: CountCost[]): EChartsOption {
  return {
    ...DARK_THEME,
    tooltip: { ...DARK_THEME.tooltip, trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { ...DARK_THEME.legend, bottom: 0, type: 'scroll' },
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
    ...DARK_THEME,
    grid: { left: 8, right: 16, bottom: 8, top: 24, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { ...DARK_THEME.xAxis, type: 'category', data: rows.map((r) => r.name), axisLabel: { ...DARK_THEME.xAxis.axisLabel, fontFamily: FONT, interval: 0, fontSize: 10, hideOverlap: true } },
    yAxis: { ...DARK_THEME.yAxis, type: 'value' },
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
    ...DARK_THEME,
    grid: { left: 8, right: 8, bottom: 8, top: 32, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { ...DARK_THEME.legend, top: 0, data: ['عدد المشاريع', 'التكلفة'] },
    xAxis: { ...DARK_THEME.xAxis, type: 'category', data: rows.map((r) => r.id) },
    yAxis: [
      { ...DARK_THEME.yAxis, type: 'value', name: 'عدد' },
      { ...DARK_THEME.yAxis, type: 'value', name: 'تكلفة', axisLabel: { formatter: (v: any) => (v / 1e6).toFixed(0) + 'M' } },
    ],
    series: [
      {
        name: 'عدد المشاريع',
        type: 'bar',
        data: rows.map((r) => ({ value: r.count, itemStyle: { color: PILLAR_HEX[r.id] || '#4db6ac', borderRadius: [6, 6, 0, 0] } })),
        barWidth: '45%',
      },
      { name: 'التكلفة', type: 'line', yAxisIndex: 1, data: rows.map((r) => r.cost), itemStyle: { color: '#5cc4b8' }, smooth: true },
    ],
  };
}

export function pillarRadarOption(rows: PillarAgg[]): EChartsOption {
  const max = Math.max(...rows.map((r) => r.count), 1);
  return {
    ...DARK_THEME,
    tooltip: { ...DARK_THEME.tooltip },
    radar: { indicator: rows.map((r) => ({ name: r.id, max })), radius: '65%' },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: rows.map((r) => r.count),
            name: 'عدد المشاريع',
            areaStyle: { opacity: 0.25 },
            lineStyle: { color: '#5cc4b8' },
            itemStyle: { color: '#5cc4b8' },
          },
        ],
      },
    ],
  };
}

export function priorityDoughnutOption(rows: CountCost[]): EChartsOption {
  return {
    ...DARK_THEME,
    tooltip: { ...DARK_THEME.tooltip, trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { ...DARK_THEME.legend, bottom: 0 },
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
  const GREEN_STOPS = ['#1a3a2a', '#1f4d3a', '#2a6650', '#358068', '#4db6ac', '#5cc4b8', '#6dd5ca'];
  const max = Math.max(1, ...data.map((r) => (metric === 'cost' ? r.cost : r.count)));
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 24, bottom: 8, top: 16, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { ...DARK_THEME.xAxis, type: 'value' },
    yAxis: { ...DARK_THEME.yAxis, type: 'category', data: data.map((r) => r.name) },
    series: [
      {
        type: 'bar',
        data: data.map((r) => {
          const v = metric === 'cost' ? r.cost : r.count;
          const idx = Math.min(GREEN_STOPS.length - 1, Math.round((max ? v / max : 0) * (GREEN_STOPS.length - 1)));
          return { value: v, itemStyle: { color: GREEN_STOPS[idx], borderRadius: [0, 6, 6, 0] } };
        }),
        barWidth: '60%',
        emphasis: { itemStyle: { color: '#6dd5ca' } },
      },
    ],
  };
}

export function sectorBarOption(rows: CountCost[]): EChartsOption {
  const data = [...rows].reverse();
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 16, bottom: 8, top: 16, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { ...DARK_THEME.xAxis, type: 'value' },
    yAxis: {
      ...DARK_THEME.yAxis,
      type: 'category',
      data: data.map((r) => r.name),
      axisLabel: { ...DARK_THEME.yAxis.axisLabel, fontSize: 10, width: 170, overflow: 'truncate' },
    },
    series: [
      {
        type: 'bar',
        data: data.map((r) => ({ value: r.count, itemStyle: { color: '#60a5fa', borderRadius: [0, 6, 6, 0] } })),
        barWidth: '55%',
      },
    ],
  };
}

export function timelineLineOption(rows: YearAgg[]): EChartsOption {
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 16, bottom: 8, top: 24, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis' },
    xAxis: { ...DARK_THEME.xAxis, type: 'category', data: rows.map((r) => r.year) },
    yAxis: { ...DARK_THEME.yAxis, type: 'value', name: 'مشاريع' },
    series: [
      {
        type: 'line',
        data: rows.map((r) => r.count),
        smooth: true,
        areaStyle: { opacity: 0.15, color: '#5cc4b8' },
        itemStyle: { color: '#5cc4b8' },
        lineStyle: { width: 3 },
      },
    ],
  };
}

const SOURCE_COLORS = ['#f87171', '#67e8f9', '#94a3b8', '#c084fc', '#4db6ac'];

export function sourceBarOption(rows: CountCost[]): EChartsOption {
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 16, bottom: 8, top: 24, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: {
      ...DARK_THEME.xAxis,
      type: 'category',
      data: rows.map((r) => r.name),
      axisLabel: { ...DARK_THEME.xAxis.axisLabel, interval: 0, fontSize: 9, hideOverlap: true },
    },
    yAxis: { ...DARK_THEME.yAxis, type: 'value' },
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
    ...DARK_THEME,
    grid: { left: 8, right: 24, bottom: 8, top: 16, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (p: any) => `${p[0].name}: ${formatNum(p[0].value)} نسمة` },
    xAxis: { ...DARK_THEME.xAxis, type: 'value' },
    yAxis: { ...DARK_THEME.yAxis, type: 'category', data: data.map((r) => r.name) },
    series: [
      {
        type: 'bar',
        data: data.map((r) => ({ value: r.population, itemStyle: { color: '#60a5fa', borderRadius: [0, 6, 6, 0] } })),
        barWidth: '60%',
      },
    ],
  };
}

export function genderStackedOption(rows: { name: string; males: number; females: number }[]): EChartsOption {
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 24, bottom: 8, top: 32, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { ...DARK_THEME.legend, top: 0, data: ['ذكور', 'إناث'] },
    xAxis: { ...DARK_THEME.xAxis, type: 'value' },
    yAxis: { ...DARK_THEME.yAxis, type: 'category', data: rows.map((r) => r.name) },
    series: [
      { name: 'ذكور', type: 'bar', stack: 'g', data: rows.map((r) => r.males), itemStyle: { color: '#60a5fa' }, barWidth: '60%' },
      { name: 'إناث', type: 'bar', stack: 'g', data: rows.map((r) => r.females), itemStyle: { color: '#f472b6' } },
    ],
  };
}

export function areaBarOption(rows: { name: string; area: number; density: number }[]): EChartsOption {
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 8, bottom: 8, top: 32, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { ...DARK_THEME.legend, top: 0, data: ['المساحة (كم²)', 'الكثافة/كم²'] },
    xAxis: { ...DARK_THEME.xAxis, type: 'category', data: rows.map((r) => r.name), axisLabel: { ...DARK_THEME.xAxis.axisLabel, fontSize: 10, hideOverlap: true } },
    yAxis: [
      { ...DARK_THEME.yAxis, type: 'value', name: 'كم²' },
      { ...DARK_THEME.yAxis, type: 'value', name: 'نسمة/كم²' },
    ],
    series: [
      { name: 'المساحة (كم²)', type: 'bar', data: rows.map((r) => r.area), itemStyle: { color: '#4db6ac', borderRadius: [6, 6, 0, 0] }, barWidth: '50%' },
      { name: 'الكثافة/كم²', type: 'line', yAxisIndex: 1, data: rows.map((r) => r.density), itemStyle: { color: '#fbbf24' }, smooth: true },
    ],
  };
}

export function displacedBarOption(rows: { name: string; displaced: number }[]): EChartsOption {
  const data = [...rows].sort((a, b) => b.displaced - a.displaced);
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 24, bottom: 8, top: 16, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (p: any) => `${p[0].name}: ${formatNum(p[0].value)} نازح` },
    xAxis: { ...DARK_THEME.xAxis, type: 'value' },
    yAxis: { ...DARK_THEME.yAxis, type: 'category', data: data.map((r) => r.name) },
    series: [
      {
        type: 'bar',
        data: data.map((r) => ({ value: r.displaced, itemStyle: { color: '#f87171', borderRadius: [0, 6, 6, 0] } })),
        barWidth: '60%',
      },
    ],
  };
}

export function livelihoodStackedOption(rows: { name: string; farmers: number; fishermen: number }[]): EChartsOption {
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 24, bottom: 8, top: 32, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { ...DARK_THEME.legend, top: 0, data: ['مزارعون', 'صيادون'] },
    xAxis: { ...DARK_THEME.xAxis, type: 'value' },
    yAxis: { ...DARK_THEME.yAxis, type: 'category', data: rows.map((r) => r.name) },
    series: [
      { name: 'مزارعون', type: 'bar', stack: 'l', data: rows.map((r) => r.farmers), itemStyle: { color: '#4db6ac' }, barWidth: '60%' },
      { name: 'صيادون', type: 'bar', stack: 'l', data: rows.map((r) => r.fishermen), itemStyle: { color: '#67e8f9' } },
    ],
  };
}

export function coverageBarOption(rows: { name: string; ben: number; population: number }[]): EChartsOption {
  return {
    ...DARK_THEME,
    grid: { left: 8, right: 24, bottom: 8, top: 32, containLabel: true },
    tooltip: { ...DARK_THEME.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { ...DARK_THEME.legend, top: 0, data: ['المستفيدون', 'السكان'] },
    xAxis: { ...DARK_THEME.xAxis, type: 'value' },
    yAxis: { ...DARK_THEME.yAxis, type: 'category', data: rows.map((r) => r.name) },
    series: [
      { name: 'المستفيدون', type: 'bar', data: rows.map((r) => r.ben), itemStyle: { color: '#5cc4b8', borderRadius: [0, 6, 6, 0] }, barWidth: '55%' },
      { name: 'السكان', type: 'bar', data: rows.map((r) => r.population), itemStyle: { color: '#52525b', borderRadius: [0, 6, 6, 0] } },
    ],
  };
}
