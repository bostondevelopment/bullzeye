import { useCallback, useEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { GuessReceipt, PuzzleDTO, PuzzleMode, QuestionDTO } from '../../contracts/api';
import type { UnitSystem } from '../../contracts/banks';
import { ApiError } from '../../contracts/errors';
import { practiceSeed } from '../../domain/calendar';
import { COUNTDOWN } from '../../domain/countdown';
import { dayKey } from '../../domain/dates';
import { track } from '../analytics';
import type { GameApi } from '../api/gameApi';
import { playMoment, stopSounds } from '../sound/player';
import {
  liveStreak,
  loadProgress,
  loadSystem,
  PROGRESS_KEY,
  type ProgressStore,
  recordCompletion,
  type Stats,
  saveProgress,
  saveSystem,
} from './progress';
import { type Action, currentQuestion, type GameState, gameReducer, initialState, totalOf } from './reducer';
import { useResultsUrl } from './useResultsUrl';

export interface GameController {
  state: GameState;
  stats: Stats;
  streak: number;
  today: string;
  /** Today's daily is done, so Daily means its results rather than a round. */
  finishedToday: boolean;
  start(mode: PuzzleMode): void;
  /** The resume gate's Continue button: opens the question `ready` is waiting on. */
  begin(): void;
  setSystem(system: UnitSystem): void;
  setSlider(position: number): void;
  setTyped(value: number): void;
  /** Submits the player's answer. Does nothing until there is one. */
  lockIn(): void;
  /** The countdown ran out: submits the answer standing on screen, or no answer at all if none was given. */
  timeUp(): void;
  next(): void;
}

/** Whether today already holds a round for the background resume to pick up: answered, or opened and pending. */
const hasRoundToday = (p: ProgressStore) => {
  const day = p.days[dayKey(0)];
  return (day?.receipts.length ?? 0) > 0 || Boolean(day?.pending);
};

const isFinishedToday = (p: ProgressStore) => p.days[dayKey(0)]?.completed === true;

/** Owns the game: loads puzzles, submits guesses, keeps progress. Components only call these methods. */
export function useGame(api: GameApi): GameController {
  const [progress, setProgress] = useState<ProgressStore>(() => loadProgress());
  // A round that is going to resume skips the intro outright. Letting it paint even once mounts
  // the scene behind it, which fetches Bully's whole rig for a frame that the resume gate or the
  // summary then replaces -- and on a finished day he is not on the summary at all.
  const [state, render] = useReducer(gameReducer, initialState, (s) => ({
    ...s,
    system: loadSystem(),
    phase: hasRoundToday(progress) ? 'loading' : s.phase,
  }));
  const latest = useRef({ state, progress });
  latest.current = { state, progress };
  // Keeps `latest` current between renders: typing a number and pressing Enter commits it and locks it in one event.
  const dispatch = useCallback((action: Action) => {
    latest.current = { ...latest.current, state: gameReducer(latest.current.state, action) };
    render(action);
  }, []);

  /** Counts loads, so one that was overtaken -- by another, or by Back -- cannot take over the screen. */
  const loadId = useRef(0);
  const load = useCallback(
    async (mode: PuzzleMode, auto: boolean) => {
      // `auto` is the background resume on mount, not a player action, so only a real Start/Practice click counts.
      if (!auto) track('game_start', { mode });
      const id = ++loadId.current;
      dispatch({ type: 'loading', mode });
      try {
        const rules = latest.current.state.rules ?? (await api.getScoringRules());
        const today = dayKey(0);
        const puzzle = mode === 'daily' ? await api.getDailyPuzzle(today) : await api.getPracticePuzzle(newSeed(today));
        const day = mode === 'daily' ? latest.current.progress.days[today] : undefined;
        let receipts = restoreReceipts(puzzle, day?.receipts ?? []);
        let resumeElapsedMs: number | null = null;
        let forceRevealLast = false;
        const pending = day?.pending;
        const nextQ = puzzle.questions[receipts.length];
        if (pending && nextQ && pending.questionId === nextQ.id) {
          const elapsed = Date.now() - pending.startedAt;
          if (elapsed >= COUNTDOWN.durationMs) {
            // Really out of time while away, and an unlocked answer does not outlive the page: settle
            // it as an in-tab expiry with nothing picked would be, and land on its reveal -- "finished", with Next ready to go.
            const receipt = await submitNoAnswer(api, puzzle.ref, nextQ);
            receipts = [...receipts, receipt];
            persistDay(puzzle, receipts, setProgress);
            forceRevealLast = true;
          } else {
            resumeElapsedMs = elapsed;
          }
        }
        if (id === loadId.current)
          dispatch({ type: 'loaded', puzzle, rules, receipts, auto, resumeElapsedMs, forceRevealLast });
      } catch (err) {
        if (id === loadId.current) dispatch({ type: 'failed', message: messageOf(err) });
      }
    },
    [api, dispatch],
  );

  // A fresh day with nothing saved, and nothing started, stays on the intro screen, untouched, until
  // the player picks Start or Practice. One already under way (an answer saved, or its own question
  // already open) -- or finished -- loads quietly in the background, so reopening the tab lands on
  // the resume gate or the summary rather than the bare intro.
  useEffect(() => {
    if (hasRoundToday(latest.current.progress)) void load('daily', true);
  }, [load]);

  useResultsUrl({
    phase: state.phase,
    mode: state.mode,
    finishedToday: () => isFinishedToday(latest.current.progress),
    onResults: () => void load('daily', true),
    onLeave: () => {
      // A new day's round may already be under way by now, and that one waits on its resume gate.
      const { progress: p } = latest.current;
      if (hasRoundToday(p) && !isFinishedToday(p)) return void load('daily', true);
      loadId.current++;
      dispatch({ type: 'home' });
    },
  });

  // The moment a daily question actually opens, mark it as started, with the real time it opened at
  // -- not just the fact that it was submitted -- so a reload can never hand back a fresh clock for a
  // question the player has already seen.
  useEffect(() => {
    if (state.mode !== 'daily' || state.phase !== 'ask' || !state.puzzle) return;
    const q = state.puzzle.questions[state.receipts.length];
    if (!q) return;
    const key = state.puzzle.ref.key;
    setProgress((prev) => {
      const day = prev.days[key];
      if (day?.pending?.questionId === q.id) return prev;
      const next: ProgressStore = {
        ...prev,
        days: {
          ...prev.days,
          [key]: {
            receipts: day?.receipts ?? [],
            completed: day?.completed ?? false,
            pending: { questionId: q.id, questionIndex: state.receipts.length, startedAt: Date.now() },
          },
        },
      };
      saveProgress(next);
      return next;
    });
  }, [state.mode, state.phase, state.puzzle, state.receipts.length]);

  // Keeps stats/streak live if the daily is also open, or finished, in another tab.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PROGRESS_KEY) setProgress(loadProgress());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const submit = useCallback(
    async (outOfTime: boolean) => {
      const { state: s } = latest.current;
      const q = currentQuestion(s);
      if (!q || !s.estimate || !s.puzzle || s.submitting) return;
      const { value, system } = s.estimate;
      if (value === null && !outOfTime) return;
      dispatch({ type: 'submitting' });
      if (!outOfTime) {
        stopSounds('clock');
        playMoment('lock');
      }
      try {
        const receipt: GuessReceipt = await api.submitGuess(s.puzzle.ref, {
          questionId: q.id,
          guess: value === null ? null : { value, system },
        });
        dispatch({ type: 'received', receipt });
        const receipts = [...s.receipts, receipt];
        track('question_answered', { mode: s.mode, question_index: s.receipts.length, score: receipt.score.total });
        if (receipts.length >= s.puzzle.questions.length) {
          track('game_complete', {
            mode: s.mode,
            total_score: totalOf(receipts),
            max_score: s.rules?.maxTotal ?? 0,
          });
        }
        if (s.mode === 'daily') persistDay(s.puzzle, receipts, setProgress);
      } catch (err) {
        dispatch({ type: 'submitFailed', message: messageOf(err) });
      }
    },
    [api, dispatch],
  );

  /**
   * The resume gate's Continue button. Reads the question's real start time fresh from storage --
   * not the possibly-stale snapshot the gate was shown with -- so sitting on the gate itself still
   * counts against the clock. Genuinely out of time by now, it settles the question on the spot,
   * same as `load` already would; otherwise it opens the question with only what's really left.
   */
  const beginQuestion = useCallback(async () => {
    const { state: s } = latest.current;
    if (s.phase !== 'ready' || !s.puzzle || !s.rules) return;
    const today = dayKey(0);
    const pending = s.mode === 'daily' ? latest.current.progress.days[today]?.pending : undefined;
    const elapsed = pending ? Date.now() - pending.startedAt : 0;
    if (elapsed < COUNTDOWN.durationMs) {
      dispatch({ type: 'begin', elapsedMs: elapsed });
      return;
    }
    const q = currentQuestion(s);
    if (!q) return;
    try {
      const receipt = await submitNoAnswer(api, s.puzzle.ref, q);
      const receipts = [...s.receipts, receipt];
      track('question_answered', {
        mode: s.mode,
        question_index: s.receipts.length,
        score: receipt.score.total,
        timed_out: true,
      });
      if (receipts.length >= s.puzzle.questions.length) {
        track('game_complete', { mode: s.mode, total_score: totalOf(receipts), max_score: s.rules.maxTotal });
      }
      if (s.mode === 'daily') persistDay(s.puzzle, receipts, setProgress);
      dispatch({ type: 'loaded', puzzle: s.puzzle, rules: s.rules, receipts, auto: true, forceRevealLast: true });
    } catch (err) {
      dispatch({ type: 'failed', message: messageOf(err) });
    }
  }, [api, dispatch]);

  const today = dayKey(0);
  return {
    state,
    stats: progress.stats,
    streak: liveStreak(progress, today),
    today,
    finishedToday: isFinishedToday(progress),
    // Opening results that are already in is not a new game.
    start: (mode) => void load(mode, mode === 'daily' && isFinishedToday(latest.current.progress)),
    begin: () => void beginQuestion(),
    setSystem: (system) => {
      saveSystem(system);
      dispatch({ type: 'setSystem', system });
    },
    setSlider: (position) => dispatch({ type: 'setSlider', position }),
    setTyped: (value) => dispatch({ type: 'setTyped', value }),
    lockIn: () => void submit(false),
    timeUp: () => void submit(true),
    next: () => dispatch({ type: 'next' }),
  };
}

