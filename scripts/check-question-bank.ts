/**
 * Checks that the question bank stays varied: answers across many decades and spans, no near-duplicate
 * answers, and answers that land all over their rulers across puzzles, not clustered near the centre.
 * Run with `npm run questions:check`. Exits 1 when a check fails, so an agent adding questions sees it at once.
 */
import { toPosition } from '../src/domain/scale';
import { loadBank } from '../src/server/bank';
import { placedRuler } from '../src/server/puzzles';

/** Thresholds. Loosen only with a reason written in the commit message. */
const LIMITS = {
  /** Distinct powers of ten the metric answers must cover. */
  minDecades: 6,
  /** No single power of ten may hold more than this share of metric answers. */
  maxDecadeShare: 0.3,
  /** Distinct metric spans in use. */
  minSpans: 3,
  /** No single span may hold more than this share of presentations. */
  maxSpanShare: 0.4,
  /** Each tenth of the ruler's width must receive at least this share of placed answers. */
  minDecileShare: 0.03,
  /** Two metric answers closer than this many decades count as near-duplicates. */
  minGapDecades: 0.01,
  /** Placed positions per question, across seeds, must reach this fraction of the band's width. */
  minPositionReach: 0.8,
};

/** Seeds per question for the placement simulation. More is slower but steadier. */
const SEEDS = 400;

const failures: string[] = [];
const check = (ok: boolean, message: string) => {
  if (!ok) failures.push(message);
  return ok ? 'ok  ' : 'FAIL';
};
const pct = (n: number, d: number) => `${((100 * n) / d).toFixed(1)}%`;

const bank = loadBank();
const { truthMinFraction, truthMaxFraction } = bank.scoring.scoring;
const band = { minFraction: truthMinFraction, maxFraction: truthMaxFraction };

// 0. Mental-arithmetic guard. A prompt that states the exact factor needed to compute its own answer
// (e.g. "how many seconds are in one day of 24 hours") lets a player multiply it out instead of guessing,
// and frustrates anyone who runs out of time mid-calculation. See docs/adding-questions.md. This is a
// heuristic, not a full check: it flags "how many <unit> ... in/per ... <number>" phrasing for a human to
// re-read, since no regex can prove a prompt is or isn't mental arithmetic.
const ARITHMETIC_UNIT_WORDS =
  'seconds?|minutes?|hours?|days?|weeks?|months?|years?|inch(?:es)?|feet|foot|yards?|miles?|ounces?|pounds?|grams?|kilograms?|millimet(?:re|er)s?|centimet(?:re|er)s?|met(?:re|er)s?|kilomet(?:re|er)s?';
const ARITHMETIC_PATTERN = new RegExp(
  `\\bhow many\\s+(?:${ARITHMETIC_UNIT_WORDS})\\b[\\s\\S]*\\b(?:in|per)\\b[\\s\\S]*\\d`,
  'i',
);
const arithmetic: string[] = [];
for (const q of bank.questions) {
  for (const pres of [q.presentations.metric, q.presentations.us]) {
    if (pres && ARITHMETIC_PATTERN.test(pres.prompt)) arithmetic.push(`${q.id}: "${pres.prompt}"`);
  }
}
console.log(
  `\n  ${check(arithmetic.length === 0, `prompts a player can just multiply out: ${arithmetic.join('; ')}`)}  mental-arithmetic guard`,
);

// 1. Decade coverage of metric answers.
const metricTruths = bank.questions.map((q) => ({
  id: q.id,
  value: bank.answers.get(q.id)?.truths.metric.value ?? Number.NaN,
}));
const byDecade = new Map<number, number>();
for (const t of metricTruths) {
  const d = Math.floor(Math.log10(t.value));
  byDecade.set(d, (byDecade.get(d) ?? 0) + 1);
}
const total = metricTruths.length;
const topDecade = Math.max(...byDecade.values());
console.log('\nAnswers by power of ten (metric):');
for (const [d, n] of [...byDecade.entries()].sort((a, b) => a[0] - b[0])) {
  console.log(`  10^${d}  ${'#'.repeat(n)} ${n}`);
}
console.log(
  `  ${check(byDecade.size >= LIMITS.minDecades, `decades covered ${byDecade.size}, need ${LIMITS.minDecades}`)}  decades covered: ${byDecade.size}`,
);
console.log(
  `  ${check(topDecade / total <= LIMITS.maxDecadeShare, `one decade holds ${pct(topDecade, total)} of answers, limit ${pct(LIMITS.maxDecadeShare, 1)}`)}  largest decade share: ${pct(topDecade, total)}`,
);

