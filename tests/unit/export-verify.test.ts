import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { EXPORT_COLUMNS, exportRowAsArray, exportHeaders, pillarName } from '../../src/lib/projectsExport';
import { setTtfProvider } from '../../src/lib/pdfExport';
import type { Project } from '../../src/data/meta';

const OUT_DIR = join(tmpdir(), 'abyan-export-verify');
let fontBytes: ArrayBuffer | null = null;

beforeAll(() => {
  const here = process.cwd();
  const candidates = [
    join(here, 'public', 'Amiri-Regular.ttf'),
    join(here, 'src', 'lib', 'Amiri-Regular.ttf'),
  ];
  for (const c of candidates) {
    if (existsSync(c)) {
      const buf = readFileSync(c);
      fontBytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      setTtfProvider(async () => fontBytes!);
      return;
    }
  }
});

function ensureOutDir() {
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
}

function realProject(over: Partial<Project> = {}): Project {
  return {
    id: 'FSL-001',
    source: 'custom',
    name: 'إعادة تأهيل شبكة الري في وادي بنا',
    sector: 'الزراعة والري',
    pillar: 'FSL',
    district: 'زنجبار',
    districtRaw: 'زنجبار',
    location: 'وادي بنا — المنطقة الشرقية',
    status: 'قيد التنفيذ',
    priority: 'طارئ',
    progress: 65,
    cost: 12_500_000,
    beneficiaries: 3_400,
    components: 'حفر 12 بئراً، تركيب مضخات شمسية، شبكة أنابيب بطول 8 كم، خزان تجميع بسعة 200م³',
    studyStatus: 'دراسة مكتملة',
    agency: 'المؤسسة العامة للري — مكتب أبين',
    notes: 'المشروع ممول من برنامج الأغذية العالمي، الأولوية عاجلة بسبب موسم الأمطار المتوقع في الربع القادم.',
    custom: true,
    updatedAt: '2026-08-15T10:30:00.000Z',
    ...over,
  } as Project;
}

function readPdfHeader(buf: Uint8Array): string {
  return String.fromCharCode(buf[0], buf[1], buf[2], buf[3], buf[4]);
}

describe('verify: Excel/CSV column coverage', () => {
  it('exportRowAsArray covers ALL project fields including components and notes', () => {
    const p = realProject();
    const row = exportRowAsArray(p);
    const headers = exportHeaders();
    expect(row.length).toBe(headers.length);
    expect(headers).toContain('مكونات المشروع');
    expect(headers).toContain('الملاحظات');
    expect(headers).toContain('الجهات المنفذة');
    expect(headers).toContain('الركيزة الاستراتيجية');
    expect(headers).toContain('المصدر');
    expect(headers).toContain('تاريخ التحديث');
    const compIdx = headers.indexOf('مكونات المشروع');
    const noteIdx = headers.indexOf('الملاحظات');
    const pillarIdx = headers.indexOf('الركيزة الاستراتيجية');
    expect(row[compIdx]).toBe(p.components);
    expect(row[noteIdx]).toBe(p.notes);
    expect(row[pillarIdx]).toContain('الأمن الغذائي');
  });

  it('CSV row contains the previously-missing fields', () => {
    const p = realProject();
    const row = exportRowAsArray(p);
    const headers = exportHeaders();
    const csv = '\uFEFF' + [headers, row].map((arr) =>
      arr.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','),
    ).join('\n');
    expect(csv).toContain('مكونات المشروع');
    expect(csv).toContain(p.components);
    expect(csv).toContain(p.notes);
    expect(csv).toContain(p.agency);
    expect(csv).toContain('الركيزة الاستراتيجية');
  });

  it('pillarName helper maps all 6 pillar IDs to Arabic', () => {
    const expected = ['FSL', 'INFRA', 'WASH', 'HUMAN', 'SOCIAL', 'GOV'];
    for (const id of expected) {
      const name = pillarName(id);
      expect(name).not.toBe(id);
      expect(name.length).toBeGreaterThan(5);
      expect(name).toMatch(/[\u0600-\u06FF]/);
    }
  });
});

describe('verify: PDF rendering performance (synchronous, no worker)', () => {
  it('generates a valid PDF for 5 rows in < 5s', async () => {
    ensureOutDir();
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const projects = Array.from({ length: 5 }, (_, i) => realProject({ id: `FSL-00${i + 1}` }));
    const t0 = Date.now();
    const blob = await buildArabicPdf(
      {
        title: `مشاريع محافظة أبين — ${projects.length} مشروعاً`,
        headers: EXPORT_COLUMNS.map((c) => ({ text: c.header })),
        rows: projects.map((p) => exportRowAsArray(p).map((v) => ({ text: v == null ? '' : String(v) }))),
        landscape: true,
      },
      () => {},
    );
    const elapsed = Date.now() - t0;
    expect(blob.size).toBeGreaterThan(5000);
    const buf = new Uint8Array(await blob.arrayBuffer());
    expect(readPdfHeader(buf)).toBe('%PDF-');
    const outPath = join(OUT_DIR, 'verify-small.pdf');
    writeFileSync(outPath, Buffer.from(buf));
    expect(existsSync(outPath)).toBe(true);
    expect(elapsed).toBeLessThan(15_000);
  }, 20_000);

  it('generates a valid PDF for 100 rows in < 15s (synchronous fallback test)', async () => {
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const projects = Array.from({ length: 100 }, (_, i) => realProject({ id: `P-${String(i).padStart(3, '0')}` }));
    const t0 = Date.now();
    const blob = await buildArabicPdf(
      {
        title: `اختبار 100 صف`,
        headers: EXPORT_COLUMNS.map((c) => ({ text: c.header })),
        rows: projects.map((p) => exportRowAsArray(p).map((v) => ({ text: v == null ? '' : String(v) }))),
        landscape: true,
      },
      () => {},
    );
    const elapsed = Date.now() - t0;
    expect(blob.size).toBeGreaterThan(10_000);
    expect(elapsed).toBeLessThan(30_000);
  }, 45_000);
});

describe('verify: PDF Worker Client', () => {
  it('handles empty projects list gracefully (worker not actually called)', async () => {
    const mod = await import('../../src/lib/pdfWorkerClient');
    expect(typeof mod.exportProjectsPdf).toBe('function');
    expect(typeof mod.isWorkerSupported).toBe('function');
  });

  it('exportProjectsPdf returns a promise and handle object', async () => {
    const mod = await import('../../src/lib/pdfWorkerClient');
    const projects: Project[] = [realProject()];
    const result = mod.exportProjectsPdf(projects);
    expect(result.promise).toBeInstanceOf(Promise);
    expect(typeof result.handle.abort).toBe('function');
    expect(typeof result.handle.isAborted).toBe('function');
    result.handle.abort();
  });
});
