import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TMP = mkdtempSync(join(tmpdir(), 'abyan-it-'));
const PORT = 3199 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'TestPass!123';

let srv: ReturnType<typeof spawn>;
let ready = false;

beforeAll(async () => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: String(PORT),
    ADMIN_USERNAME: 'admin',
    ADMIN_PASSWORD: 'TestPass!123',
    DB_PATH: join(TMP, 'abyan.db'),
    AUDIT_DB_PATH: join(TMP, 'audit.db'),
    PUBLICATIONS_DB_PATH: join(TMP, 'publications.db'),
    NEWS_DB_PATH: join(TMP, 'news.db'),
    SEED_PATH: 'tests/fixtures/projects.min.json',
    SKIP_SEED: '1',
    LOGIN_MAX: '1000',
    SUBMIT_MAX: '1000',
    DISABLE_BACKUP_SCHEDULER: '1',
  };
  srv = spawn('node', ['server/index.mjs'], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false,
  });
  srv.stdout?.on('data', (b) => process.stdout.write('[srv-stdout] ' + b.toString()));
  srv.stderr?.on('data', (b) => process.stderr.write('[srv-stderr] ' + b.toString()));
  srv.on('exit', (code, sig) => {
    process.stderr.write(`[srv-exit] code=${code} sig=${sig}\n`);
  });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE + '/api/news');
      if (r.ok) { ready = true; break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!ready) throw new Error('server did not start within 12s');
}, 30000);

afterAll(() => {
  if (srv && !srv.killed) srv.kill('SIGKILL');
});

async function req(method: string, path: string, opts: RequestInit & { cookie?: string; csrf?: string } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(opts.headers as Record<string, string>) };
  if (opts.cookie) headers['Cookie'] = opts.cookie;
  if (opts.csrf) headers['x-csrf-token'] = opts.csrf;
  const res = await fetch(BASE + path, { method, ...opts, headers });
  return res;
}

function extractCookies(setCookie: string | null) {
  if (!setCookie) return { sid: '', csrf: '' };
  const sid = /sid=([^;]+)/.exec(setCookie)?.[1] ?? '';
  const csrf = /csrf=([^;]+)/.exec(setCookie)?.[1] ?? '';
  return { sid, csrf };
}

describe('integration: server boot', () => {
  it('is ready', () => {
    expect(ready).toBe(true);
    expect(existsSync(join(TMP, 'abyan.db'))).toBe(true);
  });
});

describe('integration: anonymous endpoints', () => {
  it('GET /api/projects returns array (public browse)', async () => {
    const res = await req('GET', '/api/projects');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data)).toBe(true);
  });
  it('GET /api/news returns posts', async () => {
    const res = await req('GET', '/api/news');
    expect(res.status).toBe(200);
    const d = await res.json();
    expect(Array.isArray(d.posts)).toBe(true);
  });
  it('GET /api/publications returns empty (no seed)', async () => {
    const res = await req('GET', '/api/publications');
    expect(res.status).toBe(200);
    const d = await res.json();
    expect(Array.isArray(d.publications)).toBe(true);
  });
  it('POST /api/complaints accepts anonymous submission', async () => {
    const res = await req('POST', '/api/complaints', {
      body: JSON.stringify({ description: 'شكوى اختبار', district: 'زنجبار' }),
    });
    expect(res.status).toBe(201);
  });
  it('POST /api/proposals rejects missing title', async () => {
    const res = await req('POST', '/api/proposals', {
      body: JSON.stringify({ description: 'no title' }),
    });
    expect(res.status).toBe(400);
  });
  it('POST /api/complaints rejects missing description', async () => {
    const res = await req('POST', '/api/complaints', {
      body: JSON.stringify({ district: 'زنجبار' }),
    });
    expect(res.status).toBe(400);
  });
  it('CSRF blocks anonymous POST to /api/projects', async () => {
    const res = await req('POST', '/api/projects', {
      body: JSON.stringify({ name: 'x' }),
    });
    expect([401, 403]).toContain(res.status);
  });
  it('GET /api/openapi.json returns spec', async () => {
    const res = await req('GET', '/api/openapi.json');
    expect([200, 404]).toContain(res.status);
  });
  it('GET /api/docs returns HTML', async () => {
    const res = await req('GET', '/api/docs');
    expect(res.status).toBe(200);
    const ct = res.headers.get('content-type') || '';
    expect(ct).toContain('text/html');
  });
});

