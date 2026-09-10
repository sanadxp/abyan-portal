import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { shapeText, hasArabic } from './arabicShaper';

export type TtfProvider = () => Promise<ArrayBuffer>;

let defaultProvider: TtfProvider | null = null;

export function setTtfProvider(provider: TtfProvider | null) {
  defaultProvider = provider;
}

export async function loadTtf(): Promise<ArrayBuffer> {
  if (defaultProvider) return defaultProvider();
  const res = await fetch(new URL('/Amiri-Regular.ttf', (globalThis as any).location?.origin ?? 'http://localhost'));
  if (!res.ok) throw new Error(`فشل تحميل الخط العربي (HTTP ${res.status})`);
  return res.arrayBuffer();
}

export interface PdfCell {
  text: string;
  align?: 'right' | 'center' | 'left';
}

export interface PdfTableOptions {
  title: string;
  headers: PdfCell[];
  rows: PdfCell[][];
  pageSize?: 'A4' | 'A3';
  landscape?: boolean;
}

const MARGIN = 28;
const HEADER_FONT_SIZE = 9;
const TITLE_FONT_SIZE = 13;
const ROW_PADDING_Y = 4;
const LINE_HEIGHT = 1.25;

const ARABIC_RE = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
void ARABIC_RE;

function pickCellFontSize(headersCount: number): number {
  if (headersCount > 14) return 6.5;
  if (headersCount > 10) return 7;
  return 7.5;
}

function makePageSize(pageSize: 'A4' | 'A3', landscape: boolean): { w: number; h: number } {
  const a4 = { w: 595, h: 842 };
  const a3 = { w: 842, h: 1191 };
  const base = pageSize === 'A3' ? a3 : a4;
  return landscape ? { w: Math.max(base.w, base.h), h: Math.min(base.w, base.h) } : { w: Math.min(base.w, base.h), h: Math.max(base.w, base.h) };
}

export interface BuildContext {
  arabicFont: Awaited<ReturnType<PDFDocument['embedFont']>>;
  helvetica: Awaited<ReturnType<PDFDocument['embedFont']>>;
  cellFontSize: number;
  pageW: number;
  pageH: number;
  colW: number;
  usableW: number;
  colCount: number;
  baseRowH: number;
  headerRowH: number;
  titleH: number;
  widthCache: Map<string, number>;
}

export function buildContext(_pdf: PDFDocument, opts: PdfTableOptions): BuildContext {
  const pageSize = opts.pageSize ?? 'A4';
  const landscape = opts.landscape ?? true;
  const { w: pageW, h: pageH } = makePageSize(pageSize, landscape);
  const cellFontSize = pickCellFontSize(opts.headers.length);
  const usableW = pageW - MARGIN * 2;
  const colCount = opts.headers.length;
  const colW = usableW / colCount;
  const baseRowH = cellFontSize * LINE_HEIGHT + ROW_PADDING_Y * 2;
  const headerRowH = HEADER_FONT_SIZE * LINE_HEIGHT + ROW_PADDING_Y * 2 + 2;
  const titleH = TITLE_FONT_SIZE + 14;
  return {
    arabicFont: null as any,
    helvetica: null as any,
    cellFontSize,
    pageW,
    pageH,
    colW,
    usableW,
    colCount,
    baseRowH,
    headerRowH,
    titleH,
    widthCache: new Map(),
  };
}

function measureTextWidth(ctx: BuildContext, text: string, fontSize: number): number {
  if (!text) return 0;
  const key = `${fontSize}|${text}`;
  const cached = ctx.widthCache.get(key);
  if (cached !== undefined) return cached;
  const isA = hasArabic(text);
  const renderText = isA ? shapeText(text) : text;
  const font = isA ? ctx.arabicFont : ctx.helvetica;
  const w = font.widthOfTextAtSize(renderText, fontSize);
  ctx.widthCache.set(key, w);
  return w;
}

function drawText(page: ReturnType<PDFDocument['addPage']>, ctx: BuildContext, text: string, x: number, y: number, fontSize: number, color: ReturnType<typeof rgb>) {
  if (!text) return;
  const isA = hasArabic(text);
  const renderText = isA ? shapeText(text) : text;
  const font = isA ? ctx.arabicFont : ctx.helvetica;
  page.drawText(renderText, { x, y, size: fontSize, font, color });
}

