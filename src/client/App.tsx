import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { COUNTDOWN, secondsLeft } from '../domain/countdown';
import { niceDate, puzzleNo } from '../domain/dates';
import { legacyExactAccuracy } from '../domain/score';
import type { GameApi } from './api/gameApi';
import { Button, Logo, Signs } from './components/chrome';
import { LaurelTimer } from './components/LaurelTimer';
import type { SceneClock } from './components/ShotScene';
import { Settings } from './components/settings';
import { AskScreen } from './screens/AskScreen';
import { DoneScreen } from './screens/DoneScreen';
import { IntroScreen } from './screens/IntroScreen';
import { PlayScreen } from './screens/PlayScreen';
import { ReadyScreen } from './screens/ReadyScreen';
import { RevealScreen } from './screens/RevealScreen';
import { clockMoment, roundMoment } from './sound/cues';
import { playMoment, stopSounds } from './sound/player';
import { liveStreak } from './state/progress';
import { currentQuestion, effectiveSystem, presentationOf, totalOf } from './state/reducer';
import { revealViewOf, shotOf } from './state/selectors';
import { useCountdown } from './state/useCountdown';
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

  /**
   * The question on screen, which during a reveal is the one just answered rather than the one
   * coming. Keying the clock to it holds the emblem still through the reveal -- a question that ran
   * out keeps its 0:00 and its red laurels while the arrow flies -- and resets it on the next one.
   */
  const shown = s.phase === 'reveal' ? answered - 1 : answered;
  const clockKey = `${s.mode}:${s.puzzle?.ref.key ?? ''}:${shown}`;
  /**
   * Which question ran out, rather than whether one did. Clearing a flag would be an effect, and a
   * child's effects run before its parent's, so the next question's controls would read a flag still
   * set from the last one and loose an arrow the moment they appeared. Naming the question instead
   * makes "this one is out of time" true or false in the render itself, with nothing to clear.
   */
  const [expiredKey, setExpiredKey] = useState<string | null>(null);
  /**
   * The countdown runs whenever a question is open and still accepting a guess -- in practice as well
   * as in the daily, so practice is practice for the real thing -- and never while the puzzle loads,
   * while a guess is in flight, during the shot, or on the reveal and the results.
   */
  const liveKey = useRef(clockKey);
  liveKey.current = clockKey;
  const onExpire = useCallback(() => {
    setExpiredKey(liveKey.current);
    playMoment('timeup');
  }, []);
  const clock = useCountdown({
    key: clockKey,
    running: s.phase === 'ask' && !s.submitting,
    onExpire,
    initialElapsedMs: s.resumeElapsedMs ?? 0,
  });
  // The clock's own sounds, heard as the number changes on the plaque and never from a second timer.
  const heardSecond = useRef({ key: clockKey, seconds: clock.seconds });
  useEffect(() => {
    const was = heardSecond.current;
    heardSecond.current = { key: clockKey, seconds: clock.seconds };
    if (!clock.running || was.key !== clockKey) return;
    const moment = clockMoment(was.seconds, clock.seconds);
    if (moment) playMoment(moment);
  }, [clockKey, clock.seconds, clock.running]);

  // The closing tune belongs to finishing a round, not to opening one already finished.
  const lastPhase = useRef(s.phase);
  useEffect(() => {
    const was = lastPhase.current;
    lastPhase.current = s.phase;
    if (s.phase === 'loading') stopSounds();
    if (was === 'reveal' && s.phase === 'done' && s.rules) playMoment(roundMoment(total, s.rules.ratings));
  }, [s.phase]);
  /**
   * When the guess last moved on the question now open, and whether it has moved at all.
   *
   * Kept in a ref and compared during the render rather than in an effect: it has to be true at the
   * moment Bully reads it, and an effect would leave it a frame behind. The question's own opening
   * value is not a move -- a new question starts untouched, however the ruler happens to be set.
   */
  const aim = useRef<{ key: string; value: number | null | undefined; at: number | null }>({
    key: clockKey,
    value: s.estimate?.value,
    at: null,
  });
  if (aim.current.key !== clockKey) aim.current = { key: clockKey, value: s.estimate?.value, at: null };
  else if (aim.current.value !== s.estimate?.value)
    aim.current = { key: clockKey, value: s.estimate?.value, at: performance.now() };

  /**
   * How well the round has gone so far, 0 to 1, which is all Bully is told about the score.
   *
   * Read only: it colours one expression and can change nothing. Below half accuracy he gets
   * nothing; a round averaging 90% buys the full measure.
   */
  const swagger = s.receipts.length
    ? Math.max(
        0,
        Math.min(
          1,
          (s.receipts.reduce(
            (t, r) => t + (r.score.exactAccuracy ?? legacyExactAccuracy(r.score.errorDecades ?? 0)),
            0,
          ) /
            s.receipts.length -
            50) /
            40,
        ),
      )
    : 0;

  /**
   * The same clock, as Bully reads it while he waits, together with what the player is doing. A
   * modal over the game stops it: he should not be fidgeting behind a dialog they are busy with.
   */
  const bullyClock = (): SceneClock => ({
    elapsedMs: clock.elapsedMs(),
    totalMs: clock.totalMs,
    running: clock.running && !document.querySelector('dialog[open]'),
    sinceAimMs: aim.current.at === null ? Number.POSITIVE_INFINITY : performance.now() - aim.current.at,
    swagger,
  });
  const expired = expiredKey === clockKey;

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
      <div
        class={
          s.phase === 'intro' || s.phase === 'ready' || s.phase === 'ask' || s.phase === 'reveal'
            ? 'wrap playing'
            : s.phase === 'done'
              ? 'wrap results'
              : 'wrap'
        }
      >
        <header class="top">
          <Logo />
          <Signs
            score={shownScore}
            streak={game.streak}
            timer={
              <LaurelTimer seconds={clock.seconds} state={clock.state} running={clock.running} innerRef={clock.ref} />
            }
          />
          <Settings mode={s.mode} system={s.system} onMode={game.start} onSystem={game.setSystem} />
        </header>
        <p class="meta">{meta}</p>
        <main id="app" ref={mainRef}>
          <Body game={game} api={props.api} landed={landed} onLand={setLandedAt} expired={expired} clock={bullyClock} />
        </main>
      </div>
    </>
  );
}

