/**
 * The countdown's rules, with no clock and no DOM in them, so they can be read and tested on their own.
 *
 * The timer exists to keep a question an estimate rather than a lookup. It is pressure, not scoring:
 * nothing here feeds the score, the crowd bonus, the rings or the streak.
 */

export interface CountdownConfig {
  /** How long a question is open, in milliseconds. */
  durationMs: number;
  /** At or below this many whole seconds left, the laurels turn amber. */
  warningSeconds: number;
  /** At or below this many whole seconds left, they turn red and the emblem pulses. */
  urgentSeconds: number;
}

/**
 * The one place the countdown is set. 30 seconds matches the approved screenshot: long enough to read a
 * question and move the slider, short enough that looking the answer up is not worth it.
 */
export const COUNTDOWN: CountdownConfig = {
  durationMs: 30_000,
  warningSeconds: 10,
  urgentSeconds: 5,
};

/** Normal while there is room, then amber, then red, then out of time. */
export type CountdownState = 'normal' | 'warning' | 'urgent' | 'expired';

/** Whole seconds still on the clock. 30 shows for the whole first second; 0 means the time is gone. */
export function secondsLeft(remainingMs: number): number {
  return Math.max(0, Math.ceil(remainingMs / 1000));
}

/** The state the emblem shows. Keyed off the digits, so the colour never disagrees with the number. */
export function stateFor(seconds: number, config: CountdownConfig = COUNTDOWN): CountdownState {
  if (seconds <= 0) return 'expired';
  if (seconds <= config.urgentSeconds) return 'urgent';
  if (seconds <= config.warningSeconds) return 'warning';
  return 'normal';
}

/** The clock as it is painted on the plaque: minutes, a colon, two digits. */
export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** The same clock in words, for a screen reader. */
export function clockInWords(seconds: number): string {
  if (seconds <= 0) return 'Out of time';
  return `${seconds} ${seconds === 1 ? 'second' : 'seconds'} left`;
}

/**
 * How full the lower chamber is, 0 to 1. The sand runs down as the question does, so a full glass
 * means the time is spent.
 *
 * The glass starts with a pile already in it rather than bare. An empty bell is only an outline, and
 * at 160 pixels an outline reads as a ramp rather than as glass; a pile that is clearly there and
 * clearly growing is both prettier and easier to read at a glance.
 */
const STARTING_PILE = 0.22;

export function sandFill(elapsedMs: number, config: CountdownConfig = COUNTDOWN): number {
  const t = Math.min(1, Math.max(0, elapsedMs / config.durationMs));
  return STARTING_PILE + (1 - STARTING_PILE) * t;
}

/**
 * The seconds a screen reader is told about: the two thresholds and the end. Announcing every second
 * would talk over the question.
 */
export function isAnnounced(seconds: number, config: CountdownConfig = COUNTDOWN): boolean {
  return seconds === config.warningSeconds || seconds === config.urgentSeconds || seconds === 0;
}
