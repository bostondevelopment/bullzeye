// Arrow placement modes: accuracy (0..100) to distance from the bullseye, as a fraction of the face radius. Display only.
// Every mode is monotonic, so an arrow inside the crowd ring always means the guess beat the crowd. Scoring is never touched.
import { radiusFrac } from '../harness.js';

export const OFF = 1.6;
export const pw = (tab) => (acc) => {
  for (let i = 0; i < tab.length - 1; i++) {
    const [a0, r0] = tab[i];
    const [a1, r1] = tab[i + 1];
    if (acc <= a0 && acc >= a1) return r0 + ((r1 - r0) * (a0 - acc)) / (a0 - a1);
  }
  return OFF;
};

const PROPOSED = [[100, 0], [90, 0.22], [75, 0.44], [50, 0.68], [25, 1.0], [24, 1.15], [0, OFF]];
const edges = (E, acc) => pw([[100, 0], ...acc.map((a, i) => [a, E[i]]), [0, OFF]]);

/** `E`: painted ring edges of the art set (manifest.board.ringEdges), or undefined. */
export function ringModes(E) {
  return {
    ...(E ? {
      aligned: { label: 'Rings match the share squares', bands: [90, 80, 50, 20, 10], fn: edges(E, [90, 80, 50, 20, 10]) },
      art: { label: 'Painted rings, even bands', bands: [90, 75, 50, 25, 10], fn: edges(E, [90, 75, 50, 25, 10]) },
    } : {}),
    current: { label: 'Current game: error-based', bands: [90, 75, 50, 25, 10], fn: (acc) => Math.min(1.17, (0.2 * Math.log2(100 / Math.max(acc, 0.1))) / 0.8) },
    proposed: { label: 'Earlier proposal: accuracy bands', bands: [90, 75, 50, 25, 10], fn: pw(PROPOSED) },
    prototype: { label: 'Prototype table', bands: [90, 75, 50, 25, 10], fn: radiusFrac },
  };
}
