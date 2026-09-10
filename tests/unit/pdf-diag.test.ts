import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTtfProvider } from '../../src/lib/pdfExport';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

const OUT = join(tmpdir(), 'abyan-pdf-diag');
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

describe('DIAG: Arabic font embedding', () => {
  it('loads Amiri TTF and inspects glyphs', async () => {
    if (!fontBytes) throw new Error('no font');
    const pdf = await PDFDocument.create();
    pdf.registerFontkit(fontkit);
    const font = await pdf.embedFont(fontBytes, { subset: false });
    const samples = [
      'مشروع', 'مياه', 'تعليم', 'كل', 'أبين', 'حفر', 'بناء',
      'Hello', '123', 'FSL-001', 'HUMAN-002',
    ];
    const widths: Record<string, number> = {};
    for (const s of samples) {
      try {
        widths[s] = font.widthOfTextAtSize(s, 12);
      } catch (e) {
        widths[s] = -1;
      }
    }
    console.log('DIAG widths:', JSON.stringify(widths));
    for (const s of samples) {
      expect(widths[s]).toBeGreaterThan(0);
    }
  });

  it('renders Arabic text into a real PDF and saves to disk', async () => {
    if (!fontBytes) throw new Error('no font');
    const pdf = await PDFDocument.create();
    pdf.registerFontkit(fontkit);
    const arabic = await pdf.embedFont(fontBytes, { subset: false });
    const helv = await pdf.embedFont(StandardFonts.Helvetica);
    const page = pdf.addPage([595, 842]);
    page.drawText('مرحبا بكم في بوابة أبين', { x: 40, y: 800, size: 16, font: arabic, color: rgb(0, 0, 0) });
    page.drawText('Hello World (latin test)', { x: 40, y: 770, size: 16, font: helv, color: rgb(0, 0, 0) });
    page.drawText('مشروع مياه وتعليم - FSL-001', { x: 40, y: 740, size: 14, font: arabic, color: rgb(0, 0, 0) });
    page.drawText('District: زنجبار - Cost: 1,500,000', { x: 40, y: 710, size: 14, font: arabic, color: rgb(0, 0, 0) });
    page.drawText('1234567890', { x: 40, y: 680, size: 14, font: helv, color: rgb(0, 0, 0) });
    const bytes = await pdf.save();
    const out = join(OUT, 'diag-arabic.pdf');
    writeFileSync(out, bytes);
    expect(existsSync(out)).toBe(true);
    expect(statSync(out).size).toBeGreaterThan(1000);
    console.log('DIAG PDF written:', out, statSync(out).size, 'bytes');
    const ab = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(ab).set(bytes);
    const blob = new Blob([ab], { type: 'application/pdf' });
    const buf = new Uint8Array(await blob.arrayBuffer());
    expect(String.fromCharCode(buf[0], buf[1], buf[2], buf[3], buf[4])).toBe('%PDF-');
  });
});
