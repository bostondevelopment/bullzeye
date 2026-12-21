import type { Store } from './types';
import { emptyStore } from './game/state';

const KEY = 'halflife:v1';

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
