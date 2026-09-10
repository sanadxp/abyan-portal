import { DatabaseSync } from 'node:sqlite';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPillarMap, mapSectorToPillar } from './pillar-map.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const db = new DatabaseSync(join(__dirname, 'abyan.db'));

const pillarMap = buildPillarMap();
const rows = db.prepare('SELECT id, sector, pillar FROM projects').all();
let fixed = 0;
const update = db.prepare('UPDATE projects SET pillar = ? WHERE id = ?');
for (const row of rows) {
  const next = mapSectorToPillar(pillarMap, row.sector);
  if (next !== row.pillar) {
    update.run(next, row.id);
    fixed++;
  }
}
const counts = db.prepare('SELECT pillar, COUNT(*) AS c FROM projects GROUP BY pillar ORDER BY c DESC').all();
console.log('Rows updated:', fixed, '/', rows.length);
console.log(counts);
db.close();
