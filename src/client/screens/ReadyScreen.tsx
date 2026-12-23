import { Button } from '../components/chrome';

export interface ReadyScreenProps {
  answered: number;
  total: number;
  /** Real time already spent on this question, if it was already open when this load found it; null for a fresh one. */
  resumeSecondsLeft: number | null;
  onBegin(): void;
}

/**
 * The resume gate: shown instead of the question when a round already under way loads back in, so
 * reopening the tab never starts a clock on its own. One click opens the next question for real --
 * with whatever real time is left on it, if it was already open, rather than a fresh 30 seconds.
 */
export function ReadyScreen(p: ReadyScreenProps) {
  const resuming = p.resumeSecondsLeft !== null;
  return (
    <div class="intro">
      <div class="copy">
        <p class="eyebrow">Welcome back</p>
        <h2 id="qh" tabIndex={-1}>
          Question {p.answered + 1} of {p.total}
        </h2>
        <p class="msg">
          {resuming
            ? `You had ${p.resumeSecondsLeft}s left on this one when you left — it's still counting. Continue when you're ready.`
            : "Pick up where you left off whenever you're ready — the clock won't start until you do."}
        </p>
      </div>
      <div class="actions">
        <Button onClick={p.onBegin}>Continue</Button>
      </div>
    </div>
  );
}