/**
 * Saves the day's receipts. Records the completion once, when the fifth lands. Always clears
 * `pending`: whatever question was open just got answered, one way or another.
 * Reads the latest saved store fresh rather than trusting React state, so finishing the same
 * daily in two tabs at once can't double-count `played` — each save sees the other's write.
 */
function persistDay(
  puzzle: PuzzleDTO,
  receipts: GuessReceipt[],
  setProgress: (fn: (p: ProgressStore) => ProgressStore) => void,
) {
  const key = puzzle.ref.key;
  const completed = receipts.length >= puzzle.questions.length;
  setProgress(() => {
    const fresh = loadProgress();
    const wasCompleted = fresh.days[key]?.completed ?? false;
    let next: ProgressStore = { ...fresh, days: { ...fresh.days, [key]: { receipts, completed, pending: null } } };
    if (completed && !wasCompleted) next = recordCompletion(next, key, totalOf(receipts));
    saveProgress(next);
    return next;
  });
}

/** Settles a question whose real time ran out while the page was away. */
function submitNoAnswer(api: GameApi, ref: PuzzleDTO['ref'], q: QuestionDTO): Promise<GuessReceipt> {
  return api.submitGuess(ref, { questionId: q.id, guess: null });
}

/** Keeps saved receipts only if they match this puzzle, in order. Anything else starts the day afresh. */
export function restoreReceipts(puzzle: PuzzleDTO, saved: GuessReceipt[]): GuessReceipt[] {
  const out: GuessReceipt[] = [];
  for (let i = 0; i < saved.length && i < puzzle.questions.length; i++) {
    const r = saved[i];
    if (!r || r.questionId !== puzzle.questions[i]?.id || r.ref.key !== puzzle.ref.key) break;
    out.push(r);
  }
  return out;
}

export function messageOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Check your connection and try again.';
}

const newSeed = (today: string) => practiceSeed(today, Math.random().toString(36).slice(2, 10).padEnd(8, '0'));
