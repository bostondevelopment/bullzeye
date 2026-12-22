import { useEffect, useRef, useState } from 'preact/hooks';
import { niceDate, puzzleNo } from '../domain/dates';
import type { GameApi } from './api/gameApi';
import { Button, Logo, Signs } from './components/chrome';
import { Settings } from './components/settings';
import { AskScreen } from './screens/AskScreen';
import { DoneScreen } from './screens/DoneScreen';
import { PlayScreen } from './screens/PlayScreen';
import { RevealScreen } from './screens/RevealScreen';
import { liveStreak } from './state/progress';
import { currentQuestion, effectiveSystem, presentationOf, totalOf } from './state/reducer';
import { revealViewOf, shotOf } from './state/selectors';
import { messageOf, useGame } from './state/useGame';

export function App(props: { api: GameApi }) {
  const game = useGame(props.api);
  const s = game.state;
  const answered = s.receipts.length;
  const mainRef = useRef<HTMLElement>(null);
  /** The last question whose arrow has arrived. The header score waits for the arrow, as the reveal does. */
  const [landedAt, setLandedAt] = useState(0);
  const revealing = s.phase === 'reveal' ? s.receipts[answered - 1] : undefined;
  const landed = revealing !== undefined && landedAt === answered;
  const total = totalOf(s.receipts);
  const shownScore = revealing && !landed ? total - revealing.score.total : total;
  // A new round starts with no arrow in.
  useEffect(() => setLandedAt(0), [s.mode, s.puzzle]);

  // Move focus to the new heading after each screen change.
  useEffect(() => {
    mainRef.current?.querySelector<HTMLElement>('h2, .rating, #dh')?.focus({ preventScroll: true });
  }, [s.phase, answered]);

  const meta =
    s.mode === 'daily' && s.puzzle?.number
      ? `No. ${s.puzzle.number} · ${niceDate(s.puzzle.ref.key)}`
      : s.mode === 'daily'
        ? 'Daily puzzle'
        : 'Practice round · not counted toward your streak';

  return (
    <>
      <div class="backdrop" aria-hidden="true" />
      <div class={s.phase === 'ask' || s.phase === 'reveal' ? 'wrap playing' : 'wrap'}>
        <header class="top">
          <Logo />
          <Signs score={shownScore} streak={game.streak} />
          <Settings mode={s.mode} system={s.system} onMode={game.start} onSystem={game.setSystem} />
        </header>
        <p class="sub">Five estimates on a log scale. Every 1.6 times you miss by halves your score.</p>
        <p class="meta">{meta}</p>
        <main id="app" ref={mainRef}>
          <Body game={game} api={props.api} landed={landed} onLand={setLandedAt} />
        </main>
        <p class="foot">
          Crowd figures are simulated for now. They stand in for the guesses of other players until there are enough
          real ones.
        </p>
      </div>
    </>
  );
}

function Body(props: { game: ReturnType<typeof useGame>; api: GameApi; landed: boolean; onLand(turn: number): void }) {
  const { game } = props;
  const s = game.state;
  const puzzle = s.puzzle;

  if (s.phase === 'loading')
    return (
      <p class="msg" role="status">
        Loading the puzzle…
      </p>
    );
  if (s.phase === 'error') {
    return (
      <div class="card">
        <p class="msg" role="alert">
          {s.error}
        </p>
        <div class="actions">
          <Button onClick={() => game.start(s.mode)}>Try again</Button>
        </div>
      </div>
    );
  }
  if (!puzzle || !s.rules) return null;

  // Both halves of a question share one PlayScreen in one place in the tree, so Bully's picture is never rebuilt between them.
  if (s.phase === 'ask') {
    const q = currentQuestion(s);
    const estimate = s.estimate?.value;
    if (!q || estimate === undefined) return null;
    return (
      <PlayScreen
        answered={s.receipts.length}
        total={puzzle.questions.length}
        shot={null}
        landed={false}
        onLand={props.onLand}
      >
        {() => (
          <AskScreen
            key={q.id}
            question={q}
            presentation={presentationOf(q, effectiveSystem(q, s.system))}
            index={s.receipts.length}
            total={puzzle.questions.length}
            estimate={estimate}
            notice={s.notice}
            submitting={s.submitting}
            onSlider={game.setSlider}
            onTyped={game.setTyped}
            onLock={game.lockIn}
          />
        )}
      </PlayScreen>
    );
  }

  if (s.phase === 'reveal') {
    const i = s.receipts.length - 1;
    const receipt = s.receipts[i];
    const q = puzzle.questions[i];
    if (!receipt || !q) return null;
    const view = revealViewOf(receipt, q, s.system);
    const shot = shotOf(receipt, s.rules);
    return (
      <PlayScreen
        answered={s.receipts.length}
        total={puzzle.questions.length}
        shot={shot}
        landed={props.landed}
        onLand={props.onLand}
      >
        {(landed) => (
          <RevealScreen
            question={q}
            presentation={presentationOf(q, view.system)}
            view={view}
            receipt={receipt}
            shot={shot}
            landed={landed}
            answered={s.receipts.length}
            total={puzzle.questions.length}
            onNext={game.next}
          />
        )}
      </PlayScreen>
    );
  }

  return (
    <DoneScreen
      mode={s.mode}
      puzzleNumber={puzzle.number}
      receipts={s.receipts}
      questions={puzzle.questions}
      system={s.system}
      rules={s.rules}
      stats={game.stats}
      streak={game.streak}
      onPractice={() => game.start('practice')}
      onDaily={() => game.start('daily')}
    />
  );
}

export { liveStreak, messageOf, puzzleNo };
