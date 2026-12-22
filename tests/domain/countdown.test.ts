import { describe, expect, it } from 'vitest';
import {
  COUNTDOWN,
  type CountdownConfig,
  clockInWords,
  formatClock,
  isAnnounced,
  sandFill,
  secondsLeft,
  stateFor,
} from '../../src/domain/countdown';

describe('the countdown is set in one place', () => {
  it('runs for thirty seconds, warns at ten and turns urgent at five', () => {
    expect(COUNTDOWN).toEqual({ durationMs: 30_000, warningSeconds: 10, urgentSeconds: 5 });
  });

  it('warns before it is urgent, and both fit inside the question', () => {
    expect(COUNTDOWN.urgentSeconds).toBeLessThan(COUNTDOWN.warningSeconds);
    expect(COUNTDOWN.warningSeconds * 1000).toBeLessThan(COUNTDOWN.durationMs);
  });
});

describe('secondsLeft', () => {
  it('shows the full time for the whole first second', () => {
    expect(secondsLeft(30_000)).toBe(30);
    expect(secondsLeft(29_999)).toBe(30);
    expect(secondsLeft(29_001)).toBe(30);
  });

  it('steps down a second at a time', () => {
    expect(secondsLeft(29_000)).toBe(29);
    expect(secondsLeft(1)).toBe(1);
  });

  it('only reaches zero when the time is gone, and never goes past it', () => {
    expect(secondsLeft(0)).toBe(0);
    expect(secondsLeft(-1)).toBe(0);
    expect(secondsLeft(-60_000)).toBe(0);
  });
});

describe('stateFor', () => {
  it('is normal from thirty down to eleven', () => {
    for (const s of [30, 20, 12, 11]) expect(stateFor(s)).toBe('normal');
  });

  it('is amber from ten down to six', () => {
    for (const s of [10, 8, 6]) expect(stateFor(s)).toBe('warning');
  });

  it('is red from five down to one', () => {
    for (const s of [5, 3, 1]) expect(stateFor(s)).toBe('urgent');
  });

  it('is expired only at zero', () => {
    expect(stateFor(0)).toBe('expired');
    expect(stateFor(-5)).toBe('expired');
  });

  it('follows a different configuration when one is given', () => {
    const quick: CountdownConfig = { durationMs: 10_000, warningSeconds: 6, urgentSeconds: 2 };
    expect(stateFor(7, quick)).toBe('normal');
    expect(stateFor(6, quick)).toBe('warning');
    expect(stateFor(2, quick)).toBe('urgent');
  });

  it('never disagrees with the digits on the plaque', () => {
    // Every reading the player can see, in order: the state changes only where the spec says it does.
    const seen = Array.from({ length: 31 }, (_, s) => stateFor(s));
    expect(seen.filter((s) => s === 'expired')).toHaveLength(1);
    expect(seen.filter((s) => s === 'urgent')).toHaveLength(5);
    expect(seen.filter((s) => s === 'warning')).toHaveLength(5);
    expect(seen.filter((s) => s === 'normal')).toHaveLength(20);
  });
});

describe('formatClock', () => {
  it('writes the clock as the plaque paints it', () => {
    expect(formatClock(30)).toBe('0:30');
    expect(formatClock(10)).toBe('0:10');
    expect(formatClock(5)).toBe('0:05');
    expect(formatClock(0)).toBe('0:00');
  });

  it('carries into minutes, so a longer question still reads', () => {
    expect(formatClock(60)).toBe('1:00');
    expect(formatClock(95)).toBe('1:35');
  });

  it('never shows a negative clock', () => {
    expect(formatClock(-3)).toBe('0:00');
  });
});

describe('clockInWords', () => {
  it('counts in whole seconds, singular at one', () => {
    expect(clockInWords(30)).toBe('30 seconds left');
    expect(clockInWords(1)).toBe('1 second left');
  });

  it('says the time is gone rather than counting zero', () => {
    expect(clockInWords(0)).toBe('Out of time');
  });
});

describe('sandFill', () => {
  it('starts with a pile already in the glass, so it never looks empty', () => {
    expect(sandFill(0)).toBeGreaterThan(0.1);
    expect(sandFill(0)).toBeLessThan(0.35);
  });

  it('fills the glass exactly as the time runs out', () => {
    expect(sandFill(COUNTDOWN.durationMs)).toBeCloseTo(1);
  });

  it('only ever rises', () => {
    let last = -1;
    for (let ms = 0; ms <= COUNTDOWN.durationMs; ms += 500) {
      const fill = sandFill(ms);
      expect(fill).toBeGreaterThan(last);
      last = fill;
    }
  });

  it('stays inside the glass however late the reading is', () => {
    expect(sandFill(-5_000)).toBe(sandFill(0));
    expect(sandFill(COUNTDOWN.durationMs * 4)).toBe(1);
  });
});

describe('isAnnounced', () => {
  it('speaks at the two thresholds and at the end', () => {
    expect(isAnnounced(10)).toBe(true);
    expect(isAnnounced(5)).toBe(true);
    expect(isAnnounced(0)).toBe(true);
  });

  it('stays quiet the rest of the time, so it never talks over the question', () => {
    for (const s of [30, 20, 11, 9, 6, 4, 1]) expect(isAnnounced(s)).toBe(false);
  });
});
