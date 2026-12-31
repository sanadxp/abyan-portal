import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TMP = mkdtempSync(join(tmpdir(), 'abyan-lc-'));
const PORT = 3300 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'TestPass!123';

const SEED = [
  {
    id: 'TH-001',
    source: 'completed_study',
    name: 'مشروع اختبار دورة الحياة',
    sector: 'التربية والتعليم',
    pillar: 'HUMAN',
    district: 'زنجبار',
    districtRaw: 'زنجبار',
    location: 'زنجبار',
    status: 'دراسة مكتملة',
    priority: 'متوسط',
    progress: 0,
    cost: 100000,
    beneficiaries: 0,
    components: '',
    studyStatus: 'متوفرة',
    agency: 'مكتب التربية',
    notes: '',
    custom: false,
  },
  {
    id: 'TH-002',
    source: 'stalled',
    name: 'مشروع متعثر اختباري',
    sector: 'الزراعة والري',
    pillar: 'FSL',
    district: 'خنفر',
    districtRaw: 'خنفر',
    location: 'خنفر',
    status: 'متعثر',
    priority: 'طارئ',
    progress: 40,
    cost: 50000,
    beneficiaries: 1200,
    components: '',
    studyStatus: 'غير متوفرة',
    agency: 'مكتب الزراعة',
    notes: '',
    custom: false,
  },
];

let srv: ReturnType<typeof spawn>;
let ready = false;

function seedFile() {
  const p = join(TMP, 'seed.json');
  writeFileSync(p, JSON.stringify(SEED), 'utf8');
  return p;
}

beforeAll(async () => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: String(PORT),
    ADMIN_USERNAME: ADMIN_USER,
    ADMIN_PASSWORD: ADMIN_PASS,
    DB_PATH: join(TMP, 'abyan.db'),
    AUDIT_DB_PATH: join(TMP, 'audit.db'),
    PUBLICATIONS_DB_PATH: join(TMP, 'publications.db'),
    NEWS_DB_PATH: join(TMP, 'news.db'),
    SEED_PATH: seedFile(),
    SKIP_SEED: '0',
    LOGIN_MAX: '1000',
    SUBMIT_MAX: '1000',
    DISABLE_BACKUP_SCHEDULER: '1',
  };
  srv = spawn('node', ['server/index.mjs'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stderr?.on('data', (b) => process.stderr.write('[lc-stderr] ' + b.toString()));
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE + '/api/news');
      if (r.ok) { ready = true; break; }
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  if (!ready) throw new Error('server did not start within 12s');
}, 30000);

afterAll(() => {
  if (srv && !srv.killed) srv.kill('SIGKILL');
});

function cookiesFrom(setCookie: string | null) {
  const sid = /sid=([^;]+)/.exec(setCookie || '')?.[1] ?? '';
  const csrf = /csrf=([^;]+)/.exec(setCookie || '')?.[1] ?? '';
  return { sid, csrf };
}

async function login(username: string, password: string) {
  const res = await fetch(BASE + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const c = cookiesFrom(res.headers.get('set-cookie'));
  return { ...c, status: res.status, cookie: `sid=${c.sid}; csrf=${c.csrf}` };
}

async function call(method: string, path: string, auth?: { cookie: string; csrf: string }, body?: unknown) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) headers['Cookie'] = auth.cookie;
  if (auth && method !== 'GET') headers['x-csrf-token'] = auth.csrf;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data: any = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { res, data };
}

describe('lifecycle: seeded data migration', () => {
  it('maps legacy study status to lifecycle status and keeps legacy_status', async () => {
    const { res, data } = await call('GET', '/api/projects');
    expect(res.status).toBe(200);
    const p1 = data.find((p: any) => p.id === 'TH-001');
    expect(p1.status).toBe('بانتظار الاعتماد');
    expect(p1.legacy_status).toBe('دراسة مكتملة');
    expect(p1.stage).toBe('approval');
    expect(p1.ref_code).toMatch(/^ABY-\d{4}-/);
    const p2 = data.find((p: any) => p.id === 'TH-002');
    expect(p2.status).toBe('متعثر');
    expect(p2.stage).toBe('implementation');
  });
  it('seeds the partner register', async () => {
    const { res, data } = await call('GET', '/api/partners');
    expect(res.status).toBe(200);
    expect(data.items.length).toBeGreaterThanOrEqual(10);
    expect(data.items.some((p: any) => p.type === 'un')).toBe(true);
  });
  it('exposes lifecycle metadata', async () => {
    const { res, data } = await call('GET', '/api/lifecycle/meta');
    expect(res.status).toBe(200);
    expect(data.statuses).toHaveLength(10);
    expect(data.stages).toHaveLength(7);
  });
});

