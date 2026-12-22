/**
 * Calibrates `halfLife` (fraction of ruler width) against the real question bank, and contrasts
 * the new normalized scoring with the old absolute-decades formula it replaces.
 *
 * Unlike the supplied `docs/bullzeye_scoring/simulate.py` (which invents a synthetic, span-blind
 * question set), this drives the actual shipped bank through the actual domain code
 * (`placeRuler`, `scale.ts`, `score.ts`), so the numbers reflect real spans and real `hard` values.
 *
 * One-off calibration tool, not wired into `npm run check`. Run with:
 *   npx tsx scripts/simulate-scoring.ts
 */

import { normal, rngFor } from '../src/domain/rng';
import { placeRuler } from '../src/domain/ruler';
import { fromPosition, type RulerBounds, toPosition } from '../src/domain/scale';
import { exactAccuracy } from '../src/domain/score';
import { loadBank } from '../src/server/bank';

const bank = loadBank();
const { truthMinFraction, truthMaxFraction, maxAccuracy } = bank.scoring.scoring;
const { crowdModel } = bank.scoring;

/** Old (pre-normalized-v2) formula: absolute log10 decades, ignoring the ruler's span entirely. */
const OLD_HALF_LIFE_DECADES = 0.2;
const oldAccuracy = (guess: number, truth: number): number => {
  const errorDecades = Math.abs(Math.log10(guess / truth));
  return maxAccuracy * 0.5 ** (errorDecades / OLD_HALF_LIFE_DECADES);
};

const NEW_HALF_LIVES = [0.1, 0.15, 0.2, 0.25, 0.3];
const SAMPLES_PER_QUESTION = 300;

interface Strategy {
  name: string;
  /** A guess in real units, given the placed ruler, the truth and a seeded rng. */
  guess: (ruler: RulerBounds, truth: number, rng: () => number) => number;
}

const strategies: Strategy[] = [
  {
    // A careless player who picks any point on the ruler with no regard for the question.
    name: 'uniform-on-ruler',
    guess: (ruler, _truth, rng) => fromPosition(rng(), ruler),
  },
  {
    // Always drags to the ruler's middle and submits without reading the question.
    name: 'always-midpoint',
    guess: (ruler) => fromPosition(0.5, ruler),
  },
  {
    // Reasons in roughly constant multiplicative (decades) terms regardless of the ruler shown —
    // the natural error shape for someone estimating an order of magnitude from general knowledge.
    name: 'informed (+/-0.15 decades)',
    guess: (_ruler, truth, rng) => truth * 10 ** (normal(rng) * 0.15),
  },
  {
    // The simulated crowd median itself (same model real puzzles use for the crowd ring/bonus),
    // at a representative `hard` of 0.3.
    name: 'crowd median (hard=0.3)',
    guess: (_ruler, truth, rng) => truth * 10 ** (normal(rng) * (crowdModel.biasBase + crowdModel.biasPerHard * 0.3)),
  },
];

interface Sample {
  span: number;
  oldAccuracy: number;
  newAccuracy: Map<number, number>;
}

/** strategy name -> samples */
const results = new Map<string, Sample[]>();
for (const s of strategies) results.set(s.name, []);

