import { describe, it, expect } from 'vitest';
import { inScope, emptyScope, PERMISSIONS, PUBLIC_PERMS, PERMISSION_GROUPS } from '../../src/lib/rbac';

describe('client inScope parity with server', () => {
  const project = { district: 'زنجبار', sector: 'التربية والتعليم', pillar: 'HUMAN' };
  it('empty scope is global', () => {
    expect(inScope(emptyScope(), project)).toBe(true);
  });
  it('district match passes', () => {
    expect(inScope({ districts: ['زنجبار'], sectors: [] }, project)).toBe(true);
  });
  it('district mismatch fails', () => {
    expect(inScope({ districts: ['خنفر'], sectors: [] }, project)).toBe(false);
  });
  it('pillar in scope matches via pillar', () => {
    expect(inScope({ districts: [], sectors: ['HUMAN'] }, project)).toBe(true);
  });
  it('sector in scope matches via sector', () => {
    expect(inScope({ districts: [], sectors: ['التربية والتعليم'] }, project)).toBe(true);
  });
  it("treats 'كل المديريات' as a global scope (matches any project)", () => {
    expect(inScope({ districts: ['كل المديريات'], sectors: [] }, project)).toBe(true);
  });
  it('requires both district AND sector match when both scoped', () => {
    expect(inScope({ districts: ['زنجبار'], sectors: ['HUMAN'] }, project)).toBe(true);
    expect(inScope({ districts: ['زنجبار'], sectors: ['WASH'] }, project)).toBe(false);
  });
});

describe('PUBLIC_PERMS', () => {
  it('contains the expected read-only keys', () => {
    expect(PUBLIC_PERMS).toContain('projects:view');
    expect(PUBLIC_PERMS).toContain('publications:view');
    expect(PUBLIC_PERMS).toContain('news:view');
  });
  it('does not contain mutating keys', () => {
    expect(PUBLIC_PERMS).not.toContain('projects:create');
    expect(PUBLIC_PERMS).not.toContain('users:manage');
  });
});

describe('PERMISSIONS / PERMISSION_GROUPS', () => {
  it('contains the expected number of permissions', () => {
    expect(PERMISSIONS.length).toBe(22);
  });
  it('groups permissions by group key', () => {
    expect(PERMISSION_GROUPS.length).toBeGreaterThan(0);
    for (const g of PERMISSION_GROUPS) {
      for (const p of g.items) {
        expect(p.group).toBe(g.group);
      }
    }
  });
});
