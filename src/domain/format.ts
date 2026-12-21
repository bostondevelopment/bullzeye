/** Formats a number with thousands separators. Fewer decimals for large values. */
export const fmt = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: v < 10 ? 2 : 0 });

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

/** Accepts 1200, 1,200, 1.2k, 3.5m, 13.8b, 1t. Returns null for junk or non-positive values. */
export function parseNum(s: string): number | null {
  const t = s
    .trim()
    .toLowerCase()
    .replace(/[,\s_]/g, '');
  const m = t.match(/^(\d*\.?\d+)(k|m|b|t)?$/);
  if (!m) return null;
  const mult = ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12 } as Record<string, number>)[m[2] ?? ''] ?? 1;
  const v = Number.parseFloat(m[1] ?? '') * mult;
  return v > 0 && Number.isFinite(v) ? v : null;
}

/** The ratio at which accuracy stops rounding to 100 (0.2 decades per half). "Spot on" and a score of 100 go together. */
const SPOT_ON = 10 ** (0.2 * Math.log2(100 / 99.5));

/** How a guess compares with the truth, in words. */
export function verdict(guess: number, truth: number): string {
  const ratio = guess / truth;
  const r = ratio >= 1 ? ratio : 1 / ratio;
  const dir = ratio >= 1 ? 'too high' : 'too low';
  if (r < SPOT_ON) return 'Spot on.';
  if (r < 1.2) return `${(Math.abs(ratio - 1) * 100).toFixed(1).replace(/\.0$/, '')}% ${dir}.`;
  return `×${r >= 10 ? r.toFixed(0) : r.toFixed(1)} ${dir}.`;
}

/** Where a value sits on a ruler, 0 to 1. Clamped. */
export function rulerPosition(value: number, minExp: number, maxExp: number): number {
  return Math.max(0, Math.min(1, (Math.log10(value) - minExp) / (maxExp - minExp)));
}

/** Nudges a label away from the ruler edges, so chips never run off screen. */
export const edge = (p: number) => (p < 0.14 ? ' l' : p > 0.86 ? ' r' : '');