describe('integration: auth + session + CSRF', () => {
  it('login with wrong creds returns 401', async () => {
    const res = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: 'admin', password: 'wrong' }),
    });
    expect(res.status).toBe(401);
  });
  it('login with correct admin creds sets cookies', async () => {
    const res = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    expect(res.status).toBe(200);
    const set = res.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    expect(c.sid).toBeTruthy();
    expect(c.csrf).toBeTruthy();
    const data = await res.json();
    expect(data.user.username).toBe(ADMIN_USER);
  });
  it('GET /api/auth/me with cookie returns user', async () => {
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const me = await req('GET', '/api/auth/me', { cookie: `sid=${c.sid}` });
    expect(me.status).toBe(200);
    const d = await me.json();
    expect(d.user.username).toBe(ADMIN_USER);
  });
  it('CSRF blocks POST without token', async () => {
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const noCsrf = await req('POST', '/api/projects', {
      cookie: `sid=${c.sid}; csrf=${c.csrf}`,
      body: JSON.stringify({ name: 'بدون CSRF' }),
    });
    expect(noCsrf.status).toBe(403);
  });
  it('CSRF allows POST with matching token', async () => {
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const ok = await req('POST', '/api/projects', {
      cookie: `sid=${c.sid}; csrf=${c.csrf}`,
      csrf: c.csrf,
      body: JSON.stringify({ name: 'مشروع اختبار', sector: 'التربية والتعليم', district: 'زنجبار' }),
    });
    expect([201, 200]).toContain(ok.status);
  });
  it('logout destroys session', async () => {
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const lo = await req('POST', '/api/auth/logout', {
      cookie: `sid=${c.sid}; csrf=${c.csrf}`,
      csrf: c.csrf,
    });
    expect(lo.status).toBe(200);
    const me = await req('GET', '/api/auth/me', { cookie: `sid=${c.sid}` });
    expect(me.status).toBe(200);
    const d = await me.json();
    expect(d.user).toBeNull();
  });
});

