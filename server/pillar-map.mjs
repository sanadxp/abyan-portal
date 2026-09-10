import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAW_PATH = join(__dirname, '..', 'src', 'data', 'raw-pillars.json');

export function buildPillarMap() {
  const text = readFileSync(RAW_PATH, 'utf8').replace(/^﻿/, '');
  const raw = JSON.parse(text);
  const rows = Array.isArray(raw) ? raw : raw.rows || [];
  let source;
  try {
    source = JSON.parse(readFileSync(join(__dirname, '..', 'src', 'data', 'raw-pillars.source.json'), 'utf8'));
  } catch {
    source = undefined;
  }

  function primaryToId(primary) {
    if (/الأمن الغذائي/.test(primary)) return 'FSL';
    if (/البنية التحتية/.test(primary)) return 'INFRA';
    if (/المياه/.test(primary)) return 'WASH';
    if (/رأس المال البشري/.test(primary)) return 'HUMAN';
    if (/الحماية الاجتماعية/.test(primary)) return 'SOCIAL';
    if (/الحوكمة المحلية/.test(primary)) return 'GOV';
    return 'GOV';
  }

  const pillars = [];
  const subToPillar = {};
  const seen = new Set();
  for (const row of rows) {
    const sub = String(row.sub || '').replace(/\s+/g, ' ').trim();
    if (!sub || sub === 'الإجمالي' || sub.includes('المرافق')) continue;
    const pid = primaryToId(String(row.primary || ''));
    if (!seen.has(pid)) {
      seen.add(pid);
      pillars.push({ id: pid, name: String(row.primary || '').replace(/\s+/g, ' ').trim() });
    }
    subToPillar[sub] = pid;
  }
  return { pillars, subToPillar, source };
}

export function mapSectorToPillar(pillarMap, sector) {
  const s = String(sector || '').replace(/\s+/g, ' ').trim();
  if (pillarMap.subToPillar[s]) return pillarMap.subToPillar[s];
  if (/المياه|البيئة|الصرف/.test(s)) return 'WASH';
  if (/المصائد|الأسماك/.test(s)) return 'FSL';
  return 'GOV';
}
