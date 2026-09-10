import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTtfProvider } from '../../src/lib/pdfExport';

const OUT = join(tmpdir(), 'abyan-shaping-test');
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

describe('SHAPING TEST: Arabic presentation forms', () => {
  it('saves a PDF with explicit context-isolated characters', async () => {
    if (!fontBytes) throw new Error('no font');
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const blob = await buildArabicPdf(
      {
        title: 'فحص التشكيل العربي',
        headers: [{ text: 'الاسم' }, { text: 'الوصف' }, { text: 'النوع' }],
        rows: [
          [{ text: 'مشروع' }, { text: 'بناء' }, { text: 'تعليم' }],
          [{ text: 'الزراعة' }, { text: 'الري' }, { text: 'المياه' }],
          [{ text: 'كلمة' }, { text: 'جميلة' }, { text: 'كاملة' }],
          [{ text: 'محمد' }, { text: 'أحمد' }, { text: 'علي' }],
          [{ text: 'بسم' }, { text: 'الله' }, { text: 'الرحمن' }],
        ],
        landscape: false,
      },
      () => {},
    );
    const ab = new ArrayBuffer((await blob.arrayBuffer()).byteLength);
    new Uint8Array(ab).set(new Uint8Array(await blob.arrayBuffer()));
    const out = join(OUT, 'shaping-test.pdf');
    writeFileSync(out, Buffer.from(ab));
    expect(existsSync(out)).toBe(true);
    expect(statSync(out).size).toBeGreaterThan(2000);
    console.log('SHAPING PDF:', out, statSync(out).size, 'bytes');

    const text = Buffer.from(ab).toString('binary');
    const ar = (s: string) => (text.includes(s) ? 'YES' : 'NO');
    console.log('contains "مشروع":', ar('مشروع'));
    console.log('contains "بناء":', ar('بناء'));
    console.log('contains "الزراعة":', ar('الز'));
    console.log('contains present forms (ﺑﺎ):', ar('ﺑﺎ'));
    console.log('contains present forms (ﺍﻟ):', ar('ﺍﻟ'));
  });
});
