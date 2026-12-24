import { Button } from '../components/chrome';

export interface IntroScreenProps {
  /** Today's daily is done: its results are what is left to see. */
  finished: boolean;
  onDaily(): void;
  onPractice(): void;
}

/** The game's front door: on screen before any puzzle loads, with Bully idling behind it. */
export function IntroScreen(p: IntroScreenProps) {
  return (
    <div class="intro">
      <div class="copy">
        <p class="eyebrow">How to play</p>
        <h2 id="qh" tabIndex={-1}>
          Answer the question. Beat the clock. Points for accuracy.
        </h2>
        <p class="msg">
          Bully's got his bow up and a number in mind. Drag the ruler or type your answer, then lock it in before the
          laurel clock runs dry — the closer you land, the more you score.
        </p>
      </div>
      <div class="actions">
        <Button onClick={p.onDaily}>{p.finished ? 'See today’s results' : 'Start daily'}</Button>
        <Button variant="ghost" onClick={p.onPractice}>
          Practice round
        </Button>
      </div>
    </div>
  );
}
