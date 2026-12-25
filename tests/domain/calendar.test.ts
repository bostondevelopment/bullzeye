import { describe, expect, it } from 'vitest';
import {
  type Calendar,
  dailyIds,
  daysLeft,
  extendCalendar,
  practiceIds,
  practiceSeed,
  unscheduled,
} from '../../src/domain/calendar';
import { shiftKey } from '../../src/domain/dates';
import { loadBank } from '../../src/server/bank';

const bank = loadBank();
const { calendar, questions } = bank;
const days = Object.keys(calendar.days).sort();
const FIRST = days[0] as string;
const LAST = days.at(-1) as string;
const family = (id: string) => bank.byId.get(id)?.category?.split('.')[0];

describe('the shipped calendar', () => {
  it('never repeats a question after its first day', () => {
    const fresh = days.slice(1).flatMap((day) => calendar.days[day] ?? []);
    expect(new Set(fresh).size).toBe(fresh.length);
    const before = new Set([...calendar.alreadyAsked, ...(calendar.days[FIRST] ?? [])]);
    expect(fresh.filter((id) => before.has(id))).toEqual([]);
  });

  it('never puts two questions from one family on a fresh day', () => {
    for (const day of days.slice(1)) expect(new Set((calendar.days[day] ?? []).map(family)).size, day).toBe(5);
  });

  it('keeps launch week as it was played', () => {
    expect(dailyIds(calendar, questions, '2026-12-24', 5)).toEqual([
      'mtnannapurnai',
      'moon',
      'teeth',
      'grammybeyonce',
      'nbacapunitedcenter',
    ]);
  });
});

describe('dailyIds after the calendar ends', () => {
  it('replays the oldest days first, one whole day at a time', () => {
    days.forEach((day, i) => {
      const key = shiftKey(LAST, i + 1);
      if (calendar.holidays[key]) return;
      const replay = dailyIds(calendar, questions, key, 5);
      expect([...replay].sort()).toEqual([...(calendar.days[day] ?? [])].sort());
    });
  });

  it('does not change a replayed day when later days are scheduled', () => {
    const gap = shiftKey(LAST, 1);
    const later: Calendar = { ...calendar, days: { ...calendar.days, [shiftKey(LAST, 2)]: ['a', 'b', 'c', 'd', 'e'] } };
    expect(dailyIds(later, questions, gap, 5)).toEqual(dailyIds(calendar, questions, gap, 5));
  });
});

describe('holidays', () => {
  const holidays = Object.entries(calendar.holidays);

  it('asks its questions on every holiday, scheduled or replayed, one family each', () => {
    for (const [date, ids] of holidays) {
      const asked = dailyIds(calendar, questions, date, 5);
      expect(asked, date).toEqual(expect.arrayContaining(ids));
      expect(new Set(asked.map(family)).size, date).toBe(5);
    }
  });

  it('puts them on the day when the calendar is extended, and nowhere else', () => {
    const bankOf = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap((name) =>
      Array.from({ length: 4 }, (_, i) => ({ id: name + i, category: name })),
    );
    const held: Calendar = { alreadyAsked: [], days: {}, holidays: { '2027-01-03': ['a0', 'b0'] } };
    const added = extendCalendar(held, bankOf, '2027-01-01', 5);
    expect(added['2027-01-03']).toEqual(expect.arrayContaining(['a0', 'b0']));
    for (const [day, ids] of Object.entries(added)) {
      expect(new Set(ids.map((id) => id[0])).size, day).toBe(5);
      if (day !== '2027-01-03') expect(ids.filter((id) => id === 'a0' || id === 'b0')).toEqual([]);
    }
  });
});

describe('practiceIds', () => {
  it('only uses questions from days before the one in the seed', () => {
    const today = days[3] as string;
    const asked = new Set([...calendar.alreadyAsked, ...days.slice(0, 3).flatMap((day) => calendar.days[day] ?? [])]);
    for (let i = 0; i < 300; i++) {
      const ids = practiceIds(calendar, questions, practiceSeed(today, `seed${i}`), 5);
      expect(new Set(ids).size).toBe(5);
      expect(ids.filter((id) => !asked.has(id))).toEqual([]);
    }
  });

  it("leaves out today's questions even if they ran before", () => {
    const today = new Set(calendar.days[FIRST]);
    for (let i = 0; i < 300; i++) {
      const ids = practiceIds(calendar, questions, practiceSeed(FIRST, `seed${i}`), 5);
      expect(ids.filter((id) => today.has(id))).toEqual([]);
    }
  });

  it('gives a seed with no date questions asked before the calendar', () => {
    for (const id of practiceIds(calendar, questions, 'abcd1234', 5)) expect(calendar.alreadyAsked).toContain(id);
  });
});

describe('extendCalendar', () => {
  const make = (sizes: Record<string, number>) =>
    Object.entries(sizes).flatMap(([name, n]) =>
      Array.from({ length: n }, (_, i) => ({ id: name + i, category: name })),
    );
  const empty: Calendar = { alreadyAsked: [], days: {} };

  it('schedules every question it can, with no repeats and no shared family', () => {
    const bankOf = make({ a: 10, b: 10, c: 9, d: 8, e: 5, f: 4, g: 4 });
    const added = Object.values(extendCalendar(empty, bankOf, '2027-01-01', 5));
    expect(added).toHaveLength(10);
    expect(new Set(added.flat()).size).toBe(50);
    for (const ids of added) expect(new Set(ids.map((id) => id[0])).size).toBe(5);
  });

  it('leaves out what cannot make a varied day', () => {
    const bankOf = make({ a: 40, b: 2, c: 2, d: 2, e: 2 });
    const days = extendCalendar(empty, bankOf, '2027-01-01', 5);
    expect(Object.keys(days)).toEqual(['2027-01-02', '2027-01-03']);
    expect(unscheduled({ ...empty, days }, bankOf)).toHaveLength(38);
  });

  it('adds after the last day, or after today once the calendar has run out', () => {
    const bankOf = [...questions, ...make({ v: 1, w: 1, x: 1, y: 1, z: 1 })];
    expect(Object.keys(extendCalendar(calendar, bankOf, FIRST, 5))[0]).toBe(shiftKey(LAST, 1));
    const late = shiftKey(LAST, 9);
    expect(Object.keys(extendCalendar(calendar, bankOf, late, 5))[0]).toBe(shiftKey(late, 1));
  });
});

describe('daysLeft', () => {
  it('counts only the days after today', () => {
    expect(daysLeft(calendar, FIRST)).toBe(days.length - 1);
    expect(daysLeft(calendar, LAST)).toBe(0);
  });
});
