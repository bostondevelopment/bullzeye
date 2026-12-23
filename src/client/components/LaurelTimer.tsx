import { useEffect, useRef, useState } from 'preact/hooks';
import { type CountdownState, clockInWords, formatClock, isAnnounced } from '../../domain/countdown';
import glassArt from '../ui/art/ui_timer_glass.webp';
import normalShell from '../ui/art/ui_timer_normal.webp';
import sandArt from '../ui/art/ui_timer_sand.webp';
import urgentShell from '../ui/art/ui_timer_urgent.webp';
import warningShell from '../ui/art/ui_timer_warning.webp';

/**
 * The countdown emblem: the painted plaque and laurels from the approved artwork, the live clock as
 * text on the plaque, and the painted hourglass over the bay with its sand actually moving.
 *
 * Every layer here is the supplied painting, taken apart by scripts/art/build-timer-art.py rather
 * than redrawn: the three laurel shells (ghost numerals and baked hourglass removed), the glass bell
 * on its own, and the mound of sand on its own. The mound grows by being scaled about its base, the
 * way a real pile grows, so the painting is never stretched out of shape and the frame never moves.
 * The one drawn thing is the falling stream, which the painting has no frame of.
 *
 * All five images are in the markup from the start, so a state change is a crossfade, never a fetch.
 */

const SHELLS: { state: Exclude<CountdownState, 'expired'>; src: string }[] = [
  { state: 'normal', src: normalShell },
  { state: 'warning', src: warningShell },
  { state: 'urgent', src: urgentShell },
];

export interface LaurelTimerProps {
  /** Whole seconds to paint on the plaque. */
  seconds: number;
  /** Which laurels to show. `expired` keeps the red ones and the glass full. */
  state: CountdownState;
  /** False outside a question: the emblem goes quiet and stops announcing. */
  running: boolean;
  /** Attach the countdown's frame writer, which keeps `--sand` current. */
  innerRef: (node: HTMLElement | null) => void;
}

export function LaurelTimer(props: LaurelTimerProps) {
  const { seconds, state, running } = props;
  const shown = state === 'expired' ? 'urgent' : state;

  return (
    <div
      class="laurel-timer"
      data-state={state}
      data-shell={shown}
      data-running={running ? 'yes' : 'no'}
      ref={props.innerRef}
    >
      {SHELLS.map((shell) => (
        <img
          key={shell.state}
          class="lt-shell"
          data-for={shell.state}
          src={shell.src}
          alt=""
          aria-hidden="true"
          decoding="async"
          draggable={false}
        />
      ))}

      {/* the stream, between the glass behind it and the mound in front of it */}
      <svg class="lt-fall" viewBox="0 0 354 232" aria-hidden="true" focusable="false">
        <line class="lt-stream-body" x1="179" y1="140" x2="179" y2="196" stroke="#e8a92a" stroke-width="3.4" />
        <line
          class="lt-stream"
          x1="179"
          y1="140"
          x2="179"
          y2="196"
          stroke="#ffe9a3"
          stroke-width="2"
          stroke-dasharray="3 6"
        />
      </svg>

      <img class="lt-glass" src={glassArt} alt="" aria-hidden="true" decoding="async" draggable={false} />
      <img class="lt-sand" src={sandArt} alt="" aria-hidden="true" decoding="async" draggable={false} />

      <p class="lt-clock" role="timer" aria-label={clockInWords(seconds)}>
        <span aria-hidden="true">{formatClock(seconds)}</span>
      </p>

      <Announcer seconds={seconds} />
    </div>
  );
}

/**
 * Says the time left only where it matters: ten seconds, five seconds and the end. A live region that
 * read every second would talk over the question itself.
 *
 * What was last said stands until the clock is wound back up for the next question. Clearing it when
 * the countdown stops would wipe "out of time" in the same beat it was written, and the one
 * announcement a player most needs would never be read out.
 */
function Announcer(props: { seconds: number }) {
  const [message, setMessage] = useState('');
  const last = useRef<number | null>(null);

  useEffect(() => {
    if (last.current === props.seconds) return;
    const previous = last.current;
    last.current = props.seconds;
    if (previous !== null && props.seconds > previous) {
      setMessage('');
      return;
    }
    if (isAnnounced(props.seconds)) {
      setMessage(props.seconds === 0 ? 'Out of time. Your answer was locked in.' : clockInWords(props.seconds));
    }
  }, [props.seconds]);

  return (
    <span class="vh" role="status" aria-live="polite">
      {message}
    </span>
  );
}
