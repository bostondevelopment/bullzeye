import { useEffect, useState } from 'preact/hooks';
import type { GuessReceipt, PresentationDTO, QuestionDTO } from '../../contracts/api';
import { fmt, verdict } from '../../domain/format';
import { crowdLine, roundingNote, type Shot } from '../../domain/placement';
import { Button, Card, StatusBar } from '../components/chrome';
import { RevealRuler } from '../components/ruler';
import { ShotScene } from '../components/ShotScene';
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
  score: number;
  onNext(): void;
}

/** The shot, then the answer. The numbers appear as the arrow lands; Next works at any time. */
export function RevealScreen(p: RevealScreenProps) {
  const { view: v, receipt: r, shot } = p;
  const [landed, setLanded] = useState(false);
  const note = roundingNote(shot.accuracy);
  return (
    <>
      <StatusBar
        answered={p.answered}
        total={p.total}
        current={false}
        score={landed ? p.score : p.score - r.score.total}
      />
      <Card labelledBy="qh">
        <p class="eyebrow">
          Question {p.answered} of {p.total} · {p.question.short}
        </p>
        <h2 id="qh" tabIndex={-1}>
          {p.presentation.prompt}
        </h2>
        <ShotScene shot={shot} onLand={() => setLanded(true)} />
        <div class={landed ? 'answer' : 'answer pending'}>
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
          <p class="fact">{v.fact}</p>
        </div>
        <div class="actions stay">
          <Button onClick={p.onNext}>{p.answered >= p.total ? 'See results' : 'Next question'}</Button>
        </div>
      </Card>
    </>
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
