/**
 * How a scene fills a stage of any shape. Kept apart from the rig data so the page can size the stage before the scene's
 * code and art arrive.
 */

/** Where the calibrated rig puts the board's centre; the scene passes the real value. */
const BOARD_X = 292;

/** The widest scene drawn, in stage units. Past CORE_WIDTH the extra width is more scenery at the sides. */
export const MAX_WIDTH = 960;
export const MIN_WIDTH = 400;
/** Bully and the target are farthest apart in a scene this wide. */
const CORE_WIDTH = 800;

/**
 * Where things go in a scene `w` stage units wide (400 is the original composition, and the visible height is always 302).
 * The character keeps his calibrated place and size; the scene's left edge moves so he sits about a fifth of the way in.
 * The target, its stand and the bird slide right by `shift`, so the arrow crosses more of the world on wide screens.
 * The scenery is scaled up to cover the width (never stretched), about the ground line.
 */
export interface SceneLayout {
  w: number;
  x0: number;
  shift: number;
  env: { x: number; y: number; scale: number };
  /** 0 for the original composition, 1 at the widest. Used to lengthen the flight a little. */
  spread: number;
}
export function layoutFor(width: number, boardX = BOARD_X): SceneLayout {
  const w = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));
  const core = Math.min(w, CORE_WIDTH);
  const spread = (core - MIN_WIDTH) / (CORE_WIDTH - MIN_WIDTH);
  const fBully = 0.175 + 0.035 * spread; // where x = 70 (his chest) sits, as a share of the width
  const fTarget = 0.73 + 0.05 * spread; // where the board's centre sits
  const coreX0 = 70 - fBully * core;
  const shift = coreX0 + fTarget * core - boardX;
  const x0 = coreX0 - (w - core) / 2;
  const scale = w / MIN_WIDTH;
  const groundY = 285;
  return { w, x0, shift, spread, env: { x: x0, y: groundY * (1 - scale), scale } };
}
