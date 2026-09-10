export function hasArabic(text: string): boolean {
  if (!text) return false;
  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i);
    if (
      (cp >= 0x0600 && cp <= 0x06FF) ||
      (cp >= 0x0750 && cp <= 0x077F) ||
      (cp >= 0xFB50 && cp <= 0xFDFF) ||
      (cp >= 0xFE70 && cp <= 0xFEFF) ||
      (cp >= 0x08A0 && cp <= 0x08FF)
    ) return true;
  }
  return false;
}

const FORM_TABLES: Record<number, { i: number; m: number; f: number; l: number }> = {
  0x0621: { i: 0xFE80, m: 0xFE80, f: 0xFE80, l: 0xFE80 },
  0x0622: { i: 0xFE81, m: 0xFE82, f: 0xFE81, l: 0xFE82 },
  0x0623: { i: 0xFE83, m: 0xFE84, f: 0xFE83, l: 0xFE84 },
  0x0624: { i: 0xFE85, m: 0xFE86, f: 0xFE85, l: 0xFE86 },
  0x0625: { i: 0xFE87, m: 0xFE88, f: 0xFE87, l: 0xFE88 },
  0x0626: { i: 0xFE89, m: 0xFE8A, f: 0xFE89, l: 0xFE8A },
  0x0627: { i: 0xFE8B, m: 0xFE8C, f: 0xFE8B, l: 0xFE8C },
  0x0628: { i: 0xFE8F, m: 0xFE90, f: 0xFE91, l: 0xFE92 },
  0x0629: { i: 0xFE93, m: 0xFE94, f: 0xFE95, l: 0xFE96 },
  0x062A: { i: 0xFE97, m: 0xFE98, f: 0xFE99, l: 0xFE9A },
  0x062B: { i: 0xFE9B, m: 0xFE9C, f: 0xFE9D, l: 0xFE9E },
  0x062C: { i: 0xFE9F, m: 0xFEA0, f: 0xFEA1, l: 0xFEA2 },
  0x062D: { i: 0xFEA3, m: 0xFEA4, f: 0xFEA5, l: 0xFEA6 },
  0x062E: { i: 0xFEA7, m: 0xFEA8, f: 0xFEA9, l: 0xFEAA },
  0x062F: { i: 0xFEAB, m: 0xFEAC, f: 0xFEAD, l: 0xFEAE },
  0x0630: { i: 0xFEAF, m: 0xFEB0, f: 0xFEB1, l: 0xFEB2 },
  0x0631: { i: 0xFEB3, m: 0xFEB4, f: 0xFEB5, l: 0xFEB6 },
  0x0632: { i: 0xFEB7, m: 0xFEB8, f: 0xFEB9, l: 0xFEBA },
  0x0633: { i: 0xFEBB, m: 0xFEBC, f: 0xFEBD, l: 0xFEBE },
  0x0634: { i: 0xFEBF, m: 0xFEC0, f: 0xFEC1, l: 0xFEC2 },
  0x0635: { i: 0xFEC3, m: 0xFEC4, f: 0xFEC5, l: 0xFEC6 },
  0x0636: { i: 0xFEC7, m: 0xFEC8, f: 0xFEC9, l: 0xFECA },
  0x0637: { i: 0xFECB, m: 0xFECC, f: 0xFECD, l: 0xFECE },
  0x0638: { i: 0xFECF, m: 0xFED0, f: 0xFED1, l: 0xFED2 },
  0x0639: { i: 0xFED3, m: 0xFED4, f: 0xFED5, l: 0xFED6 },
  0x063A: { i: 0xFED7, m: 0xFED8, f: 0xFED9, l: 0xFEDA },
  0x0641: { i: 0xFEDB, m: 0xFEDC, f: 0xFEDD, l: 0xFEDE },
  0x0642: { i: 0xFEDF, m: 0xFEE0, f: 0xFEE1, l: 0xFEE2 },
  0x0643: { i: 0xFEE3, m: 0xFEE4, f: 0xFEE5, l: 0xFEE6 },
  0x0644: { i: 0xFEE7, m: 0xFEE8, f: 0xFEE9, l: 0xFEEA },
  0x0645: { i: 0xFEEB, m: 0xFEEC, f: 0xFEED, l: 0xFEEE },
  0x0646: { i: 0xFEEF, m: 0xFEF0, f: 0xFEF1, l: 0xFEF2 },
  0x0647: { i: 0xFEF3, m: 0xFEF4, f: 0xFEF5, l: 0xFEF6 },
  0x0648: { i: 0xFEF7, m: 0xFEF8, f: 0xFEF9, l: 0xFEFA },
  0x0649: { i: 0xFEFB, m: 0xFEFC, f: 0xFEFD, l: 0xFEFE },
  0x064A: { i: 0xFEF9, m: 0xFEFA, f: 0xFEFB, l: 0xFEFC },
};