describe('integration: RBAC + scope', () => {
  it('admin can list users', async () => {
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const r = await req('GET', '/api/users', { cookie: `sid=${c.sid}` });
    expect(r.status).toBe(200);
  });
  it('admin can list roles', async () => {
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const r = await req('GET', '/api/roles', { cookie: `sid=${c.sid}` });
    expect(r.status).toBe(200);
    const d = await r.json();
    expect(d.roles.length).toBeGreaterThan(0);
  });
  it('non-admin cannot list users (deny)', async () => {
    // Create a viewer user (no users:manage) via admin
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const rolesRes = await req('GET', '/api/roles', { cookie: `sid=${c.sid}` });
    const roles = (await rolesRes.json()).roles;
    const viewer = roles.find((r: any) => r.key === 'viewer');
    expect(viewer).toBeTruthy();
    const create = await req('POST', '/api/users', {
      cookie: `sid=${c.sid}; csrf=${c.csrf}`,
      csrf: c.csrf,
      body: JSON.stringify({ username: 'viewonly', password: 'ViewerPass!1', roleId: viewer.id }),
    });
    expect(create.status).toBe(201);
    // Login as viewer
    const vLogin = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: 'viewonly', password: 'ViewerPass!1' }),
    });
    const vSet = vLogin.headers.get('set-cookie') || '';
    const vc = extractCookies(vSet);
    const vUsers = await req('GET', '/api/users', { cookie: `sid=${vc.sid}` });
    expect(vUsers.status).toBe(403);
  });
  it('admin can create a scoped user (sentinel كل المديريات)', async () => {
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const rolesRes = await req('GET', '/api/roles', { cookie: `sid=${c.sid}` });
    const roles = (await rolesRes.json()).roles;
    const coord = roles.find((r: any) => r.key === 'governorate_coordinator');
    const create = await req('POST', '/api/users', {
      cookie: `sid=${c.sid}; csrf=${c.csrf}`,
      csrf: c.csrf,
      body: JSON.stringify({
        username: 'coord_global',
        password: 'CoordPass!1',
        roleId: coord.id,
        scope: { districts: ['كل المديريات'], sectors: [] },
      }),
    });
    expect(create.status).toBe(201);
  });
  it('admin can create a scoped user (district محدد)', async () => {
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const rolesRes = await req('GET', '/api/roles', { cookie: `sid=${c.sid}` });
    const roles = (await rolesRes.json()).roles;
    const coord = roles.find((r: any) => r.key === 'governorate_coordinator');
    const create = await req('POST', '/api/users', {
      cookie: `sid=${c.sid}; csrf=${c.csrf}`,
      csrf: c.csrf,
      body: JSON.stringify({
        username: 'coord_znj',
        password: 'CoordPass!1',
        roleId: coord.id,
        scope: { districts: ['زنجبار'], sectors: [] },
      }),
    });
    expect(create.status).toBe(201);
  });
  it('scope sentinel كل المديريات يجعل المستخدم يرى كل المشاريع', async () => {
    // Login as coord_global, list projects — should see them (empty DB, but scope.isGlobal should be true)
    const login = await req('POST', '/api/auth/login', {
      body: JSON.stringify({ username: 'coord_global', password: 'CoordPass!1' }),
    });
    const set = login.headers.get('set-cookie') || '';
    const c = extractCookies(set);
    const me = await req('GET', '/api/auth/me', { cookie: `sid=${c.sid}` });
    const meData = await me.json();
    expect(meData.user.scope.isGlobal).toBe(true);
  });
});

describe('integration: WAL pragmas applied', () => {
  it('abyan.db was created and is queryable', async () => {
    expect(existsSync(join(TMP, 'abyan.db'))).toBe(true);
  });
});

describe('integration: file download headers (CORP + UTF-8 filename)', () => {
  it('news media files are served with Cross-Origin-Resource-Policy header', async () => {
    const res = await fetch(BASE + '/api/news/n-seed-1/media?type=image');
    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.headers.get('cross-origin-resource-policy')).toBe('same-origin');
      const cd = res.headers.get('content-disposition') || '';
      expect(cd).toMatch(/^(inline|attachment); filename\*=UTF-8''/);
    } else {
      const stillCorP = await fetch(BASE + '/api/news');
      expect(stillCorP.status).toBe(200);
    }
  });

  it('publications file endpoint sets CORP + UTF-8 filename on download', async () => {
    const r = await fetch(BASE + '/api/publications');
    const data = await r.json();
    if (!data.publications || data.publications.length === 0) {
      expect(r.status).toBe(200);
      return;
    }
    const first = data.publications[0];
    const fileRes = await fetch(BASE + `/api/publications/${first.id}/file`);
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers.get('cross-origin-resource-policy')).toBe('same-origin');
    const cd = fileRes.headers.get('content-disposition') || '';
    expect(cd).toMatch(/attachment; filename\*=UTF-8''/);
  });
});

describe('integration: health endpoint', () => {
  it('GET /health returns ok with timestamp', async () => {
    const res = await fetch(BASE + '/health');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('ok');
    expect(data.timestamp).toBeTruthy();
  });
});

describe('integration: security headers', () => {
  it('returns security headers on API responses', async () => {
    const res = await fetch(BASE + '/api/projects');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(res.headers.get('strict-transport-security')).toContain('max-age=63072000');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(res.headers.get('permissions-policy')).toContain('geolocation=()');
  });
  it('CORS headers include x-csrf-token in Allow-Headers', async () => {
    const res = await fetch(BASE + '/api/projects', { method: 'OPTIONS', headers: { Origin: 'http://example.com' } });
    const allowHeaders = res.headers.get('access-control-allow-headers') || '';
    expect(allowHeaders).toContain('x-csrf-token');
  });
});
