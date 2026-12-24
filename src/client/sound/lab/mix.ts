import type { Slot } from '../cues';
import { setSwap } from '../player';
import listed from './candidates.json';

/** The candidates, and the owner's picks among them. Dev server only: see `main.tsx`. */

export interface Candidate {
  id: string;
  slot: string;
  gain: number;
  title: string;
  author: string;
  url: string;
  license: string;
  sourceSeconds: number;
  status: string;
  note?: string;
  takes: { file: string; start: number; end: number; seconds: number; bytes: number }[];
}

export const CANDIDATES = listed as Candidate[];
const files = import.meta.glob<string>('./clips/*.m4a', { eager: true, query: '?url', import: 'default' });

/** `current` is what the game does now. */
export interface Pick {
  choice: 'current' | 'off' | string;
  gain?: number;
}
export type Picks = Partial<Record<Slot, Pick>>;

const KEY = 'bullzeye:sound-lab:v1';

export function loadPicks(): Picks {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Picks;
  } catch {
    return {};
  }
}

export function savePicks(picks: Picks): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(picks));
  } catch {
    // private browsing: the picks last for this visit
  }
}

export async function applyPick(slot: Slot, pick: Pick | undefined): Promise<void> {
  if (!pick || pick.choice === 'current') return setSwap(slot, null);
  const chosen = CANDIDATES.find((c) => c.id === pick.choice);
  const urls = chosen ? chosen.takes.flatMap((t) => files[`./clips/${t.file}`] ?? []) : [];
  return setSwap(slot, { urls, gain: pick.gain ?? chosen?.gain ?? 0 });
}

export async function applyPicks(picks: Picks): Promise<void> {
  await Promise.all(Object.entries(picks).map(([slot, pick]) => applyPick(slot as Slot, pick)));
}
