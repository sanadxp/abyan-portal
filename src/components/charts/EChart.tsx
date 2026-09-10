import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';

type EventHandlers = Record<string, (params: any) => void>;

export function EChart({
  option,
  height = 320,
  className,
  onEvents,
}: {
  option: EChartsOption;
  height?: number;
  className?: string;
  onEvents?: EventHandlers;
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const eventsRef = useRef<EventHandlers | undefined>(undefined);

  useEffect(() => {
    if (!elRef.current) return;
    const chart = echarts.init(elRef.current, undefined, { renderer: 'canvas' });
    chartRef.current = chart;
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(elRef.current);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    eventsRef.current = onEvents;
    chart.setOption(option, true);
    chart.off('click');
    if (eventsRef.current?.click) chart.on('click', eventsRef.current.click);
  }, [option, onEvents]);

  return <div ref={elRef} style={{ height, width: '100%' }} className={className} />;
}
