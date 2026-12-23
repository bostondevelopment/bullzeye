import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import {
  COUNTDOWN,
  type CountdownConfig,
  type CountdownState,
  sandFill,
  secondsLeft,
  stateFor,
} from '../../domain/countdown';

export interface Countdown {
  /** Whole seconds on the plaque. */
  seconds: number;
  /** Which laurels are showing. */
  state: CountdownState;
  /** True while the clock is actually moving. */
  running: boolean;
  /** The whole question's time, in ms. */
  totalMs: number;
  /**
   * How long this question has been open, in ms, read fresh from the same deadline the plaque uses.
   *
   * A function rather than a value: anything that wants it is already drawing every frame, and
   * putting a number that changes sixty times a second into the tree would re-render the game.
   */
  elapsedMs(): number;
  /**
   * Attach to the emblem. The hook writes `--sand` (0 to 1) on it every frame, so the sand moves
   * smoothly without re-rendering the tree thirty times a second.
   */
  ref: (node: HTMLElement | null) => void;
}

export interface CountdownOptions {
  /**
   * Changes when a new question is open. The clock resets to the top whenever it changes, so a
   * question that follows quickly on the last one still gets its full time.
   */
  key: string | number;
  /** The clock runs only while this is true: not during the shot, the reveal or the results. */
  running: boolean;
  /** Called once, when the clock reaches zero. Never called twice for one question. */
  onExpire(): void;
  config?: CountdownConfig;
  /**
   * How much of this question's time was already spent before now -- a resumed question's real
   * elapsed time, so picking it back up never hands back time that already passed. 0 for a fresh one.
   */
  initialElapsedMs?: number;
}

/**
 * A countdown measured against a deadline rather than by counting ticks.
 *
 * Every reading is `deadline - now` taken fresh from `performance.now()`, a clock that only moves
 * forward and that changing the system clock cannot shift. Frames are only how often that reading is
 * taken: if the tab goes to the background, if frames are throttled, or if the device sleeps, the
 * reading on the way back is still the true time left, so hiding the tab buys the player nothing.
 *
 * Expiry is armed with a timer set to the deadline as well as checked each frame, because a
 * background tab gets no frames; whichever arrives first wins, and a guard lets only one of them fire.
 */
export function useCountdown(options: CountdownOptions): Countdown {
  const config = options.config ?? COUNTDOWN;
  const { key, running } = options;
  const total = config.durationMs;
  const initialElapsed = Math.min(total, Math.max(0, options.initialElapsedMs ?? 0));

  const [seconds, setSeconds] = useState(() => secondsLeft(total - initialElapsed));
  const node = useRef<HTMLElement | null>(null);
  const fired = useRef(false);
  /** The running clock's deadline, so anything outside the hook can read the same one. */
  const deadline = useRef<number | null>(null);
  // Read through a ref so a fresh callback on every render never restarts the clock.
  const expire = useRef(options.onExpire);
  expire.current = options.onExpire;

  const ref = useCallback((n: HTMLElement | null) => {
    node.current = n;
  }, []);

  // A new question puts the clock back to the top. Finishing one leaves it where it stopped, so a
  // question that ran out still reads 0:00 while the arrow is in the air.
  useEffect(() => {
    fired.current = false;
    deadline.current = null;
    setSeconds(secondsLeft(total - initialElapsed));
    node.current?.style.setProperty('--sand', String(sandFill(initialElapsed, config)));
  }, [key, total, config, initialElapsed]);

  useEffect(() => {
    if (!running) return;

    // A fresh run means a fresh deadline: if a submission failed and the question is open again, the
    // clock can reach zero a second time. A resumed question starts this same deadline short by
    // however much of it had already really passed, so refreshing the page can't buy more time.
    fired.current = false;
    const end = performance.now() + (total - initialElapsed);
    deadline.current = end;
    let frame = 0;
    let alarm: ReturnType<typeof setTimeout> | undefined;
    let done = false;

    const finish = () => {
      if (done || fired.current) return;
      done = true;
      fired.current = true;
      setSeconds(0);
      node.current?.style.setProperty('--sand', String(sandFill(total, config)));
      expire.current();
    };

    const read = () => {
      const left = end - performance.now();
      node.current?.style.setProperty('--sand', String(sandFill(total - left, config)));
      setSeconds(secondsLeft(left));
      if (left <= 0) finish();
    };

    const tick = () => {
      read();
      if (!done) frame = requestAnimationFrame(tick);
    };

    // The alarm covers a hidden tab, where no frames arrive. It is re-armed whenever the page comes
    // back, because a background timer may have been throttled well past its time.
    const arm = () => {
      clearTimeout(alarm);
      if (done) return;
      alarm = setTimeout(finish, Math.max(0, end - performance.now()));
    };

    const recheck = () => {
      read();
      if (!document.hidden) arm();
    };

    frame = requestAnimationFrame(tick);
    arm();
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', recheck);
    window.addEventListener('pageshow', recheck);

    return () => {
      done = true;
      deadline.current = null;
      cancelAnimationFrame(frame);
      clearTimeout(alarm);
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('focus', recheck);
      window.removeEventListener('pageshow', recheck);
    };
  }, [key, running, total, initialElapsed]);

  const elapsedMs = useCallback(() => {
    const end = deadline.current;
    if (end === null) return 0;
    return Math.min(total, Math.max(0, total - (end - performance.now())));
  }, [total]);

  return {
    seconds,
    state: running || fired.current ? stateFor(seconds, config) : 'normal',
    running,
    totalMs: total,
    elapsedMs,
    ref,
  };
}
