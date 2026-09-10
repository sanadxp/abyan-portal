import { describe, it, expect, beforeEach } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import {
  initRBAC,
  assertCanGrant,
  inScope,
  scopeWhere,
  effectivePermissions,
  normalizeScope,
  createRole,
  deleteRole,
  getRole,
  listRoles,
  PILLAR_IDS,
  PERMISSION_KEYS,
  PUBLIC_PERMS,
  ROLE_TEMPLATES,
} from '../../server/rbac.mjs';

function makeDb() {
  const db = new DatabaseSync(':memory:');
  initRBAC(db);
  return db;
}

describe('PILLAR_IDS / PERMISSION_KEYS', () => {
  it('exposes the 6 strategic pillars', () => {
    expect(PILLAR_IDS).toEqual(['FSL', 'INFRA', 'WASH', 'HUMAN', 'SOCIAL', 'GOV']);
  });
  it('PERMISSION_KEYS is derived from PERMISSIONS', () => {
    expect(PERMISSION_KEYS.length).toBeGreaterThan(20);
    expect(PERMISSION_KEYS).toContain('projects:view');
    expect(PERMISSION_KEYS).toContain('roles:manage');
  });
  it('PUBLIC_PERMS contains anonymous-readable keys', () => {
    expect(PUBLIC_PERMS).toContain('projects:view');
    expect(PUBLIC_PERMS).toContain('publications:view');
  });
});

describe('initRBAC — seeding & migrations', () => {
  it('seeds all role templates idempotently', () => {
    const db = makeDb();
    const roles = listRoles(db);
    const keys = roles.map((r) => r.key).sort();
    const expected = ROLE_TEMPLATES.map((r) => r.key).sort();
    expect(keys).toEqual(expected);
  });
  it('sets is_system on templates', () => {
    const db = makeDb();
    const superAdmin = getRole(db, 'super_admin');
    const admin = getRole(db, 'admin');
    expect(superAdmin.is_system).toBe(true);
    expect(admin.is_system).toBe(true);
  });
  it('reruns without throwing (idempotent ON CONFLICT)', () => {
    const db = makeDb();
    expect(() => initRBAC(db)).not.toThrow();
  });
});

describe('assertCanGrant — privilege escalation prevention', () => {
  it('blocks granting * for a non-super actor', () => {
    expect(assertCanGrant(['projects:view'], 'admin', ['*'])).toBe(false);
  });
  it('allows granting * only for an actor that already has *', () => {
    expect(assertCanGrant(['*'], 'admin', ['*'])).toBe(true);
  });
  it('blocks granting the super_admin role unless actor is super', () => {
    expect(assertCanGrant(['users:manage'], 'super_admin', ['users:manage'])).toBe(false);
    expect(assertCanGrant(['*'], 'super_admin', ['users:manage'])).toBe(true);
  });
  it('blocks granting a permission the actor does not hold', () => {
    expect(assertCanGrant(['projects:view'], 'admin', ['projects:delete'])).toBe(false);
  });
  it('allows granting only held permissions', () => {
    expect(assertCanGrant(['projects:view', 'projects:create'], 'admin', ['projects:create'])).toBe(true);
  });
  it('rejects non-array targetPerms', () => {
    expect(assertCanGrant(['*'], 'admin', null as unknown as never)).toBe(false);
  });
});

describe('inScope — district + sector/pillar scoping', () => {
  const project = { district: 'زنجبار', sector: 'التربية والتعليم', pillar: 'HUMAN' };
  it('empty scope is global', () => {
    expect(inScope({ districts: [], sectors: [] }, project)).toBe(true);
  });
  it('undefined scope is global', () => {
    expect(inScope(undefined, project)).toBe(true);
  });
  it('district match passes', () => {
    expect(inScope({ districts: ['زنجبار'], sectors: [] }, project)).toBe(true);
  });
  it('district mismatch is rejected', () => {
    expect(inScope({ districts: ['خنفر'], sectors: [] }, project)).toBe(false);
  });
  it('sector in scope matches via sector dimension', () => {
    expect(inScope({ districts: [], sectors: ['التربية والتعليم'] }, project)).toBe(true);
  });
  it('pillar in scope matches via pillar dimension', () => {
    expect(inScope({ districts: [], sectors: ['HUMAN'] }, project)).toBe(true);
  });
  it("treats 'كل المديريات' as a global scope (matches any project)", () => {
    expect(inScope({ districts: ['كل المديريات'], sectors: [] }, project)).toBe(true);
  });
  it('requires BOTH district and sector match when both scoped', () => {
    const ok = inScope({ districts: ['زنجبار'], sectors: ['HUMAN'] }, project);
    expect(ok).toBe(true);
    const bad = inScope({ districts: ['زنجبار'], sectors: ['WASH'] }, project);
    expect(bad).toBe(false);
  });
});

