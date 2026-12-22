import { useEffect, useState } from 'preact/hooks';
import type { GuessReceipt, PresentationDTO, QuestionDTO } from '../../contracts/api';
import { fmt, verdict } from '../../domain/format';
import { crowdLine, roundingNote, type Shot } from '../../domain/placement';
import { Button } from '../components/chrome';
import { RevealRuler } from '../components/ruler';
import type { RevealView } from '../state/selectors';
import { useReducedMotion } from '../state/useMedia';

export interface RevealScreenProps {
  question: QuestionDTO;
  presentation: PresentationDTO;
  view: RevealView;
  receipt: GuessReceipt;
  shot: Shot;
  answered: number;
  total: number;
  /** The arrow has arrived, so the numbers may show. */
  landed: boolean;
  onNext(): void;
}

/** The answer, under the picture. The numbers appear as the arrow lands; Next works at any time. */
export function RevealScreen(p: RevealScreenProps) {
  const { view: v, receipt: r, shot, landed } = p;
  const note = roundingNote(shot.accuracy);
  return (
    <div class="reveal-grid">
      <div class="q">
        <p class="eyebrow">
          Question {p.answered} of {p.total} · {p.question.short}
        </p>
        <h2 id="qh" tabIndex={-1}>
          {p.presentation.prompt}
        </h2>
      </div>
      <div class={landed ? 'answer' : 'answer pending'}>
        <div class="score">
          <p class="scoreline">
            <CountUp to={r.score.total} run={landed} />
            <span>
              Accuracy {r.score.accuracy} · Crowd bonus {r.score.bonus}
            </span>
          </p>
          <p class="verdict">
            {verdict(v.guess, v.truth)} {crowdLine(shot)}
          </p>
          {note && <p class="note">{note}</p>}
        </div>
        <div class="rulerbox">
          <RevealRuler ruler={p.presentation.ruler} truth={v.truth} guess={v.guess} crowd={v.crowd} />
        </div>
        <div class="side">
          <dl class="trio">
            <div class="t">
              <dt>Answer</dt>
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
          <p class="fact">{v.fact}</p>
        </div>
      </div>
      <div class="actions stay">
        <Button onClick={p.onNext}>{p.answered >= p.total ? 'See results' : 'Next question'}</Button>
      </div>
    </div>
  );
}

const COUNT_MS = 420;

/** The points, counting up once the arrow has landed. */
function CountUp(props: { to: number; run: boolean }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(props.to);
  useEffect(() => {
    if (!props.run || reduced) {
      setShown(props.to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / COUNT_MS);
      setShown(Math.round(props.to * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [props.to, props.run, reduced]);
  return <strong>+{shown}</strong>;
}
