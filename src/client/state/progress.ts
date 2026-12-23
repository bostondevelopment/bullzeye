import { z } from 'zod';
import { type GuessReceipt, GuessReceiptSchema } from '../../contracts/api';
import type { UnitSystem } from '../../contracts/banks';
import { shiftKey } from '../../domain/dates';

/** Progress kept in this browser. Replace with server-side accounts when the API has them. */
export interface Stats {
  streak: number;
  best: number;
  played: number;
  last: string;
}

/** A question opened but not yet answered: a mark left the moment it's shown, so a reload can find it again. */
export interface PendingQuestion {
  questionId: string;
  questionIndex: number;
  /** Wall-clock ms (Date.now()) when it opened -- the only clock that survives a reload. */
  startedAt: number;
}

export interface DayProgress {
  receipts: GuessReceipt[];
  completed: boolean;
  pending?: PendingQuestion | null;
}

export interface ProgressStore {
  schemaVersion: 2;
  stats: Stats;
  days: Record<string, DayProgress>;
}

export const PROGRESS_KEY = 'bullzeye:progress:v2';
const UNITS_KEY = 'bullzeye:units:v1';
const CURRENT_VERSION = 2;

const StatsSchema = z.object({ streak: z.number(), best: z.number(), played: z.number(), last: z.string() });
const PendingSchema = z.object({ questionId: z.string(), questionIndex: z.number(), startedAt: z.number() });
const StoreSchema = z.object({
  schemaVersion: z.literal(CURRENT_VERSION),
  stats: StatsSchema,
  days: z.record(
    z.string(),
    z.object({
      receipts: z.array(GuessReceiptSchema),
      completed: z.boolean(),
      pending: PendingSchema.nullable().default(null),
    }),
  ),
});

/**
 * Reshapes a parsed older store into the next schemaVersion, keyed by the version it upgrades FROM.
 * Add an entry here (and bump CURRENT_VERSION) on the next incompatible change, instead of letting
 * loadProgress silently wipe every player's streak because the shape no longer matches.
 */
const migrations: Record<number, (prev: unknown) => unknown> = {};

/** Walks `data` forward through `migrations` until it reaches CURRENT_VERSION, or stalls on a version with no entry. */
function migrate(data: unknown): unknown {
  let version = (data as { schemaVersion?: unknown })?.schemaVersion;
  while (typeof version === 'number' && version < CURRENT_VERSION) {
    const step = migrations[version];
    if (!step) break;
    data = step(data);
    version = (data as { schemaVersion?: unknown })?.schemaVersion;
  }
  return data;
}

export const emptyProgress = (): ProgressStore => ({
  schemaVersion: CURRENT_VERSION,
  stats: { streak: 0, best: 0, played: 0, last: '' },
  days: {},
});

/** Storage can be unavailable (private mode). The game still plays; nothing is kept. */
export function loadProgress(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): ProgressStore {
  try {
    const raw = storage?.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = StoreSchema.safeParse(migrate(JSON.parse(raw)));
      if (parsed.success) return parsed.data;
    }
  } catch {
    /* ignore */
  }
  return emptyProgress();
}

export function saveProgress(
  store: ProgressStore,
  storage: Pick<Storage, 'setItem'> | undefined = safeStorage(),
): void {
  try {
    storage?.setItem(PROGRESS_KEY, JSON.stringify(store));
  } catch {
    /* ignore */
  }
}

export function loadSystem(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): UnitSystem {
  try {
    const v = storage?.getItem(UNITS_KEY);
    if (v === 'metric' || v === 'us') return v;
  } catch {
    /* ignore */
  }
  return 'us';
}

export function saveSystem(system: UnitSystem, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(UNITS_KEY, system);
  } catch {
    /* ignore */
  }
}

/** Streak shows only if the last completion was today or yesterday. */
export function liveStreak(store: ProgressStore, today: string): number {
  const last = store.stats.last;
  return last === today || last === shiftKey(today, -1) ? store.stats.streak : 0;
}

/** Records a finished daily puzzle. Call once per date, when it first completes. */
export function recordCompletion(store: ProgressStore, date: string, total: number): ProgressStore {
  const s = { ...store.stats };
  s.streak = s.last === shiftKey(date, -1) ? s.streak + 1 : s.last === date ? s.streak : 1;
  s.last = date;
  s.best = Math.max(s.best, total);
  s.played += 1;
  return { ...store, stats: s };
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
