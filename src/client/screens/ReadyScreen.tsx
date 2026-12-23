import { Button } from '../components/chrome';

export interface ReadyScreenProps {
  answered: number;
  total: number;
  onBegin(): void;
}

/**
 * The resume gate: shown instead of the question when a round already under way loads back in, so
 * reopening the tab never starts a clock on its own. One click opens the next question for real.
 */
export function ReadyScreen(p: ReadyScreenProps) {
  return (
    <div class="intro">
      <div class="copy">
        <p class="eyebrow">Welcome back</p>
        <h2 id="qh" tabIndex={-1}>
          Question {p.answered + 1} of {p.total}
        </h2>
        <p class="msg">Pick up where you left off whenever you're ready — the clock won't start until you do.</p>
      </div>
      <div class="actions">
        <Button onClick={p.onBegin}>Continue</Button>
      </div>
    </div>
  );
}