for (const q of bank.questions) {
  const pres = q.presentations.metric;
  if (pres.scale === 'linear' || pres.span === undefined) continue; // none shipped; skip defensively
  const truth = bank.answers.get(q.id)?.truths.metric.value;
  if (truth === undefined) continue;
  const span = pres.span;

  for (let i = 0; i < SAMPLES_PER_QUESTION; i++) {
    const seed = `simulate|${q.id}|${i}`;
    const { minExp, maxExp } = placeRuler(truth, span, seed, {
      minFraction: truthMinFraction,
      maxFraction: truthMaxFraction,
    });
    const ruler: RulerBounds = { scale: 'log', min: 10 ** minExp, max: 10 ** maxExp };

    for (const strategy of strategies) {
      const rng = rngFor(`${seed}|guess|${strategy.name}`);
      const guess = strategy.guess(ruler, truth, rng);
      const distance = Math.abs(toPosition(guess, ruler) - toPosition(truth, ruler));
      const newAccuracy = new Map<number, number>();
      for (const hl of NEW_HALF_LIVES) newAccuracy.set(hl, exactAccuracy(distance, { halfLife: hl, maxAccuracy }));
      results.get(strategy.name)?.push({ span, oldAccuracy: oldAccuracy(guess, truth), newAccuracy });
    }
  }
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}
function percentile(xs: number[], p: number): number {
  const s = [...xs].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[idx] ?? 0;
}
const RING_BANDS: [number, string][] = [
  [90, 'gold'],
  [80, 'red'],
  [50, 'blue'],
  [20, 'navy'],
  [10, 'white'],
  [0, 'off'],
];
function ringShares(xs: number[]): string {
  const counts = new Map<string, number>();
  for (const a of xs) counts.set(ringOf(a), (counts.get(ringOf(a)) ?? 0) + 1);
  return RING_BANDS.map(([, label]) => `${label} ${(((counts.get(label) ?? 0) / xs.length) * 100).toFixed(0)}%`).join(
    '  ',
  );
}
function ringOf(accuracy: number): string {
  return RING_BANDS.find(([min]) => accuracy >= min)?.[1] ?? 'off';
}
const fmt = (n: number) => n.toFixed(1).padStart(5);

console.log(`Real bank: ${bank.questions.length} questions, ${SAMPLES_PER_QUESTION} placements each.\n`);

console.log('=== Overall, by strategy: old (absolute 0.2 decades) vs new halfLife candidates ===\n');
for (const [name, samples] of results) {
  console.log(`-- ${name} (n=${samples.length}) --`);
  const old = samples.map((s) => s.oldAccuracy);
  console.log(
    `  old decades      mean ${fmt(mean(old))}  median ${fmt(median(old))}  p10 ${fmt(percentile(old, 10))}  p90 ${fmt(percentile(old, 90))}   ${ringShares(old)}`,
  );
  for (const hl of NEW_HALF_LIVES) {
    const xs = samples.map((s) => s.newAccuracy.get(hl) ?? 0);
    console.log(
      `  new hl=${hl.toFixed(2)}     mean ${fmt(mean(xs))}  median ${fmt(median(xs))}  p10 ${fmt(percentile(xs, 10))}  p90 ${fmt(percentile(xs, 90))}   ${ringShares(xs)}`,
    );
  }
  console.log('');
}

console.log('=== Span sensitivity: the old bug, and how halfLife=0.20 compares, by span (uniform-on-ruler) ===\n');
const uniform = results.get('uniform-on-ruler') ?? [];
const spans = [...new Set(uniform.map((s) => s.span))].sort((a, b) => a - b);
for (const span of spans) {
  const xs = uniform.filter((s) => s.span === span);
  const old = xs.map((s) => s.oldAccuracy);
  const neu = xs.map((s) => s.newAccuracy.get(0.2) ?? 0);
  console.log(
    `  span ${span} decades (n=${xs.length}): old mean ${fmt(mean(old))} median ${fmt(median(old))}   |   new(0.20) mean ${fmt(mean(neu))} median ${fmt(median(neu))}`,
  );
}

console.log('\n=== Span sensitivity: informed guesser (+/-0.15 decades), by span ===\n');
const informed = results.get('informed (+/-0.15 decades)') ?? [];
for (const span of spans) {
  const xs = informed.filter((s) => s.span === span);
  const old = xs.map((s) => s.oldAccuracy);
  const neu = xs.map((s) => s.newAccuracy.get(0.2) ?? 0);
  console.log(
    `  span ${span} decades (n=${xs.length}): old mean ${fmt(mean(old))} median ${fmt(median(old))}   |   new(0.20) mean ${fmt(mean(neu))} median ${fmt(median(neu))}`,
  );
}
