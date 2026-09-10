import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  parseCookies,
  verifyCsrf,
  generateCsrf,
  isSecureContext,
} from '../../server/auth.mjs';

describe('hashPassword + verifyPassword', () => {
  it('produces a unique salt per call', () => {
    const a = hashPassword('hello123');
    const b = hashPassword('hello123');
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });
  it('verifies the correct password', () => {
    const { hash, salt } = hashPassword('correcthorse');
    expect(verifyPassword('correcthorse', hash, salt)).toBe(true);
  });
  it('rejects the wrong password', () => {
    const { hash, salt } = hashPassword('correcthorse');
    expect(verifyPassword('wronghorse', hash, salt)).toBe(false);
  });
  it('coerces numeric input to string safely (no crash)', () => {
    const { hash, salt } = hashPassword('12345678');
    expect(() => verifyPassword(12345678 as unknown as string, hash, salt)).not.toThrow();
  });
  it('rejects when hash length mismatches', () => {
    const { salt } = hashPassword('12345678');
    expect(verifyPassword('12345678', 'deadbeef', salt)).toBe(false);
  });
});

describe('parseCookies', () => {
  function makeReq(cookieHeader: string | undefined) {
    return { headers: { cookie: cookieHeader } } as any;
  }
  it('returns {} for missing header', () => {
    expect(parseCookies(makeReq(undefined))).toEqual({});
  });
  it('parses a single cookie', () => {
    expect(parseCookies(makeReq('sid=abc123'))).toEqual({ sid: 'abc123' });
  });
  it('parses multiple cookies and trims whitespace', () => {
    expect(parseCookies(makeReq('sid=abc; csrf=xyz; foo=bar'))).toEqual({
      sid: 'abc', csrf: 'xyz', foo: 'bar',
    });
  });
  it('decodes URI components', () => {
    expect(parseCookies(makeReq('x=hello%20world'))).toEqual({ x: 'hello world' });
  });
  it('handles malformed pairs (no =)', () => {
    expect(parseCookies(makeReq('garbage; sid=ok'))).toEqual({ sid: 'ok' });
  });
});

describe('verifyCsrf + generateCsrf', () => {
  function makeReq(cookieHeader: string | undefined, headerToken: string | undefined) {
    return {
      headers: { cookie: cookieHeader, 'x-csrf-token': headerToken },
    } as any;
  }
  it('passes when cookie and header match', () => {
    const t = generateCsrf();
    expect(verifyCsrf(makeReq(`csrf=${t}`, t))).toBe(true);
  });
  it('fails when one is missing', () => {
    const t = generateCsrf();
    expect(verifyCsrf(makeReq(`csrf=${t}`, undefined))).toBe(false);
    expect(verifyCsrf(makeReq(undefined, t))).toBe(false);
  });
  it('fails on length mismatch', () => {
    expect(verifyCsrf(makeReq('csrf=short', 'much-longer-token'))).toBe(false);
  });
  it('fails on different content same length', () => {
    const a = 'a'.repeat(32);
    const b = 'b'.repeat(32);
    expect(verifyCsrf(makeReq(`csrf=${a}`, b))).toBe(false);
  });
});

describe('isSecureContext (default behavior)', () => {
  it('returns false for plain HTTP without forwarded proto', () => {
    const prev = process.env.NODE_ENV;
    delete process.env.NODE_ENV;
    delete process.env.REQUIRE_SECURE_COOKIE;
    const req = { socket: {}, headers: {} } as any;
    expect(isSecureContext(req)).toBe(false);
    if (prev) process.env.NODE_ENV = prev;
  });
  it('returns true when x-forwarded-proto is https', () => {
    const req = { socket: {}, headers: { 'x-forwarded-proto': 'https' } } as any;
    expect(isSecureContext(req)).toBe(true);
  });
  it('returns true when socket is encrypted', () => {
    const req = { socket: { encrypted: true }, headers: {} } as any;
    expect(isSecureContext(req)).toBe(true);
  });
});
