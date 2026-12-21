import type { Theme } from './rigData';

/** The animation code and its art are a separate download, fetched while the player is answering. */
export type ShotModule = typeof import('./scene');

const ready = new Map<Theme, ShotModule>();

/** Starts (or joins) the download for a theme. Rejects if anything is missing; a later call tries again. */
export async function loadShot(theme: Theme): Promise<ShotModule> {
  const hit = ready.get(theme);
  if (hit) return hit;
  const mod = await import('./scene');
  await mod.loadArt(theme);
  ready.set(theme, mod);
  return mod;
}

/** The module, if this theme can be drawn right now. */
export const shotIfReady = (theme: Theme): ShotModule | undefined => ready.get(theme);
