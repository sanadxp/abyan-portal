import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initKnowledge, insertDocument, insertChunk, buildFtsIndex, getKnowledgeStats } from './knowledge.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REF_DIR = join(__dirname, '..', 'ref');

function chunkText(text, maxLen = 1500) {
  const chunks = [];
  const paragraphs = text.split(/\n{2,}/);
  let current = '';
  for (const p of paragraphs) {
    if ((current + '\n\n' + p).length > maxLen && current) {
      chunks.push(current.trim());
      current = p;
    } else {
      current = current ? current + '\n\n' + p : p;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function extractKeywords(text) {
  const arabicWords = text.match(/[\u0600-\u06FF]{3,}/g) || [];
  const freq = {};
  for (const w of arabicWords) {
    freq[w] = (freq[w] || 0) + 1;
  }
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([w]) => w)
    .join(' ');
}

async function extractPdfText(filePath) {
  try {
    const { PDFParse } = await import('pdf-parse');
    const buffer = readFileSync(filePath);
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    return result.text || '';
  } catch (e) {
    console.error(`  PDF extraction failed: ${e.message}`);
    return '';
  }
}

async function extractXlsxText(filePath) {
  try {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(filePath);
    const texts = [];
    for (const ws of wb.worksheets) {
      texts.push(`=== ورقة: ${ws.name} ===`);
      ws.eachRow((row, rowNumber) => {
        const cells = [];
        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          const v = cell.value;
          if (v != null) {
            const txt = typeof v === 'object' && 'text' in v ? String(v.text) : String(v);
            cells.push(txt);
          }
        });
        if (cells.some((c) => c.trim())) {
          texts.push(cells.join(' | '));
        }
      });
    }
    return texts.join('\n');
  } catch (e) {
    console.error(`  XLSX extraction failed: ${e.message}`);
    return '';
  }
}

function readMarkdown(filePath) {
  try {
    return readFileSync(filePath, 'utf8');
  } catch {
    return '';
  }
}

const PDF_DOCUMENTS = [
  {
    filename: '_الموارد والمصادر الاقتصادية لمديريات محافظة أبين.pdf',
    title: 'الموارد والمصادر الاقتصادية لمديريات محافظة أبين',
    category: 'economic',
  },
  {
    filename: 'تحليل الوضع الراهن swot لكل المديريات.pdf',
    title: 'تحليل الوضع الراهن SWOT لكل المديريات',
    category: 'swot',
  },
  {
    filename: 'مقترح_مشروع_المجمع_الصناعي_الزراعي_محافظة_أبين (1).pdf',
    title: 'مقترح مشروع المجمع الصناعي الزراعي محافظة أبين',
    category: 'proposal',
  },
];

const SCANNED_PDFS = [
  {
    filename: 'الخطة الاستراتيجية للتنمية وإعادة الإعمار - أبين 2026-2031.pdf',
    title: 'الخطة الاستراتيجية للتنمية وإعادة الإعمار - أبين 2026-2031',
    category: 'strategy',
  },
  {
    filename: 'بواية أبين.pdf',
    title: 'بواية أبين',
    category: 'general',
  },
];

const XLSX_DOCUMENTS = [
  {
    filename: 'international_organizations_abyan.xlsx',
    title: 'المنظمات الدولية العاملة في محافظة أبين',
    category: 'organizations',
  },
  {
    filename: 'البيانات إحصائية عن محافظة أبين ومديرياتها.xlsx',
    title: 'البيانات الإحصائية عن محافظة أبين ومديرياتها',
    category: 'statistics',
  },
];

const MD_DOCUMENTS = [
  {
    filename: 'test_update.md',
    title: 'خارطة طريق تحسين المنصة',
    category: 'general',
  },
];

async function seedDocument(db, entry, content) {
  if (!content || content.trim().length < 20) {
    console.log(`  Skipping (too short): ${entry.filename}`);
    return;
  }
  const docId = insertDocument(entry.filename, entry.title, entry.category, content, join(REF_DIR, entry.filename));
  const chunks = chunkText(content);
  for (let i = 0; i < chunks.length; i++) {
    const keywords = extractKeywords(chunks[i]);
    insertChunk(docId, i, chunks[i], keywords);
  }
  console.log(`  Stored: ${entry.title} (${chunks.length} chunks, ${content.length} chars)`);
}

async function seedWithOcr(db, entry) {
  const filePath = join(REF_DIR, entry.filename);
  if (!existsSync(filePath)) {
    console.log(`  OCR skipped (file not found): ${entry.filename}`);
    return;
  }

  try {
    const Tesseract = await import('tesseract.js');
    console.log(`  OCR processing: ${entry.title} (this may take a while)...`);

    const { data } = await Tesseract.default.recognize(filePath, 'ara+eng', {
      logger: (m) => {
        if (m.status === 'recognizing text') {
          process.stdout.write(`\r  OCR progress: ${Math.round(m.progress * 100)}%`);
        }
      },
    });

    console.log('');
    const text = data.text || '';
    if (text.trim().length > 20) {
      await seedDocument(db, entry, text);
    } else {
      console.log(`  OCR produced too little text for: ${entry.filename}`);
    }
  } catch (e) {
    console.error(`  OCR failed for ${entry.filename}: ${e.message}`);
  }
}

async function main() {
  const runOcr = process.argv.includes('--ocr');
  console.log('=== Knowledge Base Seeding ===');
  console.log(`REF_DIR: ${REF_DIR}`);
  console.log(`OCR: ${runOcr ? 'ENABLED' : 'disabled (use --ocr flag)'}`);
  console.log('');

  const db = initKnowledge();

  // 1. Markdown files
  console.log('--- Markdown Files ---');
  for (const entry of MD_DOCUMENTS) {
    const filePath = join(REF_DIR, entry.filename);
    if (existsSync(filePath)) {
      const content = readMarkdown(filePath);
      await seedDocument(db, entry, content);
    }
  }

  // 2. Excel files
  console.log('--- Excel Files ---');
  for (const entry of XLSX_DOCUMENTS) {
    const filePath = join(REF_DIR, entry.filename);
    if (existsSync(filePath)) {
      const content = await extractXlsxText(filePath);
      await seedDocument(db, entry, content);
    }
  }

  // 3. Text-based PDFs
  console.log('--- PDF Files (text extraction) ---');
  for (const entry of PDF_DOCUMENTS) {
    const filePath = join(REF_DIR, entry.filename);
    if (existsSync(filePath)) {
      const content = await extractPdfText(filePath);
      await seedDocument(db, entry, content);
    }
  }

  // 4. Scanned PDFs (OCR)
  if (runOcr) {
    console.log('--- Scanned PDFs (OCR) ---');
    for (const entry of SCANNED_PDFS) {
      await seedWithOcr(db, entry);
    }
  } else {
    console.log('--- Scanned PDFs (SKIPPED — use --ocr flag) ---');
    for (const entry of SCANNED_PDFS) {
      console.log(`  Skipped: ${entry.filename}`);
    }
  }

  // Build FTS index
  console.log('');
  console.log('Building full-text search index...');
  buildFtsIndex();

  // Stats
  const stats = getKnowledgeStats();
  console.log('');
  console.log('=== Seeding Complete ===');
  console.log(`Documents: ${stats.documents}`);
  console.log(`Chunks: ${stats.chunks}`);
  console.log('Categories:', stats.categories.map((c) => `${c.category}(${c.c})`).join(', '));
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