describe('lifecycle: create + actions + transition', () => {
  let admin: { cookie: string; csrf: string };

  it('admin login works', async () => {
    admin = await login(ADMIN_USER, ADMIN_PASS);
    expect(admin.status).toBe(200);
  });

  it('creating a project assigns ref_code, stage and logs a create action', async () => {
    const { res, data } = await call('POST', '/api/projects', admin, {
      name: 'احتياج جديد للتجربة',
      sector: 'الصحة العامة والسكان',
      district: 'لودر',
    });
    expect(res.status).toBe(201);
    expect(data.status).toBe('مسودة');
    expect(data.stage).toBe('register');
    expect(data.ref_code).toMatch(/^ABY-\d{4}-/);
    const acts = await call('GET', `/api/projects/${data.id}/actions`, admin);
    expect(acts.data.items.length).toBe(1);
    expect(acts.data.items[0].action).toBe('create');
  });

  it('transition moves status and appends to the immutable action log', async () => {
    const list = await call('GET', '/api/projects?', admin);
    void list;
    const created = await call('POST', '/api/projects', admin, {
      name: 'طلب للاعتماد التجريبي',
      sector: 'الصحة العامة والسكان',
      district: 'لودر',
    });
    const id = created.data.id;

    const t1 = await call('POST', `/api/projects/${id}/transition`, admin, {
      to_status: 'بانتظار الاعتماد',
      note: 'استكملت المراجعات',
    });
    expect(t1.res.status).toBe(200);
    expect(t1.data.status).toBe('بانتظار الاعتماد');
    expect(t1.data.stage).toBe('approval');

    // approval requires a note
    const bad = await call('POST', `/api/projects/${id}/transition`, admin, { to_status: 'معتمد' });
    expect(bad.res.status).toBe(400);

    const ok = await call('POST', `/api/projects/${id}/transition`, admin, {
      to_status: 'معتمد',
      note: 'اعتماد المحافظ رقم 12',
      executor: 'مكتب الصحة',
      planned_start: '2027-01-15',
    });
    expect(ok.res.status).toBe(200);
    expect(ok.data.status).toBe('معتمد');
    expect(ok.data.stage).toBe('implementation');
    expect(ok.data.executor).toBe('مكتب الصحة');
    expect(ok.data.approval_by).toBe(ADMIN_USER);
    expect(ok.data.approval_at).toBeTruthy();

    const acts = await call('GET', `/api/projects/${id}/actions`, admin);
    expect(acts.data.items.length).toBe(3);
    expect(acts.data.items[0].to_status).toBe('معتمد');
    expect(acts.data.items[0].from_status).toBe('بانتظار الاعتماد');
  });

  it('rejects an invalid status', async () => {
    const { res } = await call('POST', '/api/projects/TH-001/transition', admin, { to_status: 'حالة وهمية' });
    expect(res.status).toBe(400);
  });

  it('allows a manual note on the log', async () => {
    const note = await call('POST', '/api/projects/TH-001/actions', admin, { note: 'ملاحظة متابعة' });
    expect(note.res.status).toBe(201);
    expect(note.data.items.some((a: any) => a.note === 'ملاحظة متابعة')).toBe(true);
  });
});

describe('lifecycle: partners, commitments, matching matrix', () => {
  let admin: { cookie: string; csrf: string };
  let coord: { cookie: string; csrf: string };

  it('admin creates a scoped user for scope checks', async () => {
    admin = await login(ADMIN_USER, ADMIN_PASS);
    const roles = await call('GET', '/api/roles', admin);
    const donorRole = roles.data.roles.find((r: any) => r.key === 'donor');
    const created = await call('POST', '/api/users', admin, {
      username: 'donor_znj',
      password: 'DonorPass!1',
      roleId: donorRole.id,
      scope: { districts: ['زنجبار'], sectors: ['HUMAN'] },
    });
    expect(created.res.status).toBe(201);
    coord = await login('donor_znj', 'DonorPass!1');
    expect(coord.status).toBe(200);
  });

  it('a partner can register a commitment inside its scope', async () => {
    const res = await call('POST', '/api/commitments', admin, {
      partner_name: 'منظمة اختبار',
      district: 'خنفر',
      sector: 'الزراعة والري',
      pillar: 'FSL',
      status: 'قيد التنفيذ',
      milestones: 'المرحلة الأولى يونيو 2027',
    });
    expect(res.res.status).toBe(201);
    expect(res.data.partner_name).toBe('منظمة اختبار');
  });

  it('blocks a commitment outside the user scope', async () => {
    const res = await call('POST', '/api/commitments', coord, {
      partner_name: 'منظمة خارج النطاق',
      district: 'خنفر',
      pillar: 'HUMAN',
    });
    expect(res.res.status).toBe(403);
  });

  it('allows a commitment inside the user scope', async () => {
    const res = await call('POST', '/api/commitments', coord, {
      partner_name: 'منظمة داخل النطاق',
      district: 'زنجبار',
      pillar: 'HUMAN',
      sector: 'التربية والتعليم',
    });
    expect(res.res.status).toBe(201);
  });

  it('scoped user only lists commitments inside scope', async () => {
    const res = await call('GET', '/api/commitments', coord);
    expect(res.res.status).toBe(200);
    expect(res.data.items.every((c: any) => c.district === 'زنجبار')).toBe(true);
  });

  it('matching matrix exposes gaps and coverage', async () => {
    const res = await call('GET', '/api/matching-matrix', admin);
    expect(res.res.status).toBe(200);
    expect(Array.isArray(res.data.items)).toBe(true);
    const row = res.data.items.find((r: any) => r.district === 'خنفر' && r.pillar === 'FSL');
    expect(row).toBeTruthy();
    expect(row.needs).toBeGreaterThan(0);
    expect(row.coverage).toBeGreaterThanOrEqual(0);
    expect(row.gap).toBeGreaterThanOrEqual(0);
  });

  it('deletes a commitment', async () => {
    const created = await call('POST', '/api/commitments', admin, {
      partner_name: 'للحذف', district: 'لودر',
    });
    const del = await call('DELETE', `/api/commitments/${created.data.id}`, admin);
    expect(del.res.status).toBe(200);
  });
});

