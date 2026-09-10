import { DatabaseSync } from 'node:sqlite';
import { statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPillarMap, mapSectorToPillar } from './pillar-map.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(join(__dirname, 'abyan.db'));

const pillarMap = buildPillarMap();
const rows = db.prepare('SELECT id, name, sector, pillar, custom FROM projects').all();

// Detect if the source Excel changed since raw-pillars.json was generated.
let excelChanged = false;
if (pillarMap.source && pillarMap.source.path) {
  try {
    const st = statSync(pillarMap.source.path);
    if (st.mtimeMs > pillarMap.source.mtimeMs || st.size !== pillarMap.source.size) {
      excelChanged = true;
    }
  } catch {
    // source file not reachable; skip check
  }
}

const mismatches = [];
for (const row of rows) {
  const expected = mapSectorToPillar(pillarMap, row.sector);
  if (expected !== row.pillar) {
    mismatches.push({ id: row.id, name: row.name, sector: row.sector, current: row.pillar, expected });
  }
}

const byPillar = db.prepare('SELECT pillar, COUNT(*) AS c FROM projects GROUP BY pillar ORDER BY c DESC').all();
console.log('=== فحص تطابق بيانات الركائز ===');
console.log('إجمالي المشاريع:', rows.length);
console.log('مخالفات:', mismatches.length);
if (excelChanged) {
  console.log('⚠️  ملف الخلاصة الشاملة.xlsx تغيّر منذ آخر توليد لـ raw-pillars.json — يُنصح بإعادة الاستخراج (export_pillars.ps1) ثم npm run regen.');
}
console.log('التوزيع الحالي:', byPillar);

if (mismatches.length) {
  console.log('\nعينات المخالفات:');
  for (const m of mismatches.slice(0, 20)) {
    console.log(`- ${m.id} | القطاع: ${m.sector} | الحالي: ${m.current} | المتوقع: ${m.expected}`);
  }
  console.log('\nشغّل: npm run regen  لمزامنة قاعدة البيانات.');
  db.close();
  process.exit(1);
}

console.log('\n✅ جميع المشاريع متطابقة مع التصنيف المعتمد.');
db.close();
process.exit(0);
