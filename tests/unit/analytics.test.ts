import { describe, it, expect } from 'vitest';
import type { Project } from '../../src/data/meta';
import {
  computeKpis,
  normalizeDistrict,
  normalizePillar,
  formatCompact,
  byDistrict,
  filterProjects,
  buildInsights,
} from '../../src/lib/analytics';

function p(over: Partial<Project> = {}): Project {
  return {
    id: 'x-1',
    source: 'custom',
    name: 'مشروع اختبار',
    sector: 'التربية والتعليم',
    pillar: 'HUMAN',
    district: 'زنجبار',
    districtRaw: 'زنجبار',
    location: '',
    status: 'قيد التنفيذ',
    priority: 'متوسط',
    progress: 50,
    cost: 1000,
    beneficiaries: 100,
    components: '',
    studyStatus: '',
    agency: '',
    notes: '',
    custom: false,
    updatedAt: '2026-01-15T00:00:00.000Z',
    ...over,
  } as Project;
}

describe('computeKpis', () => {
  it('weights progress by cost, not simple average', () => {
    const ks = computeKpis([
      p({ id: 'a', cost: 100, progress: 100 }),
      p({ id: 'b', cost: 900, progress: 0 }),
    ]);
    expect(ks.avgProgressWeighted).toBeCloseTo(10, 5);
    expect(ks.avgProgressSimple).toBeCloseTo(50, 5);
    expect(ks.executionRate).toBeCloseTo(10, 5);
  });
  it('does not divide by zero on empty input', () => {
    const ks = computeKpis([]);
    expect(ks.total).toBe(0);
    expect(ks.avgProgressWeighted).toBe(0);
    expect(ks.avgProgressSimple).toBe(0);
    expect(ks.executionRate).toBe(0);
  });
  it('counts urgent/stalled/completed', () => {
    const ks = computeKpis([
      p({ priority: 'طارئ', status: 'متعثر' }),
      p({ status: 'مكتمل' }),
      p({}),
    ]);
    expect(ks.urgent).toBe(1);
    expect(ks.stalled).toBe(1);
    expect(ks.completed).toBe(1);
  });
  it('handles missing progress / beneficiaries without NaN', () => {
    const ks = computeKpis([p({ progress: undefined, cost: 0, beneficiaries: 0 })]);
    expect(Number.isNaN(ks.avgProgressWeighted)).toBe(false);
    expect(Number.isNaN(ks.totalBeneficiaries)).toBe(false);
  });
});

describe('normalizeDistrict', () => {
  it('returns "أخرى" for missing', () => {
    expect(normalizeDistrict(undefined)).toBe('أخرى');
    expect(normalizeDistrict('')).toBe('أخرى');
  });
  it('returns null for sentinel "كل المديريات"', () => {
    expect(normalizeDistrict('كل المديريات')).toBeNull();
  });
  it('maps variant احور to أحور', () => {
    expect(normalizeDistrict('احور')).toBe('أحور');
  });
  it('maps variant موديه to مودية', () => {
    expect(normalizeDistrict('موديه')).toBe('مودية');
  });
  it('returns canonical name as-is', () => {
    expect(normalizeDistrict('زنجبار')).toBe('زنجبار');
  });
  it('returns "أخرى" for unknown district', () => {
    expect(normalizeDistrict('غريب')).toBe('أخرى');
  });
});

describe('normalizePillar', () => {
  it('returns explicit pillar when valid', () => {
    expect(normalizePillar('WASH', 'التربية والتعليم')).toBe('WASH');
  });
  it('falls back to sector→pillar mapping', () => {
    expect(normalizePillar(undefined, 'التربية والتعليم')).toBe('HUMAN');
  });
  it('defaults to GOV for unknown', () => {
    expect(normalizePillar(undefined, 'unknown-sector')).toBe('GOV');
  });
});