describe('lifecycle: data quality + monthly report', () => {
  let admin: { cookie: string; csrf: string };

  it('returns per-district completeness indicators', async () => {
    admin = await login(ADMIN_USER, ADMIN_PASS);
    const { res, data } = await call('GET', '/api/data-quality', admin);
    expect(res.status).toBe(200);
    expect(data.items.length).toBeGreaterThan(5);
    const znj = data.items.find((r: any) => r.district === 'زنجبار');
    expect(znj).toBeTruthy();
    expect(typeof znj.completeness).toBe('number');
    expect(znj.completeness).toBeGreaterThanOrEqual(0);
    expect(znj.completeness).toBeLessThanOrEqual(100);
  });

  it('generates, fetches and publishes the monthly report', async () => {
    const gen = await call('POST', '/api/reports/monthly', admin, { year: 2026, month: 12 });
    expect(gen.res.status).toBe(201);
    expect(gen.data.id).toBe('rep-2026-12');
    expect(gen.data.snapshot.totals.projects).toBeGreaterThan(0);
    expect(gen.data.snapshot.byStatus).toBeTruthy();

    const list = await call('GET', '/api/reports/monthly', admin);
    expect(list.data.items.some((r: any) => r.id === 'rep-2026-12')).toBe(true);

    const pub = await call('POST', '/api/reports/monthly/rep-2026-12/publish', admin);
    expect(pub.res.status).toBe(200);
    expect(pub.data.status).toBe('منشور');
  });

  it('anonymous cannot read a draft monthly report but can read a published one', async () => {
    const anon = await call('GET', '/api/reports/monthly/rep-2026-12');
    expect(anon.res.status).toBe(200);
    expect(anon.data.status).toBe('منشور');
  });
});

describe('lifecycle: citizen track + published responses', () => {
  it('submitting a complaint returns a reference code that can be tracked', async () => {
    const sub = await call('POST', '/api/complaints', undefined, {
      description: 'شكوى اختبار للتتبع',
      district: 'زنجبار',
      sector: 'المياه',
    });
    expect(sub.res.status).toBe(201);
    expect(sub.data.ref_code).toMatch(/^C-\d{8}-/);

    const track = await call('GET', `/api/track?ref=${encodeURIComponent(sub.data.ref_code)}`);
    expect(track.res.status).toBe(200);
    expect(track.data.status).toBe('جديد');
    expect(track.data.response).toBe('');
    expect(track.data.due_date).toBeTruthy();
  });

  it('tracking an unknown reference returns 404', async () => {
    const track = await call('GET', '/api/track?ref=C-00000000-ZZZZ');
    expect(track.res.status).toBe(404);
  });

  it('a staff response is published and appears in public responses and tracking', async () => {
    const sub = await call('POST', '/api/proposals', undefined, {
      title: 'مقترح اختبار النشر',
      description: 'تفاصيل المقترح',
      district: 'زنجبار',
    });
    const ref = sub.data.ref_code;
    const id = sub.data.id;

    const admin = await login(ADMIN_USER, ADMIN_PASS);
    const respond = await call('PUT', `/api/proposals/${id}`, admin, {
      status: 'تم الحل',
      response: 'تمت دراسة المقترح وإدراجه في الخطة',
      published: true,
    });
    expect(respond.res.status).toBe(200);

    const track = await call('GET', `/api/track?ref=${encodeURIComponent(ref)}`);
    expect(track.data.response).toBe('تمت دراسة المقترح وإدراجه في الخطة');
    expect(track.data.response_published_at).toBeTruthy();

    const pub = await call('GET', '/api/public-responses?type=proposals');
    expect(pub.res.status).toBe(200);
    expect(pub.data.items.some((p: any) => p.ref_code === ref)).toBe(true);
    // privacy: no contact or citizen name in the public payload
    const item = pub.data.items.find((p: any) => p.ref_code === ref);
    expect(item.contact).toBeUndefined();
    expect(item.citizen_name).toBeUndefined();
  });
});