function Body(props: {
  game: ReturnType<typeof useGame>;
  api: GameApi;
  landed: boolean;
  onLand(turn: number): void;
  /** The countdown has reached zero on the open question: AskScreen takes the shot with what it has. */
  expired: boolean;
  /** The answer clock as Bully reads it while he waits, read fresh each frame. */
  clock: () => SceneClock;
}) {
  const { game } = props;
  const s = game.state;
  const puzzle = s.puzzle;

  // Nothing has loaded yet, on purpose: the clock stays off until the player chooses Daily or Practice.
  if (s.phase === 'intro')
    return (
      <PlayScreen clock={props.clock} answered={0} total={0} shot={null} landed={false} onLand={props.onLand}>
        {() => (
          <IntroScreen
            finished={game.finishedToday}
            onDaily={() => game.start('daily')}
            onPractice={() => game.start('practice')}
          />
        )}
      </PlayScreen>
    );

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

  if (s.phase === 'ready') {
    // Set only when this question was already open and still live -- a null here means it was never
    // started, so Continue opens it with a full, fresh clock rather than one it never earned.
    const resumeSecondsLeft = s.resumeElapsedMs !== null ? secondsLeft(COUNTDOWN.durationMs - s.resumeElapsedMs) : null;
    return (
      <PlayScreen
        clock={props.clock}
        answered={s.receipts.length}
        total={puzzle.questions.length}
        shot={null}
        landed={false}
        onLand={props.onLand}
      >
        {() => (
          <ReadyScreen
            answered={s.receipts.length}
            total={puzzle.questions.length}
            resumeSecondsLeft={resumeSecondsLeft}
            onBegin={game.begin}
          />
        )}
      </PlayScreen>
    );
  }

  // Both halves of a question share one PlayScreen in one place in the tree, so Bully's picture is never rebuilt between them.
  if (s.phase === 'ask') {
    const q = currentQuestion(s);
    const estimate = s.estimate?.value;
    if (!q || estimate === undefined) return null;
    return (
      <PlayScreen
        clock={props.clock}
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
            expired={props.expired}
            onSlider={game.setSlider}
            onTyped={game.setTyped}
            onLock={game.lockIn}
            onTimeUp={game.timeUp}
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
    const shot = shotOf(receipt);
    return (
      <PlayScreen
        clock={props.clock}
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