describe('scopeWhere — SQL fragment builder', () => {
  it('returns empty clause for global scope', () => {
    const r = scopeWhere({ districts: [], sectors: [] });
    expect(r.clause).toBe('');
    expect(r.params).toEqual([]);
  });
  it('builds district IN clause', () => {
    const r = scopeWhere({ districts: ['زنجبار', 'خنفر'], sectors: [] }, 'p');
    expect(r.clause).toContain('p.district IN');
    expect(r.params).toEqual(['زنجبار', 'خنفر']);
  });
  it('builds sector/pillar OR clause', () => {
    const r = scopeWhere({ districts: [], sectors: ['HUMAN', 'التربية والتعليم'] }, 'p');
    expect(r.clause).toContain('OR');
    expect(r.clause).toContain('p.pillar = ?');
    expect(r.clause).toContain('p.sector = ?');
    expect(r.params).toEqual(['HUMAN', 'التربية والتعليم']);
  });
  it('combines district + sector with AND', () => {
    const r = scopeWhere({ districts: ['زنجبار'], sectors: ['WASH'] });
    expect(r.clause.startsWith(' AND ')).toBe(true);
    expect(r.clause).toContain(' AND ');
  });
});

describe('effectivePermissions — role + direct perms union', () => {
  let db: DatabaseSync;
  beforeEach(() => { db = makeDb(); });
  it('expands * for super_admin', () => {
    const r = effectivePermissions(db, { role_id: 'super_admin', perms: null });
    expect(r.permissions).toEqual(['*']);
    expect(r.scope.districts).toEqual([]);
    expect(r.scope.sectors).toEqual([]);
  });
  it('merges direct perms with role perms', () => {
    const r = effectivePermissions(db, { role_id: 'viewer', perms: JSON.stringify(['projects:create']) });
    expect(r.permissions).toContain('projects:create');
    expect(r.permissions).toContain('projects:view');
  });
  it('returns empty for null user', () => {
    const r = effectivePermissions(db, null);
    expect(r.permissions).toEqual([]);
    expect(r.scope.districts).toEqual([]);
    expect(r.scope.sectors).toEqual([]);
  });
  it('falls back to [] on corrupt perms JSON', () => {
    const r = effectivePermissions(db, { role_id: 'viewer', perms: 'not-json' });
    expect(Array.isArray(r.permissions)).toBe(true);
  });
  it('expands all-districts sentinel in scope', () => {
    const r = effectivePermissions(db, {
      role_id: 'viewer',
      perms: null,
      scope: JSON.stringify({ districts: ['كل المديريات'], sectors: [] }),
    });
    expect(r.scope.isGlobal).toBe(true);
    expect(r.scope.sectors).toEqual([]);
  });
});

describe('normalizeScope', () => {
  it('handles null/undefined input', () => {
    expect(normalizeScope(null)).toEqual({ districts: [], sectors: [] });
    expect(normalizeScope(undefined)).toEqual({ districts: [], sectors: [] });
  });
  it('parses JSON string', () => {
    expect(normalizeScope('{"districts":["X"],"sectors":["Y"]}')).toEqual({ districts: ['X'], sectors: ['Y'] });
  });
  it('coerces non-array to []', () => {
    expect(normalizeScope({ districts: 'X', sectors: 'Y' })).toEqual({ districts: [], sectors: [] });
  });
});

describe('createRole / deleteRole', () => {
  let db: DatabaseSync;
  beforeEach(() => { db = makeDb(); });
  it('rejects empty name', () => {
    const r = createRole(db, { name: '   ' });
    expect(r.error).toBeTruthy();
  });
  it('filters unknown perms to allowlist', () => {
    const r = createRole(db, { name: 'test', permissions: ['projects:view', 'nope:bad'] });
    expect(r.role.permissions).toEqual(['projects:view']);
  });
  it('blocks deleting a system role', () => {
    const r = deleteRole(db, 'super_admin');
    expect(r.error).toBeTruthy();
  });
  it('blocks deleting a role in use', () => {
    db.prepare("INSERT INTO users (id,username,role,role_id,active) VALUES (?,?,?,?,1)")
      .run('u-1', 'x', 'admin', 'admin');
    const r = deleteRole(db, 'admin');
    expect(r.error).toBeTruthy();
  });
});
