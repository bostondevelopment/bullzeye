import { rngFor } from './rng';

export interface RulerBand {
  minFraction: number;
  maxFraction: number;
}

export interface Ruler {
  minExp: number;
  maxExp: number;
}

const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

/**
 * Places a ruler `span` decades wide around a truth. The truth lands at a seeded point between
 * `band.minFraction` and `band.maxFraction` of the width, so across questions the answers spread
 * evenly through the band and the ruler never hints where the answer sits. Same seed, same ruler.
 */
export function placeRuler(truth: number, span: number, seed: string, band: RulerBand): Ruler {
  const f = band.minFraction + (band.maxFraction - band.minFraction) * rngFor(`ruler|${seed}`)();
  const minExp = round6(Math.log10(truth) - f * span);
  return { minExp, maxExp: round6(minExp + span) };
}
