import { useEffect, useRef } from 'preact/hooks';
import { niceDate, puzzleNo } from '../domain/dates';
import type { GameApi } from './api/gameApi';
import { Button, Logo, PaperGrid, Segmented, SYSTEM_OPTIONS } from './components/chrome';
import { AskScreen } from './screens/AskScreen';
import { DoneScreen } from './screens/DoneScreen';
import { PlayScreen } from './screens/PlayScreen';
import { RevealScreen } from './screens/RevealScreen';
import { liveStreak } from './state/progress';
import { currentQuestion, effectiveSystem, presentationOf, totalOf } from './state/reducer';
import { revealViewOf, shotOf } from './state/selectors';
import { messageOf, useGame } from './state/useGame';

const MODE_OPTIONS = [
  { value: 'daily' as const, label: 'Daily' },
  { value: 'practice' as const, label: 'Practice' },
];

export function App(props: { api: GameApi }) {
  const game = useGame(props.api);
  const s = game.state;
  const answered = s.receipts.length;
  const mainRef = useRef<HTMLElement>(null);

  // Move focus to the new heading after each screen change.
  useEffect(() => {
    mainRef.current?.querySelector<HTMLElement>('h2, .rating, #dh')?.focus({ preventScroll: true });
  }, [s.phase, answered]);

  const meta =
    s.mode === 'daily' && s.puzzle?.number
      ? `No. ${s.puzzle.number} · ${niceDate(s.puzzle.ref.key)} · Streak ${game.streak}`
      : s.mode === 'daily'
        ? 'Daily puzzle'
        : 'Practice round · not counted toward your streak';

  return (
    <>
      <PaperGrid />
      <div class="wrap">
        <header class="top">
          <Logo />
          <div class="switches">
            <Segmented label="Game mode" options={MODE_OPTIONS} value={s.mode} onChange={game.start} />
            <Segmented label="Units" options={SYSTEM_OPTIONS} value={s.system} onChange={game.setSystem} />
          </div>
        </header>
        <p class="sub">Five estimates on a log scale. Every 1.6 times you miss by halves your score.</p>
        <p class="meta">{meta}</p>
        <main id="app" ref={mainRef}>
          <Body game={game} api={props.api} />
        </main>
        <p class="foot">
          Crowd figures are simulated for now. They stand in for the guesses of other players until there are enough
          real ones.
        </p>
      </div>
    </>
  );
}

function Body(props: { game: ReturnType<typeof useGame>; api: GameApi }) {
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
        score={totalOf(s.receipts)}
        reveal={null}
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
        score={totalOf(s.receipts)}
        reveal={{ shot, points: receipt.score.total }}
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
