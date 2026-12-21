import type { GuessReceipt, PresentationDTO, QuestionDTO } from '../../contracts/api';
import { fmt, verdict } from '../../domain/format';
import { Button, Card, StatusBar } from '../components/chrome';
import { RevealRuler } from '../components/ruler';
import { RevealTarget } from '../components/target';
import type { RevealView } from '../state/selectors';

export interface RevealScreenProps {
  question: QuestionDTO;
  presentation: PresentationDTO;
  view: RevealView;
  receipt: GuessReceipt;
  answered: number;
  total: number;
  score: number;
  onNext(): void;
}

export function RevealScreen(p: RevealScreenProps) {
  const { view: v, receipt: r } = p;
  const crowdLine = v.beatCrowd
    ? 'You beat the crowd median.'
    : r.score.crowdErrorDecades === 0
      ? 'The crowd nailed it.'
      : 'The crowd median was closer.';
  return (
    <>
      <StatusBar answered={p.answered} total={p.total} current={false} score={p.score} />
      <Card labelledBy="qh">
        <p class="eyebrow">
          Question {p.answered} of {p.total} · {p.question.short}
        </p>
        <h2 id="qh" tabIndex={-1}>
          {p.presentation.prompt}
        </h2>
        <RevealTarget
          aimKey={p.question.id}
          guess={v.guess}
          truth={v.truth}
          errorDecades={r.score.errorDecades}
          crowdErrorDecades={r.score.crowdErrorDecades}
          accuracy={r.score.accuracy}
          beatCrowd={v.beatCrowd}
          animate={!prefersReducedMotion()}
        />
        <RevealRuler ruler={p.presentation.ruler} truth={v.truth} guess={v.guess} crowd={v.crowd} />
        <dl class="trio">
          <div class="t">
            <dt>Truth</dt>
            <dd>{fmt(v.truth)}</dd>
          </div>
          <div class="y">
            <dt>You</dt>
            <dd>{fmt(v.guess)}</dd>
          </div>
          <div class="c">
            <dt>Crowd median</dt>
            <dd>{fmt(v.crowd.median)}</dd>
          </div>
        </dl>
        <p class="verdict">
          {verdict(v.guess, v.truth)} {crowdLine}
        </p>
        <p class="scoreline">
          <strong>+{r.score.total}</strong>
          <span>
            Accuracy {r.score.accuracy} · Crowd bonus {r.score.bonus}
          </span>
        </p>
        <p class="fact">{v.fact}</p>
        <div class="actions">
          <Button onClick={p.onNext}>{p.answered >= p.total ? 'See results' : 'Next question'}</Button>
        </div>
      </Card>
    </>
  );
}

/** Motion is skipped when the player asks for reduced motion. */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
