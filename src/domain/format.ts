import UNIT_WORDS from '../../data/units.json';

/** Formats a number with thousands separators. Fewer decimals for large values. */
export const fmt = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: v < 10 ? 2 : 0 });

/** Rounds to three significant figures. Used for what players type and see. */
export const sig3 = (v: number) => Number(v.toPrecision(3));

/** Plain-language size for large numbers, e.g. "approx 13.8 billion". Empty below a million. */
export function words(v: number): string {
  const units: [number, string][] = [
    [1e12, 'trillion'],
    [1e9, 'billion'],
    [1e6, 'million'],
  ];
  for (const [n, w] of units) {
    if (v >= n) {
      const x = v / n;
      let s = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);
      if (s.includes('.')) s = s.replace(/\.?0+$/, '');
      return `approx ${s} ${w}`;
    }
  }
  return '';
}

/** Ruler tick label for a power of ten: 1, 10, 1k, 1M, 1B, 1T. */
export function tickLabel(e: number): string {
  if (e >= 12) return `${10 ** e / 1e12}T`;
  if (e >= 9) return `${10 ** e / 1e9}B`;
  if (e >= 6) return `${10 ** e / 1e6}M`;
  if (e >= 3) return `${10 ** e / 1e3}k`;
  return String(10 ** e);
}

/** x1,000 / million / billion / trillion, by every shorthand a player might type. */
const LETTER_MULT: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 };
const WORD_MULT: Record<string, number> = {
  thousand: 1e3,
  million: 1e6,
  mil: 1e6,
  billion: 1e9,
  bil: 1e9,
  trillion: 1e12,
  tril: 1e12,
};

/**
 * Every spelling a player might append for `unit` ("828m", "50 states"), longest first so a longer one
 * wins. Known units and their synonyms (data/units.json) come from data/canon/unit.csv, the single place
 * that list is authored -- see scripts/pipeline/build/export-units.ts. A unit with no entry there (a
 * question's own count noun, e.g. "states") falls back to accepting just its own exact word back.
 */
function unitSpellings(unit?: string): string[] {
  if (!unit) return [];
  const table: Record<string, string[]> = UNIT_WORDS;
  const key = unit.toLowerCase();
  const base = key.split('/')[0] ?? key;
  const direct = table[key] ?? [key];
  const baseWords = key !== base ? (table[base] ?? []) : [];
  // parseNum drops spaces before it looks for these, so a unit of two words ("hot dogs") has to match without one.
  const words = [...direct, ...baseWords].map((word) => word.replace(/\s/g, ''));
  return [...new Set(words)].sort((a, b) => b.length - a.length);
}

/**
 * A unit that reads the same as one of our magnitude letters -- today only "m", for both meters and
 * x1,000,000. On such a question that bare letter always reads as the unit ("828m" is 828), never as a
 * multiplier; a real x1,000,000 there needs the full word ("5 million"), "k", "b" or "t" instead.
 */
function collidingSuffix(unit?: string): string | null {
  const base = unit?.toLowerCase().split('/')[0];
  return base && base in LETTER_MULT ? base : null;
}

const NUMBER =
  /^(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)(k|m|b|t|thousand|million|mil|billion|bil|trillion|tril)?$/;
const SCIENTIFIC = /^\d*\.?\d+e[+-]?\d+$/;

function parseNumberAndSuffix(t: string, blocked: string | null): number | null {
  if (!t) return null;
  const m = t.match(NUMBER);
  if (!m) return null;
  const [, numPart, suffix] = m as [string, string, string | undefined];
  if (suffix && suffix === blocked) return null;
  const mult = suffix ? (LETTER_MULT[suffix] ?? WORD_MULT[suffix] ?? 1) : 1;
  const v = Number.parseFloat(numPart.replace(/,/g, '')) * mult;
  return v > 0 && Number.isFinite(v) ? v : null;
}

/**
 * Accepts 1200, 1,200 (strict groups of three -- "1,2k" is rejected, not misread), 1.2k, 3.5m, 13.8b, 1t,
 * spelled-out magnitudes ("1.7 million", "5 mil"), scientific notation ("1.2e6"), and a trailing copy of
 * `unit` ("828m", "50 states") -- the player already sees the unit on screen, so typing it back shouldn't
 * be an error. On a unit that collides with a magnitude letter (only "m" today), that bare letter always
 * reads as the unit; spell out "million" there instead. A leading "$" is fine on a dollar question. Returns null for junk or non-positive values.
 */
export function parseNum(s: string, unit?: string): number | null {
  let t = s.trim().toLowerCase().replace(/[\s_]/g, '');
  if (unit === 'dollars') t = t.replace(/^\$/, '');
  if (!t) return null;
  const blocked = collidingSuffix(unit);

  for (const word of unitSpellings(unit)) {
    if (t.length > word.length && t.endsWith(word)) {
      const v = parseNumberAndSuffix(t.slice(0, -word.length), blocked);
      if (v !== null) return v;
    }
  }

  const direct = parseNumberAndSuffix(t, blocked);
  if (direct !== null) return direct;

  if (SCIENTIFIC.test(t)) {
    const v = Number(t);
    if (v > 0 && Number.isFinite(v)) return v;
  }
  return null;
}

/** Nudges a label away from the ruler edges, so chips never run off screen. */
export const edge = (p: number) => (p < 0.14 ? ' l' : p > 0.86 ? ' r' : '');
