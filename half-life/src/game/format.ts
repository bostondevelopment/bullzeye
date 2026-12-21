export const fmt = (v: number) =>
  v.toLocaleString('en-US', { maximumFractionDigits: v < 10 ? 2 : 0 });

export function words(v: number): string {
  const units: [number, string][] = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']];
  for (const [n, w] of units) {
    if (v >= n) {
      const x = v / n;
      let s = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);
      if (s.includes('.')) s = s.replace(/\.?0+$/, ''); // only trims after a decimal point
      return 'approx ' + s + ' ' + w;
    }
  }
  return '';
}

export function tickLabel(e: number): string {
  if (e >= 12) return Math.pow(10, e) / 1e12 + 'T';
  if (e >= 9) return Math.pow(10, e) / 1e9 + 'B';
  if (e >= 6) return Math.pow(10, e) / 1e6 + 'M';
  if (e >= 3) return Math.pow(10, e) / 1e3 + 'k';
  return String(Math.pow(10, e));
}

/** Accepts 1200, 1,200, 1.2k, 3.5m, 13.8b, 1t. Returns null for junk or non-positive values. */
export function parseNum(s: string): number | null {
  const t = String(s).trim().toLowerCase().replace(/[,\s_]/g, '');
  const m = t.match(/^(\d*\.?\d+)(k|m|b|t)?$/);
  if (!m) return null;
  const mult = ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12 } as Record<string, number>)[m[2]] || 1;
  const v = parseFloat(m[1]) * mult;
  return v > 0 && Number.isFinite(v) ? v : null;
}

export function verdict(guess: number, truth: number): string {
  const ratio = guess / truth;
  const r = ratio >= 1 ? ratio : 1 / ratio;
  const dir = ratio >= 1 ? 'too high' : 'too low';
  if (r < 1.005) return 'Spot on.';
  if (r < 1.2) return (Math.abs(ratio - 1) * 100).toFixed(1).replace(/\.0$/, '') + '% ' + dir + '.';
  return '×' + (r >= 10 ? r.toFixed(0) : r.toFixed(1)) + ' ' + dir + '.';
}

export const edge = (p: number) => (p < 0.14 ? ' l' : p > 0.86 ? ' r' : '');
