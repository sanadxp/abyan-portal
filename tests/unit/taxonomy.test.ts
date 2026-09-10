import { describe, it, expect } from 'vitest';
import { mapSectorToPillar } from '../../server/taxonomy.mjs';

describe('mapSectorToPillar', () => {
  it('maps known sectors to their pillar', () => {
    expect(mapSectorToPillar('التربية والتعليم')).toBe('HUMAN');
    expect(mapSectorToPillar('جامعة أبين')).toBe('HUMAN');
    expect(mapSectorToPillar('الاتصالات وتقنية المعلومات')).toBe('INFRA');
    expect(mapSectorToPillar('الاشغال العامة والطرق')).toBe('INFRA');
    expect(mapSectorToPillar('الزراعة والري')).toBe('FSL');
    expect(mapSectorToPillar('الشؤون الاجتماعية والعمل')).toBe('SOCIAL');
  });
  it('falls back to WASH for water/environment regex match', () => {
    expect(mapSectorToPillar('البيئة والسواحل')).toBe('WASH');
    expect(mapSectorToPillar('الصرف الصحي')).toBe('WASH');
  });
  it('falls back to FSL for fisheries regex match', () => {
    expect(mapSectorToPillar('قطاع المصائد')).toBe('FSL');
    expect(mapSectorToPillar('الأسماك والثروة')).toBe('FSL');
  });
  it('defaults to GOV for unknown sector', () => {
    expect(mapSectorToPillar('مكتب غامض')).toBe('GOV');
    expect(mapSectorToPillar('')).toBe('GOV');
  });
  it('normalizes whitespace', () => {
    expect(mapSectorToPillar('  المياه   والصرف  ')).toBe('WASH');
  });
});
