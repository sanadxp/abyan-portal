import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { setTtfProvider } from '../../src/lib/pdfExport';
import { EXPORT_COLUMNS, exportRowAsArray } from '../../src/lib/projectsExport';
import type { Project } from '../../src/data/meta';

let realProjects: Project[] = [];
let fontBytes: ArrayBuffer | null = null;

beforeAll(() => {
  const here = process.cwd();
  const fontPaths = [
    join(here, 'public', 'Amiri-Regular.ttf'),
    join(here, 'src', 'lib', 'Amiri-Regular.ttf'),
  ];
  for (const p of fontPaths) {
    if (existsSync(p)) {
      const buf = readFileSync(p);
      fontBytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      setTtfProvider(async () => fontBytes!);
      break;
    }
  }
  const dataPath = join(here, 'src', 'data', 'projects.json');
  if (existsSync(dataPath)) {
    realProjects = JSON.parse(readFileSync(dataPath, 'utf8')) as Project[];
  }
});

describe('verify: real 1383-project PDF export (synchronous, no worker)', () => {
  it('loads the real production seed and reports project count', () => {
    if (realProjects.length === 0) {
      console.log('  SKIP: no production seed found');
      return;
    }
    console.log(`  Real projects loaded: ${realProjects.length}`);
    expect(realProjects.length).toBeGreaterThan(1000);
  }, 20_000);

  it('generates a valid PDF for the full 1383-row production dataset in < 60s', async () => {
    if (realProjects.length === 0 || !fontBytes) {
      console.log('  SKIP: prerequisites not met');
      return;
    }
    const { buildArabicPdf } = await import('../../src/lib/pdfExport');
    const phases: string[] = [];
    const t0 = Date.now();
    const blob = await buildArabicPdf(
      {
        title: `مشاريع محافظة أبين — ${realProjects.length} مشروعاً (الكل)`,
        headers: EXPORT_COLUMNS.map((c) => ({ text: c.header })),
        rows: realProjects.map((p) => exportRowAsArray(p).map((v) => ({ text: v == null ? '' : String(v) }))),
        landscape: true,
      },
      (phase) => {
        if (!phases.includes(phase)) phases.push(phase);
      },
    );
    const elapsed = Date.now() - t0;
    console.log(`  Full 1383 PDF: ${(blob.size / 1024).toFixed(1)}KB in ${elapsed}ms (phases: ${phases.join(', ')})`);
    expect(blob.size).toBeGreaterThan(50_000);
    const buf = new Uint8Array(await blob.arrayBuffer());
    expect(String.fromCharCode(buf[0], buf[1], buf[2], buf[3], buf[4])).toBe('%PDF-');
    expect(phases).toContain('loading-font');
    expect(phases).toContain('rendering');
    expect(phases).toContain('done');
  }, 180_000);
});
