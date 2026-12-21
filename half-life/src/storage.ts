import type { Store, Sys } from './types';
import { emptyStore } from './game/state';

const KEY = 'halflife:v1';
const UNITS_KEY = 'halflife:units';

/** The units the player last chose. Defaults to US. */
export function loadSys(): Sys {
  try {
    const v = localStorage.getItem(UNITS_KEY);
    if (v === 'metric' || v === 'us') return v;
  } catch { /* storage unavailable */ }
  return 'us';
}

export function saveSys(sys: Sys): void {
  try { localStorage.setItem(UNITS_KEY, sys); } catch { /* ignore */ }
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && o.stats && o.days) return o as Store;
    }
  } catch { /* storage unavailable: play in memory */ }
  return emptyStore();
}

export function saveStore(store: Store): void {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* ignore */ }
}
