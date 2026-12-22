import { useEffect, useState } from 'preact/hooks';
import { COUNTDOWN, type CountdownState, formatClock, sandFill, stateFor } from '../../domain/countdown';
import { LaurelTimer } from '../components/LaurelTimer';

/**
 * The countdown's QA page, at #timer-qa.
 *
 * Every state at once, at the sizes the game uses, plus a live run so the sand, the stream and the
 * pulse can be watched without playing five questions. The game itself never renders this.
 */

const MARKS = [30, 20, 11, 10, 8, 6, 5, 3, 1, 0];

export function TimerQaScreen() {
  return (
    <div class="timer-qa">
      <header>
        <h1>Laurel countdown — QA</h1>
        <p>
          {COUNTDOWN.durationMs / 1000}s per question · amber at {COUNTDOWN.warningSeconds}s · red at{' '}
          {COUNTDOWN.urgentSeconds}s. Set the theme with <code>?theme=dark</code> on the main page.
        </p>
      </header>

      <section>
        <h2>Live run</h2>
        <LiveRun />
      </section>

      <section>
        <h2>Every second that changes the emblem — desktop, 160px</h2>
        <div class="qa-row">
          {MARKS.map((s) => (
            <Frozen key={s} seconds={s} width={160} />
          ))}
        </div>
      </section>

      <section>
        <h2>Mobile, 100px</h2>
        <div class="qa-row">
          {MARKS.map((s) => (
            <Frozen key={s} seconds={s} width={100} />
          ))}
        </div>
      </section>

      <section>
        <h2>Large, for reading the artwork</h2>
        <div class="qa-row">
          {([30, 10, 5, 0] as const).map((s) => (
            <Frozen key={s} seconds={s} width={340} />
          ))}
        </div>
      </section>

      <section>
        <h2>Without the paintings — the fallback when the art cannot load</h2>
        <div class="qa-row qa-noart">
          {([30, 10, 5] as const).map((s) => (
            <Frozen key={s} seconds={s} width={160} />
          ))}
        </div>
      </section>
    </div>
  );
}

/** One emblem held at a chosen second, with its sand set to match. */
function Frozen(props: { seconds: number; width: number }) {
  const state: CountdownState = stateFor(props.seconds);
  const fill = sandFill(COUNTDOWN.durationMs - props.seconds * 1000);
  return (
    <figure style={{ width: `${props.width}px` }}>
      <div class="qa-holder" style={`--lt-w:${props.width}px;--sand:${fill}`}>
        <LaurelTimer seconds={props.seconds} state={state} running={props.seconds > 0} innerRef={() => {}} />
      </div>
      <figcaption>
        {formatClock(props.seconds)} · {state}
      </figcaption>
    </figure>
  );
}

/** A real countdown on a loop, so the animation can be watched end to end. */
function LiveRun() {
  const [left, setLeft] = useState(COUNTDOWN.durationMs);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    let frame = 0;
    let end = performance.now() + left;
    const tick = () => {
      const remaining = end - performance.now();
      if (remaining <= -1200) end = performance.now() + COUNTDOWN.durationMs;
      setLeft(Math.max(0, remaining));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // The loop reads `left` once, on purpose: restarting it on every frame would reset the deadline.
  }, [paused]);

  const seconds = Math.max(0, Math.ceil(left / 1000));
  const fill = sandFill(COUNTDOWN.durationMs - left);
  return (
    <div class="qa-live">
      <div class="qa-holder" style={`--lt-w:220px;--sand:${fill}`}>
        <LaurelTimer seconds={seconds} state={stateFor(seconds)} running={seconds > 0} innerRef={() => {}} />
      </div>
      <button type="button" class="btn" onClick={() => setPaused((p) => !p)}>
        {paused ? 'Run' : 'Hold'}
      </button>
    </div>
  );
}
