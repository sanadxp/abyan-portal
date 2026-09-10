import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTtfProvider } from '../../src/lib/pdfExport';

const FONT_DEST = join(tmpdir(), 'abyan-test-font');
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
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      fontBytes = ab;
      if (!existsSync(FONT_DEST)) mkdirSync(FONT_DEST, { recursive: true });
      writeFileSync(join(FONT_DEST, 'Amiri-Regular.ttf'), buf);
      setTtfProvider(async () => fontBytes!);
      return;
    }
  }
});

describe('PDF generation — TTF provider injection', () => {
  it('generates a %PDF- blob when TTF provider is set', async () => {
    if (!fontBytes) throw new Error('font not available in test env');
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const blob = await buildArabicPdf(
      {
        title: 'مشاريع محافظة أبين — 3 مشاريع',
        headers: [
          { text: 'الكود' },
          { text: 'الاسم' },
          { text: 'القطاع' },
          { text: 'المديرية' },
        ],
        rows: [
          [{ text: 'FSL-001' }, { text: 'مشروع تجريبي 1' }, { text: 'الزراعة والري' }, { text: 'زنجبار' }],
          [{ text: 'HUMAN-002' }, { text: 'مشروع تعليمي' }, { text: 'التربية والتعليم' }, { text: 'خنفر' }],
          [{ text: 'WASH-003' }, { text: 'مشروع مياه' }, { text: 'المياه والصرف الصحي' }, { text: 'لودر' }],
        ],
      },
      () => {},
    );
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('application/pdf');
    expect(blob.size).toBeGreaterThan(1000);
  });

  it('PDF starts with %PDF- magic bytes', async () => {
    if (!fontBytes) throw new Error('font not available');
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const blob = await buildArabicPdf(
      { title: 'اختبار', headers: [{ text: 'العنوان' }], rows: [[{ text: 'سطر اختبار' }]] },
      () => {},
    );
    const buf = new Uint8Array(await blob.arrayBuffer());
    const head = String.fromCharCode(buf[0], buf[1], buf[2], buf[3], buf[4]);
    expect(head).toBe('%PDF-');
  });

  it('handles 17 columns with RTL Arabic content without crashing', async () => {
    if (!fontBytes) throw new Error('font not available');
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const headers = [
      'الكود', 'المصدر', 'الاسم', 'القطاع الفرعي', 'الركيزة الاستراتيجية',
      'المديرية', 'الموقع', 'الحالة', 'الأولوية', 'نسبة الإنجاز %',
      'التكلفة', 'المستفيدون', 'الدراسة', 'الجهات المنفذة', 'مكونات المشروع',
      'الملاحظات', 'تاريخ التحديث',
    ].map((t) => ({ text: t }));
    const rows = [];
    for (let i = 0; i < 5; i++) {
      rows.push(headers.map((h, idx) => ({
        text: idx === 0 ? `FSL-00${i + 1}` : `قيمة ${i}-${idx} نص عربي طويل للاختبار`,
      })));
    }
    const blob = await buildArabicPdf(
      { title: 'اختبار 17 عمود', headers, rows, landscape: true },
      () => {},
    );
    expect(blob.size).toBeGreaterThan(2000);
  });
});

describe('PDF Worker Client', () => {
  it('exposes isWorkerSupported', async () => {
    const { isWorkerSupported } = await import('../../src/lib/pdfWorkerClient');
    expect(typeof isWorkerSupported()).toBe('boolean');
  });

  it('exports exportProjectsPdf function', async () => {
    const mod = await import('../../src/lib/pdfWorkerClient');
    expect(typeof mod.exportProjectsPdf).toBe('function');
  });
});
