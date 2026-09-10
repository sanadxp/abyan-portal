import { describe, it, expect } from 'vitest';
import type { Project } from '../../src/data/meta';
import { EXPORT_COLUMNS, exportRowAsArray, exportHeaders, pillarName, sourceName } from '../../src/lib/projectsExport';

function projectFixture(over: Partial<Project> = {}): Project {
  return {
    id: 'FSL-001',
    source: 'custom',
    name: 'مشروع اختبار',
    sector: 'التربية والتعليم',
    pillar: 'HUMAN',
    district: 'زنجبار',
    districtRaw: 'زنجبار',
    location: 'موقع تجريبي',
    status: 'قيد التنفيذ',
    priority: 'متوسط',
    progress: 50,
    cost: 1000000,
    beneficiaries: 500,
    components: 'مكون أ، مكون ب',
    studyStatus: 'دراسة مكتملة',
    agency: 'جهة الاختبار',
    notes: 'ملاحظات الاختبار',
    custom: true,
    updatedAt: '2026-08-30T00:00:00.000Z',
    ...over,
  } as Project;
}

describe('projectsExport — column definitions', () => {
  it('exports the expected number of columns (17)', () => {
    expect(EXPORT_COLUMNS.length).toBe(17);
  });
  it('includes the missing critical columns from the previous export', () => {
    const keys = EXPORT_COLUMNS.map((c) => c.key);
    expect(keys).toContain('components');
    expect(keys).toContain('agency');
    expect(keys).toContain('notes');
    expect(keys).toContain('pillarName');
    expect(keys).toContain('sourceName');
    expect(keys).toContain('updatedAtFmt');
  });
  it('uses Arabic headers', () => {
    const headers = exportHeaders();
    expect(headers).toContain('مكونات المشروع');
    expect(headers).toContain('الملاحظات');
    expect(headers).toContain('الجهات المنفذة');
    expect(headers).toContain('الركيزة الاستراتيجية');
  });
});

describe('pillarName + sourceName', () => {
  it('translates pillar IDs to Arabic names', () => {
    expect(pillarName('HUMAN')).toContain('رأس المال البشري');
    expect(pillarName('WASH')).toContain('المياه');
    expect(pillarName('INFRA')).toContain('البنية التحتية');
  });
  it('falls back to id for unknown pillars', () => {
    expect(pillarName('UNKNOWN')).toBe('UNKNOWN');
  });
  it('translates source IDs to Arabic names', () => {
    expect(sourceName('custom')).toBe('مضافة يدوياً');
    expect(sourceName('stalled')).toBe('المشاريع المتعثرة');
  });
});

describe('exportRowAsArray', () => {
  it('returns one value per column in order', () => {
    const p = projectFixture();
    const row = exportRowAsArray(p);
    expect(row.length).toBe(EXPORT_COLUMNS.length);
    expect(row[0]).toBe('FSL-001');
    expect(row[2]).toBe('مشروع اختبار');
  });
  it('formats cost and beneficiaries with thousands separators', () => {
    const p = projectFixture({ cost: 1500000, beneficiaries: 12345 });
    const row = exportRowAsArray(p);
    const costIdx = EXPORT_COLUMNS.findIndex((c) => c.key === 'costFmt');
    const benIdx = EXPORT_COLUMNS.findIndex((c) => c.key === 'beneficiariesFmt');
    expect(row[costIdx]).toBe('1,500,000');
    expect(row[benIdx]).toBe('12,345');
  });
  it('formats updatedAt as YYYY-MM-DD', () => {
    const p = projectFixture({ updatedAt: '2026-08-30T15:45:00.000Z' });
    const row = exportRowAsArray(p);
    const idx = EXPORT_COLUMNS.findIndex((c) => c.key === 'updatedAtFmt');
    expect(row[idx]).toBe('2026-08-30');
  });
  it('handles missing updatedAt gracefully', () => {
    const p = projectFixture({ updatedAt: undefined });
    const row = exportRowAsArray(p);
    const idx = EXPORT_COLUMNS.findIndex((c) => c.key === 'updatedAtFmt');
    expect(row[idx]).toBe('');
  });
  it('handles missing components/notes/agency', () => {
    const p = projectFixture({ components: '', notes: '', agency: '' });
    const row = exportRowAsArray(p);
    const compIdx = EXPORT_COLUMNS.findIndex((c) => c.key === 'components');
    const noteIdx = EXPORT_COLUMNS.findIndex((c) => c.key === 'notes');
    const agIdx = EXPORT_COLUMNS.findIndex((c) => c.key === 'agency');
    expect(row[compIdx]).toBe('');
    expect(row[noteIdx]).toBe('');
    expect(row[agIdx]).toBe('');
  });
});