describe('formatCompact', () => {
  it('formats billions', () => {
    expect(formatCompact(2_000_000_000)).toBe('2.0 مليار');
  });
  it('formats millions', () => {
    expect(formatCompact(1_500_000)).toBe('1.5 مليون');
  });
  it('formats thousands', () => {
    expect(formatCompact(2500)).toBe('3 ألف');
  });
  it('falls back to plain format for small numbers', () => {
    expect(formatCompact(42)).toBe('42');
  });
  it('handles negatives', () => {
    expect(formatCompact(-1_500_000)).toBe('-1.5 مليون');
  });
});

describe('byDistrict', () => {
  it('routes unknown district to "أخرى"', () => {
    const rows = byDistrict([p({ district: 'غريب' })]);
    const other = rows.find((r) => r.name === 'أخرى');
    expect(other).toBeDefined();
    expect(other!.count).toBe(1);
  });
  it('excludes sentinel "كل المديريات"', () => {
    const rows = byDistrict([p({ district: 'كل المديريات' })]);
    expect(rows.find((r) => r.name === 'كل المديريات')).toBeUndefined();
  });
  it('sorts by count desc', () => {
    const rows = byDistrict([
      p({ id: 'a', district: 'زنجبار' }),
      p({ id: 'b', district: 'خنفر' }),
      p({ id: 'c', district: 'خنفر' }),
    ]);
    expect(rows[0].name).toBe('خنفر');
    expect(rows[0].count).toBe(2);
  });
  it('counts stalled projects', () => {
    const rows = byDistrict([
      p({ district: 'زنجبار', status: 'متعثر' }),
      p({ district: 'زنجبار', status: 'قيد التنفيذ' }),
    ]);
    const z = rows.find((r) => r.name === 'زنجبار')!;
    expect(z.stalled).toBe(1);
  });
});

describe('filterProjects', () => {
  const projects = [
    p({ id: 'a', district: 'زنجبار', pillar: 'HUMAN', status: 'قيد التنفيذ', priority: 'متوسط' }),
    p({ id: 'b', district: 'خنفر', pillar: 'WASH', status: 'مكتمل', priority: 'طارئ', updatedAt: '2025-01-01T00:00:00.000Z' }),
    p({ id: 'c', district: 'زنجبار', pillar: 'WASH', status: 'متعثر', priority: 'منخفض' }),
  ];
  it('filters by district', () => {
    expect(filterProjects(projects, { district: 'زنجبار' }).length).toBe(2);
  });
  it('filters by pillar', () => {
    expect(filterProjects(projects, { pillar: 'WASH' }).length).toBe(2);
  });
  it('filters by status', () => {
    expect(filterProjects(projects, { status: 'متعثر' }).length).toBe(1);
  });
  it('filters by priority', () => {
    expect(filterProjects(projects, { priority: 'طارئ' }).length).toBe(1);
  });
  it('filters by year', () => {
    expect(filterProjects(projects, { year: '2025' }).length).toBe(1);
  });
  it('combines multiple filters', () => {
    expect(filterProjects(projects, { district: 'زنجبار', pillar: 'HUMAN' }).length).toBe(1);
  });
});

describe('buildInsights', () => {
  it('produces 4-5 insight lines for normal data', () => {
    const kpis = computeKpis([
      p({ district: 'زنجبار' }),
      p({ id: 'b', district: 'خنفر' }),
    ]);
    const pillars = [{ id: 'HUMAN', name: 'H', short: 'H', count: 2, cost: 100 }];
    const dists = byDistrict([p({ district: 'زنجبار' })]);
    const insights = buildInsights(kpis, pillars, dists);
    expect(insights.length).toBeGreaterThanOrEqual(4);
    expect(insights[0]).toContain('زنجبار');
  });
  it('handles empty data without throwing', () => {
    const insights = buildInsights(computeKpis([]), [], []);
    expect(Array.isArray(insights)).toBe(true);
  });
});
