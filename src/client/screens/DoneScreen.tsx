import { useState } from 'preact/hooks';
import type { GuessReceipt, QuestionDTO, ScoringRulesDTO } from '../../contracts/api';
import type { UnitSystem } from '../../contracts/banks';
import { fmt } from '../../domain/format';
import { ringName } from '../../domain/placement';
import { ratingFor } from '../../domain/score';
import { buildShareText } from '../../domain/share';
import { track } from '../analytics';
import { Button, Card } from '../components/chrome';
import { DoneTarget } from '../components/target';
import { presentationOf } from '../state/reducer';
import { type RevealView, revealViewOf, shotOf } from '../state/selectors';

export interface DoneScreenProps {
  mode: 'daily' | 'practice';
  puzzleNumber: number | null;
  receipts: GuessReceipt[];
  questions: QuestionDTO[];
  system: UnitSystem;
  rules: ScoringRulesDTO;
  stats: { streak: number; best: number; played: number };
  streak: number;
  onPractice(): void;
  onDaily(): void;
}

/** Where an answer comes from. The links open beside the game, so the results stay put. */
function Sources(props: { sources: RevealView['sources'] }) {
  return (
    <p class="src">
      {props.sources.length > 1 ? 'Sources' : 'Source'}:{' '}
      {props.sources.map(({ title, url }, i) => (
        <span key={url ?? title}>
          {i > 0 && ', '}
          {url ? (
            <a href={url} target="_blank" rel="noreferrer">
              {title}
              <span class="vh"> (opens in a new tab)</span>
            </a>
          ) : (
            title
          )}
        </span>
      ))}
    </p>
  );
}

/** The round's results: the score, target and share card first, then every question with its answer, fact and source. */
export function DoneScreen(p: DoneScreenProps) {
  const [copyMessage, setCopyMessage] = useState('');
  const total = p.receipts.reduce((sum, r) => sum + r.score.total, 0);
  const daily = p.mode === 'daily';
  // the puzzle's number on the score line of the share card; nothing at all if it has none
  const head = daily ? (p.puzzleNumber ? `#${p.puzzleNumber}` : '') : 'practice';
  const shareText = buildShareText(p.receipts, p.rules, head, daily ? p.streak : null);
  const views = p.receipts.map((r, i) => revealViewOf(r, p.questions[i] as QuestionDTO, p.system));
  const shots = p.receipts.map((r) => ({ key: r.questionId, shot: shotOf(r) }));

  const copy = async () => {
    track('share_click', { mode: p.mode, total });
    try {
      await navigator.clipboard.writeText(shareText);
      setCopyMessage('Copied.');
    } catch {
      setCopyMessage('Press copy on your keyboard to finish.');
      const ta = document.getElementById('sh') as HTMLTextAreaElement | null;
      ta?.focus();
      ta?.select();
    }
  };

  return (
    <Card labelledBy="dh" class="recap">
      <div class="summary">
        <p class="eyebrow">{daily ? `No. ${p.puzzleNumber ?? ''} complete` : 'Practice complete'}</p>
        <div class="big">
          <strong id="dh" tabIndex={-1}>
            {total}
          </strong>
          <span>of {p.rules.maxTotal}</span>
        </div>
        <p class="rating">{ratingFor(total, p.rules.ratings)}</p>
        <DoneTarget
          shots={shots}
          label={`Your five arrows. ${shots.map(({ shot }, i) => `${i + 1}: ${shot.perfect ? 'bullseye' : ringName(shot.ring)}`).join(', ')}.`}
        />
        <div class="share">
          <label class="eyebrow" for="sh">
            Share card
          </label>
          <textarea id="sh" rows={4} readOnly value={shareText} />
          <div class="actions">
            <Button onClick={() => void copy()}>Copy result</Button>
            {daily ? (
              <Button variant="ghost" onClick={p.onPractice}>
                Play a practice round
              </Button>
            ) : (
              <>
                <Button variant="ghost" onClick={p.onPractice}>
                  Another round
                </Button>
                <Button variant="ghost" onClick={p.onDaily}>
                  Back to daily
                </Button>
              </>
            )}
          </div>
          <p class="msg" role="status" style="color:var(--accent-ink)">
            {copyMessage}
          </p>
        </div>
        {daily && (
          <>
            <div class="stats">
              <div>
                <b>{p.streak}</b>Streak
              </div>
              <div>
                <b>{p.stats.best}</b>Best
              </div>
              <div>
                <b>{p.stats.played}</b>Played
              </div>
            </div>
            <p class="foot">A new puzzle arrives at midnight.</p>
          </>
        )}
      </div>
      <div class="answers">
        <h2>Your answers</h2>
        <ol class="rows">
          {p.receipts.map((r, i) => {
            const v = views[i];
            const q = p.questions[i];
            const offBy = shots[i]?.shot.offBy;
            if (!v || !q || offBy === undefined) return null;
            return (
              <li key={r.questionId}>
                <span class="mark" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 class="n">{presentationOf(q, v.system).prompt}</h3>
                <span class="p">
                  {r.score.total}
                  <span class="vh"> points</span>
                </span>
                <p class="d">
                  <span>
                    Truth <b>{fmt(v.truth)}</b>
                  </span>
                  {v.guess !== null && (
                    <span class="y">
                      You <b>{fmt(v.guess)}</b>
                    </span>
                  )}
                  <span>{offBy}</span>
                </p>
                <span class="bar" aria-hidden="true">
                  <i style={`width:${Math.min(100, r.score.total)}%`} />
                </span>
                {v.funFact && <p class="fun">{v.funFact}</p>}
                {v.sources.length > 0 && <Sources sources={v.sources} />}
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}
