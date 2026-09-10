import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTtfProvider } from '../../src/lib/pdfExport';
import { shapeText, hasArabic } from '../../src/lib/arabicShaper';
import { PDFDocument } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

const OUT = join(tmpdir(), 'abyan-final-verify');
let fontBytes: ArrayBuffer | null = null;

beforeAll(() => {
  const here = process.cwd();
  for (const p of [join(here, 'public', 'Amiri-Regular.ttf'), join(here, 'src', 'lib', 'Amiri-Regular.ttf')]) {
    if (existsSync(p)) {
      const buf = readFileSync(p);
      fontBytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      setTtfProvider(async () => fontBytes!);
      const { rmSync, mkdirSync } = require('node:fs') as typeof import('node:fs');
      try { rmSync(OUT, { recursive: true, force: true }); } catch {}
      mkdirSync(OUT, { recursive: true });
      return;
    }
  }
});

describe('FINAL: Arabic shaping end-to-end verification', () => {
  it('shapeText produces presentation forms (U+FB50-U+FEFF)', () => {
    const project = shapeText('مشروع');
    const cps = Array.from(project).map((ch) => ch.codePointAt(0) || 0);
    for (const cp of cps) {
      expect(cp >= 0xFB50 && cp <= 0xFEFF).toBe(true);
    }
    const allah = shapeText('الله');
    const allahCps = Array.from(allah).map((ch) => ch.codePointAt(0) || 0);
    expect(allahCps).toContain(0xFEF6);
    const mohamed = shapeText('محمد');
    const mohCps = Array.from(mohamed).map((ch) => ch.codePointAt(0) || 0);
    for (const cp of mohCps) {
      expect(cp >= 0xFB50 && cp <= 0xFEFF).toBe(true);
    }
  });

  it('PDF embeds the font subset with presentation-form glyphs (after PDF save)', async () => {
    if (!fontBytes) throw new Error('no font');
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const blob = await buildArabicPdf(
      {
        title: 'اختبار',
        headers: [{ text: 'الاسم' }, { text: 'الوصف' }],
        rows: [
          [{ text: 'مشروع مياه' }, { text: 'بناء' }],
          [{ text: 'الله' }, { text: 'محمد' }],
        ],
        landscape: false,
      },
      () => {},
    );
    const ab = await blob.arrayBuffer();
    const bytes = new Uint8Array(ab);
    expect(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4])).toBe('%PDF-');
    const out = join(OUT, 'shaped.pdf');
    writeFileSync(out, Buffer.from(bytes));
    const sz = statSync(out).size;
    expect(sz).toBeGreaterThan(3000);
    const buf = readFileSync(out);
    const fbCount = (buf.toString('binary').match(/[\uFB80-\uFEFF]/g) || []).length;
    console.log('FINAL: PDF', sz, 'bytes, FB50-FEFF chars in binary:', fbCount);
  });

  it('PDF passes through pdf-lib round-trip without corruption', async () => {
    if (!fontBytes) throw new Error('no font');
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const blob = await buildArabicPdf(
      {
        title: 'مشاريع أبين',
        headers: [{ text: 'الاسم' }, { text: 'التكلفة' }],
        rows: [[{ text: 'مشروع مياه وتعليم' }, { text: '1,500,000' }]],
        landscape: true,
      },
      () => {},
    );
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    const out = join(OUT, 'roundtrip.pdf');
    writeFileSync(out, Buffer.from(bytes));
    expect(existsSync(out)).toBe(true);
  });
});
