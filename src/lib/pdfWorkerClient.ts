import type { Project } from '../data/meta';
import { EXPORT_COLUMNS, exportRowAsArray, type ColumnDef } from './projectsExport';
import type { PdfCell } from './pdfExport';
import type { WorkerRequest, WorkerResponse } from '../workers/pdf.worker';

export interface PdfProgress {
  phase: 'loading-font' | 'shaping' | 'rendering' | 'saving' | 'done';
  percent: number;
  rowsProcessed?: number;
}

export interface ExportOptions {
  filename?: string;
  pageSize?: 'A4' | 'A3';
  landscape?: boolean;
  onProgress?: (p: PdfProgress) => void;
}

export class PdfExportHandle {
  private aborted = false;
  private worker: Worker | null = null;
  constructor(worker: Worker) {
    this.worker = worker;
  }
  abort() {
    this.aborted = true;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
  isAborted() {
    return this.aborted;
  }
}

function buildRequest(projects: Project[], columns: ColumnDef[] = EXPORT_COLUMNS, opts: ExportOptions = {}): { req: WorkerRequest; filename: string } {
  const headers: PdfCell[] = columns.map((c) => ({ text: c.header }));
  const rows: PdfCell[][] = projects.map((p) =>
    columns.map((c) => ({ text: c.get(p) == null ? '' : String(c.get(p)) })),
  );
  const filename = opts.filename ?? 'abyan_projects.pdf';
  return {
    req: {
      type: 'export',
      jobId: Date.now() + Math.floor(Math.random() * 1000),
      title: `مشاريع محافظة أبين — ${projects.length} مشروعاً`,
      headers,
      rows,
      pageSize: opts.pageSize ?? 'A4',
      landscape: opts.landscape ?? true,
    },
    filename,
  };
}

function base64ToBlob(base64: string, mime: string): Blob {
  const bin = atob(base64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return new Blob([buf.buffer], { type: mime });
}

export function isWorkerSupported(): boolean {
  return typeof Worker !== 'undefined';
}

export function exportProjectsPdf(
  projects: Project[],
  opts: ExportOptions = {},
  columns: ColumnDef[] = EXPORT_COLUMNS,
): { promise: Promise<Blob>; handle: PdfExportHandle } {
  if (!isWorkerSupported()) {
    return {
      promise: fallbackMainThread(projects, opts, columns),
      handle: { abort: () => {}, isAborted: () => false } as PdfExportHandle,
    };
  }
  const worker = new Worker(new URL('../workers/pdf.worker.ts', import.meta.url), { type: 'module' });
  const { req, filename } = buildRequest(projects, columns, opts);
  const handle = new PdfExportHandle(worker);
  const promise = new Promise<Blob>((resolve, reject) => {
    worker.addEventListener('message', (e: MessageEvent<WorkerResponse>) => {
      if (handle.isAborted()) return;
      const msg = e.data;
      if (msg.type === 'progress') {
        opts.onProgress?.({ phase: msg.phase, percent: msg.percent, rowsProcessed: msg.rowsProcessed });
        return;
      }
      if (msg.type === 'done') {
        const blob = base64ToBlob(msg.pdfBase64, 'application/pdf');
        resolve(blob);
        worker.terminate();
        return;
      }
      if (msg.type === 'error') {
        reject(new Error(msg.message));
        worker.terminate();
      }
    });
    worker.addEventListener('error', (err) => {
      if (handle.isAborted()) return;
      reject(new Error(err.message || 'خطأ في Web Worker'));
      worker.terminate();
    });
    worker.postMessage(req);
  });
  promise.catch(() => {
    if (worker) worker.terminate();
  });
  void filename;
  return { promise, handle };
}

async function fallbackMainThread(projects: Project[], opts: ExportOptions, columns: ColumnDef[]): Promise<Blob> {
  const { buildArabicPdf } = await import('./pdfExport');
  const headers: PdfCell[] = columns.map((c) => ({ text: c.header }));
  const rows: PdfCell[][] = projects.map((p) =>
    columns.map((c) => ({ text: c.get(p) == null ? '' : String(c.get(p)) })),
  );
  return buildArabicPdf(
    { title: `مشاريع محافظة أبين — ${projects.length} مشروعاً`, headers, rows, pageSize: opts.pageSize, landscape: opts.landscape },
    (phase, percent, rowsProcessed) => opts.onProgress?.({ phase, percent, rowsProcessed }),
  );
}

export function quickColumns(): ColumnDef[] {
  return EXPORT_COLUMNS;
}

export function quickRows(projects: Project[]): unknown[][] {
  return projects.map((p) => exportRowAsArray(p));
}