const LIGATURES: Record<number, number> = {
  0x0622: 0xFEF6,
  0x0623: 0xFEF8,
  0x0625: 0xFEFA,
  0x0627: 0xFEFC,
};

const ARABIC_RANGES: Array<[number, number]> = [
  [0x0620, 0x063F],
  [0x0641, 0x064A],
  [0x066E, 0x06FF],
  [0x0750, 0x077F],
  [0x08A0, 0x08FF],
  [0xFB50, 0xFDFF],
  [0xFE70, 0xFEFF],
];

const TASHKEEL = new Set([
  0x064B, 0x064C, 0x064D, 0x064E, 0x064F, 0x0650, 0x0651, 0x0652, 0x0653, 0x0654, 0x0655, 0x0656, 0x0657, 0x0658, 0x0659, 0x065A, 0x065B, 0x065C, 0x065D, 0x065E, 0x065F,
  0x0670,
]);

const LETTERS: Array<[number, number]> = [
  [0x0620, 0x063F],
  [0x0641, 0x064A],
  [0x066E, 0x066F],
  [0x0671, 0x06D5],
  [0x06FA, 0x06FF],
  [0x0750, 0x077F],
  [0x08A0, 0x08FF],
];

function isLetter(cp: number): boolean {
  if (cp === 0x0640) return true;
  for (const [a, b] of LETTERS) {
    if (cp >= a && cp <= b) return true;
  }
  return false;
}

function isArabicCodepoint(cp: number): boolean {
  for (const [a, b] of ARABIC_RANGES) {
    if (cp >= a && cp <= b) return true;
  }
  return TASHKEEL.has(cp);
}

export function shapeText(text: string): string {
  if (!text || !hasArabic(text)) return text;

  const cps: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0) || 0;
    cps.push(cp);
  }

  const n = cps.length;
  const linkBefore: boolean[] = new Array(n).fill(false);
  const linkAfter: boolean[] = new Array(n).fill(false);
  for (let i = 0; i < n; i++) {
    if (!isLetter(cps[i]) && cps[i] !== 0x0640) continue;
    if (i > 0 && isLetter(cps[i - 1])) linkBefore[i] = true;
    if (i < n - 1 && isLetter(cps[i + 1])) linkAfter[i] = true;
  }

  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const cp = cps[i];
    if (cp === 0x0627 && i > 0 && cps[i - 1] === 0x0644) {
      const lig = LIGATURES[0x0627];
      if (lig) { out.push(lig); continue; }
    }
    if (cp === 0x0622 && i > 0 && cps[i - 1] === 0x0644) {
      const lig = LIGATURES[0x0622];
      if (lig) { out.push(lig); continue; }
    }
    if (cp === 0x0623 && i > 0 && cps[i - 1] === 0x0644) {
      const lig = LIGATURES[0x0623];
      if (lig) { out.push(lig); continue; }
    }
    if (cp === 0x0625 && i > 0 && cps[i - 1] === 0x0644) {
      const lig = LIGATURES[0x0625];
      if (lig) { out.push(lig); continue; }
    }
    if (!isArabicCodepoint(cp)) {
      out.push(cp);
      continue;
    }
    if (!isLetter(cp)) {
      out.push(cp);
      continue;
    }
    const table = FORM_TABLES[cp];
    if (!table) {
      out.push(cp);
      continue;
    }
    const isPrev = linkAfter[i - 1] || (i > 0 && isLetter(cps[i - 1]));
    const isNext = linkBefore[i + 1] || (i < n - 1 && isLetter(cps[i + 1]));
    if (isPrev && isNext) out.push(table.m);
    else if (isPrev && !isNext) out.push(table.l);
    else if (!isPrev && isNext) out.push(table.i);
    else out.push(table.i);
  }

  for (let i = 0, j = out.length - 1; i < j; i++, j--) {
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return String.fromCodePoint(...out);
}

export function clearShaperCache(): void {}

export function isShaperReady(): boolean {
  return true;
}

export async function initArabicShaper(): Promise<void> {}