// 2. Span variety.
const spans = new Map<number, number>();
let presentations = 0;
for (const q of bank.questions) {
  for (const pres of [q.presentations.metric, q.presentations.us]) {
    if (!pres?.span) continue; // every presentation today is log scale and has a span
    spans.set(pres.span, (spans.get(pres.span) ?? 0) + 1);
    presentations++;
  }
}
const topSpan = Math.max(...spans.values());
console.log(`\nSpans in use: ${[...spans.keys()].sort((a, b) => a - b).join(', ')}`);
console.log(
  `  ${check(spans.size >= LIMITS.minSpans, `${spans.size} spans in use, need ${LIMITS.minSpans}`)}  distinct spans: ${spans.size}`,
);
console.log(
  `  ${check(topSpan / presentations <= LIMITS.maxSpanShare, `one span holds ${pct(topSpan, presentations)}, limit ${pct(LIMITS.maxSpanShare, 1)}`)}  largest span share: ${pct(topSpan, presentations)}`,
);

// 3. Near-duplicate answers.
const sorted = metricTruths.map((t) => ({ ...t, log: Math.log10(t.value) })).sort((a, b) => a.log - b.log);
const dupes: string[] = [];
for (let i = 1; i < sorted.length; i++) {
  const a = sorted[i - 1];
  const b = sorted[i];
  if (a && b && b.log - a.log < LIMITS.minGapDecades) dupes.push(`${a.id} / ${b.id}`);
}
console.log(
  `  ${check(dupes.length === 0, `near-duplicate answers: ${dupes.join('; ')}`)}  near-duplicate answers: ${dupes.length}`,
);

// 4. Placement: where answers land on their rulers across many puzzles.
const deciles = new Array<number>(10).fill(0);
const distances: number[] = [];
let placedCount = 0;
const reach: string[] = [];
for (const q of bank.questions) {
  for (const system of ['metric', 'us'] as const) {
    const truth = bank.answers.get(q.id)?.truths[system]?.value;
    if (!truth || !q.presentations[system]) continue;
    const positions: number[] = [];
    for (let i = 0; i < SEEDS; i++) {
      const ref = { mode: 'practice' as const, key: `check${i}` };
      const r = placedRuler(bank, ref, q.id, system);
      const p = toPosition(truth, r);
      positions.push(p);
      deciles[Math.min(9, Math.floor(p * 10))] = (deciles[Math.min(9, Math.floor(p * 10))] ?? 0) + 1;
      distances.push(Math.abs(p - 0.5) * Math.log10(r.max / r.min));
      placedCount++;
    }
    const spread = Math.max(...positions) - Math.min(...positions);
    if (spread < LIMITS.minPositionReach * (band.maxFraction - band.minFraction)) {
      reach.push(`${q.id}/${system} (${spread.toFixed(2)})`);
    }
  }
}
console.log('\nWhere placed answers land on the ruler (tenths of its width):');
console.log(`  ${deciles.map((n) => pct(n, placedCount).padStart(6)).join('')}`);
// The outermost tenths are only partly reachable: the band starts at minFraction, so they are checked loosely.
for (let i = 1; i < 9; i++) {
  const share = (deciles[i] ?? 0) / placedCount;
  if (share < LIMITS.minDecileShare) failures.push(`tenth ${i + 1} of the ruler gets ${pct(share, 1)} of answers`);
}
const sortedDist = distances.sort((a, b) => a - b);
const within1 = distances.filter((d) => d <= 1).length / distances.length;
console.log(
  `  ${check(reach.length === 0, `questions with little placement variety: ${reach.join(', ')}`)}  placement variety per question`,
);
console.log(
  `  distance from ruler centre: median ${sortedDist[Math.floor(sortedDist.length / 2)]?.toFixed(2)} decades, ` +
    `90th percentile ${sortedDist[Math.floor(sortedDist.length * 0.9)]?.toFixed(2)}, within one decade ${pct(within1, 1)}`,
);

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('\nAll variety checks pass.');
