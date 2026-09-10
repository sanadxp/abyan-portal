import { buildArabicPdf, setTtfProvider, type PdfCell } from '../lib/pdfExport';

export interface WorkerRequest {
  type: 'export';
  jobId: number;
  title: string;
  headers: PdfCell[];
  rows: PdfCell[][];
  pageSize?: 'A4' | 'A3';
  landscape?: boolean;
}

export interface WorkerProgress {
  type: 'progress';
  jobId: number;
  phase: 'loading-font' | 'shaping' | 'rendering' | 'saving' | 'done';
  percent: number;
  rowsProcessed?: number;
}

export interface WorkerSuccess {
  type: 'done';
  jobId: number;
  pdfBase64: string;
  size: number;
}

export interface WorkerError {
  type: 'error';
  jobId: number;
  message: string;
}

export type WorkerResponse = WorkerProgress | WorkerSuccess | WorkerError;

async function workerTtfProvider(): Promise<ArrayBuffer> {
  const g: any = self as any;
  if (g.process?.versions?.node) {
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const { dirname, join } = await import('node:path');
    const here = dirname(fileURLToPath(import.meta.url));
    const candidates = [
      join(here, '..', '..', 'public', 'Amiri-Regular.ttf'),
      join(here, '..', '..', '..', 'public', 'Amiri-Regular.ttf'),
      join(here, 'Amiri-Regular.ttf'),
    ];
    for (const c of candidates) {
      try {
        const buf = readFileSync(c);
        const ab = new ArrayBuffer(buf.byteLength);
        new Uint8Array(ab).set(buf);
        return ab;
      } catch {}
    }
    throw new Error('Amiri font not found in worker');
  }
  const res = await fetch(new URL('/Amiri-Regular.ttf', (self as any).location?.origin ?? '/'));
  if (!res.ok) throw new Error(`فشل تحميل الخط في الـ Worker (HTTP ${res.status})`);
  return res.arrayBuffer();
}

setTtfProvider(workerTtfProvider);

self.addEventListener('message', async (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;
  if (req.type !== 'export') return;
  try {
    const blob = await buildArabicPdf(
      {
        title: req.title,
        headers: req.headers,
        rows: req.rows,
        pageSize: req.pageSize,
        landscape: req.landscape,
      },
      (phase, percent, rowsProcessed) => {
        const msg: WorkerProgress = { type: 'progress', jobId: req.jobId, phase, percent, rowsProcessed };
        (self as any).postMessage(msg);
      },
    );
    const buf = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]);
    const base64 = btoa(binary);
    const success: WorkerSuccess = { type: 'done', jobId: req.jobId, pdfBase64: base64, size: buf.length };
    (self as any).postMessage(success);
  } catch (err) {
    const error: WorkerError = {
      type: 'error',
      jobId: req.jobId,
      message: err instanceof Error ? err.message : String(err),
    };
    (self as any).postMessage(error);
  }
});