function wrapCell(ctx: BuildContext, text: string, maxW: number, fontSize: number): string[] {
  if (!text) return [''];
  const fullW = measureTextWidth(ctx, text, fontSize);
  if (fullW <= maxW - 4) return [text];

  const words = text.split(/\s+/);
  if (words.length === 1) {
    let buf = '';
    const out: string[] = [];
    for (const ch of text) {
      if (measureTextWidth(ctx, buf + ch, fontSize) > maxW - 4) {
        if (buf) out.push(buf);
        buf = ch;
        if (out.length > 3) return out;
      } else {
        buf += ch;
      }
    }
    if (buf) out.push(buf);
    return out.length ? out : [text.slice(0, 30)];
  }

  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w;
    if (measureTextWidth(ctx, trial, fontSize) <= maxW - 4) {
      cur = trial;
      continue;
    }
    if (cur) {
      lines.push(cur);
      if (lines.length >= 3) return lines;
      cur = '';
    }
    if (measureTextWidth(ctx, w, fontSize) > maxW - 4) {
      let buf = '';
      for (const ch of w) {
        if (measureTextWidth(ctx, buf + ch, fontSize) > maxW - 4) {
          if (buf) lines.push(buf);
          buf = ch;
          if (lines.length >= 3) return lines;
        } else {
          buf += ch;
        }
      }
      cur = buf;
    } else {
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function drawCellLine(
  page: ReturnType<PDFDocument['addPage']>,
  ctx: BuildContext,
  text: string,
  x: number, y: number, w: number, h: number, fontSize: number,
) {
  const lineH = fontSize * LINE_HEIGHT;
  const lines = wrapCell(ctx, text, w, fontSize);
  const totalH = lines.length * lineH;
  const startY = y - (h - totalH) / 2 - lineH;
  for (let i = 0; i < lines.length; i++) {
    const lineY = startY - i * lineH;
    const line = lines[i];
    const textW = measureTextWidth(ctx, line, fontSize);
    const tx = x + (w - textW) / 2;
    drawText(page, ctx, line, tx, lineY, fontSize, rgb(0.1, 0.1, 0.12));
  }
}

export interface ProgressFn {
  (phase: 'loading-font' | 'shaping' | 'rendering' | 'saving' | 'done', percent: number, rowsProcessed?: number): void;
}

export async function buildArabicPdf(opts: PdfTableOptions, onProgress?: ProgressFn): Promise<Blob> {
  onProgress?.('loading-font', 5);
  const ttf = await loadTtf();
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const ctx = buildContext(pdf, opts);
  ctx.arabicFont = await pdf.embedFont(ttf, { subset: false });
  ctx.helvetica = await pdf.embedFont(StandardFonts.Helvetica);
  onProgress?.('shaping', 12);
  onProgress?.('rendering', 20);

  let page = pdf.addPage([ctx.pageW, ctx.pageH]);
  let cursorY = ctx.pageH - MARGIN;
  page.drawText(opts.title, {
    x: MARGIN,
    y: cursorY - TITLE_FONT_SIZE,
    size: TITLE_FONT_SIZE,
    font: ctx.arabicFont,
    color: rgb(0.06, 0.09, 0.16),
  });
  cursorY -= ctx.titleH;
  page.drawLine({
    start: { x: MARGIN, y: cursorY + 4 },
    end: { x: ctx.pageW - MARGIN, y: cursorY + 4 },
    thickness: 0.5,
    color: rgb(0.78, 0.84, 0.88),
  });

  const safeHeaders = opts.headers.map((h) => h.text);
  const safeRows = opts.rows.map((r) => r.map((c) => c.text));
  const totalRows = safeRows.length;

  function ensureSpace(needed: number) {
    if (cursorY - needed >= MARGIN) return;
    page = pdf.addPage([ctx.pageW, ctx.pageH]);
    cursorY = ctx.pageH - MARGIN;
    page.drawText(opts.title + ' (تابع)', {
      x: MARGIN,
      y: cursorY - TITLE_FONT_SIZE,
      size: 10,
      font: ctx.arabicFont,
      color: rgb(0.4, 0.45, 0.5),
    });
    cursorY -= ctx.titleH - 4;
  }

  function drawHeader() {
    page.drawRectangle({
      x: MARGIN,
      y: cursorY - ctx.headerRowH,
      width: ctx.usableW,
      height: ctx.headerRowH,
      color: rgb(0.06, 0.59, 0.43),
    });
    for (let i = 0; i < ctx.colCount; i++) {
      const x = MARGIN + i * ctx.colW;
      drawCellLine(page, ctx, safeHeaders[i], x, cursorY - ctx.headerRowH, ctx.colW, ctx.headerRowH, HEADER_FONT_SIZE);
    }
    cursorY -= ctx.headerRowH;
  }

  drawHeader();
  for (let r = 0; r < safeRows.length; r++) {
    const wrapped = safeRows[r].map((c) => wrapCell(ctx, c, ctx.colW, ctx.cellFontSize));
    const lineCount = Math.max(...wrapped.map((l) => l.length), 1);
    const rowH = ctx.baseRowH + (lineCount - 1) * (ctx.cellFontSize * LINE_HEIGHT);
    ensureSpace(rowH + 2);
    if (r % 2 === 1) {
      page.drawRectangle({
        x: MARGIN,
        y: cursorY - rowH,
        width: ctx.usableW,
        height: rowH,
        color: rgb(0.96, 0.97, 0.98),
      });
    }
    for (let i = 0; i < ctx.colCount; i++) {
      const x = MARGIN + i * ctx.colW;
      const lines = wrapped[i];
      const lineH = ctx.cellFontSize * LINE_HEIGHT;
      const totalH = lines.length * lineH;
      const startY = cursorY - (rowH - totalH) / 2 - lineH;
      for (let k = 0; k < lines.length; k++) {
        const line = lines[k];
        const textW = measureTextWidth(ctx, line, ctx.cellFontSize);
        const tx = x + (ctx.colW - textW) / 2;
        drawText(page, ctx, line, tx, startY - k * lineH, ctx.cellFontSize, rgb(0.12, 0.16, 0.22));
      }
    }
    page.drawLine({
      start: { x: MARGIN, y: cursorY - rowH },
      end: { x: ctx.pageW - MARGIN, y: cursorY - rowH },
      thickness: 0.3,
      color: rgb(0.85, 0.88, 0.9),
    });
    cursorY -= rowH;
    if (r % 50 === 0) {
      onProgress?.('rendering', 20 + Math.floor((r / totalRows) * 70), r);
    }
  }
  onProgress?.('saving', 92);
  const bytes = await pdf.save();
  onProgress?.('done', 100, totalRows);
  const ab = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(ab).set(bytes);
  return new Blob([ab], { type: 'application/pdf' });
}
