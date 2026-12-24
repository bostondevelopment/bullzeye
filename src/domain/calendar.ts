import { shiftKey } from './dates';
import { pickIds, pickVaried } from './pick';
import { rngFor } from './rng';

/** Which questions run on which day. See CalendarSchema for the file. */
export interface Calendar {
  /** Questions asked before `days` begins, so they are never scheduled again. */
  alreadyAsked: readonly string[];
  /** Date key to that day's question ids, in order. */
  days: Readonly<Record<string, readonly string[]>>;
}

interface Categorised {
  id: string;
  category?: string | undefined;
}

const familyOf = (q: Categorised) => q.category?.split('.')[0] ?? q.id;

/**
 * The daily puzzle's questions. A scheduled day is read straight from the calendar. A day with no entry after the
 * calendar begins means the questions ran out: it replays the days before it, oldest first, in a new order. It looks
 * only at earlier days, so scheduling later ones never changes it. Days before the calendar are dealt from the bank.
 */
export function dailyIds(calendar: Calendar, questions: readonly Categorised[], key: string, n: number): string[] {
  const scheduled = calendar.days[key];
  if (scheduled) return [...scheduled];
  const earlier = Object.keys(calendar.days)
    .filter((day) => day < key)
    .sort();
  const last = earlier.at(-1);
  if (!last) return pickVaried(questions, key, n);
  const missed = daysBetween(last, key) - 1;
  return pickIds(calendar.days[earlier[missed % earlier.length] as string] ?? [], key, n);
}

/**
 * A practice puzzle's questions: only ones that have already run, so practice never spoils a coming day.
 * The seed starts with the player's date as YYYYMMDD. A seed with no date draws on `alreadyAsked` alone.
 */
export function practiceIds(calendar: Calendar, questions: readonly Categorised[], seed: string, n: number): string[] {
  const date = /^(\d{4})(\d{2})(\d{2})[a-z0-9]{4,}$/.exec(seed);
  const today = date ? `${date[1]}-${date[2]}-${date[3]}` : '';
  const asked = new Set(calendar.alreadyAsked);
  for (const [day, ids] of Object.entries(calendar.days)) if (day < today) for (const id of ids) asked.add(id);
  for (const id of calendar.days[today] ?? []) asked.delete(id);
  return pickVaried(
    questions.filter((q) => asked.has(q.id)),
    seed,
    n,
  );
}

export const practiceSeed = (today: string, random: string) => today.replaceAll('-', '') + random;

/** Questions the calendar has never used. */
export function unscheduled<Q extends Categorised>(calendar: Calendar, questions: readonly Q[]): Q[] {
  const used = new Set([...calendar.alreadyAsked, ...Object.values(calendar.days).flat()]);
  return questions.filter((q) => !used.has(q.id));
}

/** Scheduled days after `today`. */
export const daysLeft = (calendar: Calendar, today: string) =>
  Object.keys(calendar.days).filter((day) => day > today).length;

/**
 * Adds as many days as the unused questions allow, each with `n` questions from `n` different families. Existing days
 * are never touched. New days follow the last one, or start tomorrow if the calendar has already run out, since
 * today's replay may have been played. Questions that cannot make a varied day wait for the next batch.
 */
export function extendCalendar(
  calendar: Calendar,
  questions: readonly Categorised[],
  today: string,
  n: number,
): Record<string, string[]> {
  const byFamily = new Map<string, string[]>();
  for (const q of unscheduled(calendar, questions))
    byFamily.set(familyOf(q), [...(byFamily.get(familyOf(q)) ?? []), q.id]);

  const last = Object.keys(calendar.days).sort().at(-1) ?? today;
  let day = shiftKey(last > today ? last : today, 1);
  const added: Record<string, string[]> = {};

  for (let left = varietyDays(byFamily, n); left > 0; left--) {
    const r = rngFor(`calendar|${day}`);
    // A family with a question for every remaining day must appear today, or the last day comes up short.
    // The others are drawn in proportion to what they have left.
    const families = [...byFamily]
      .filter(([, ids]) => ids.length > 0)
      .map(([family, ids]) => ({ family, rank: ids.length >= left ? 2 + r() : r() ** (1 / ids.length) }))
      .sort((a, b) => b.rank - a.rank)
      .slice(0, n);
    const picked = families.map(({ family }) => {
      const ids = byFamily.get(family) as string[];
      return ids.splice(Math.floor(r() * ids.length), 1)[0] as string;
    });
    added[day] = pickIds(picked, day, n);
    day = shiftKey(day, 1);
  }
  return added;
}

/** The most days that can each take `n` different families: a family helps at most once a day. */
function varietyDays(byFamily: ReadonlyMap<string, readonly string[]>, n: number): number {
  const sizes = [...byFamily.values()].map((ids) => ids.length);
  let days = 0;
  while (sizes.reduce((sum, size) => sum + Math.min(size, days + 1), 0) >= n * (days + 1)) days++;
  return days;
}

function daysBetween(from: string, to: string): number {
  const utc = (key: string) => Date.parse(`${key}T00:00:00Z`);
  return Math.round((utc(to) - utc(from)) / 864e5);
}
