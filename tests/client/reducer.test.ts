import { describe, expect, it } from 'vitest';
import { createGameApi } from '../../src/client/api/gameApi';
import { localTransport } from '../../src/client/api/transports';
import { type GameState, gameReducer, initialState } from '../../src/client/state/reducer';
import type { GuessReceipt, PuzzleDTO, ScoringRulesDTO } from '../../src/contracts/api';
import { fromPosition } from '../../src/domain/scale';

/** A guess in the middle of a question's metric ruler, so it is always in range. */
const midGuess = (q: PuzzleDTO['questions'][number]) => fromPosition(0.5, q.presentations.metric.ruler);

/** The ruler the reducer shows a question on, which is US when the question has a US version (the default). */
const shownRuler = (q: PuzzleDTO['questions'][number]) => (q.presentations.us ?? q.presentations.metric).ruler;

// Launch day: already played, so its questions never change. It has some with a US version and some without.
const DAY = '2026-12-24';

async function loadFixtures(): Promise<{ puzzle: PuzzleDTO; rules: ScoringRulesDTO }> {
  const api = createGameApi(localTransport);
  return { puzzle: await api.getDailyPuzzle(DAY), rules: await api.getScoringRules() };
}

async function readyState(receipts: GuessReceipt[] = []): Promise<GameState> {
  const { puzzle, rules } = await loadFixtures();
  return gameReducer(initialState, { type: 'loaded', puzzle, rules, receipts, auto: false });
}

describe('loading', () => {
  it('starts on the first question with no answer, ready in the chosen system', async () => {
    const s = await readyState();
    expect(s.phase).toBe('ask');
    expect(s.receipts).toHaveLength(0);
    expect(s.estimate?.value).toBeNull();
  });

  it('restores a finished day straight to the done screen', async () => {
    const api = createGameApi(localTransport);
    const puzzle = await api.getDailyPuzzle(DAY);
    const rules = await api.getScoringRules();
    const receipts: GuessReceipt[] = [];
    for (const q of puzzle.questions) {
      receipts.push(
        await api.submitGuess(puzzle.ref, { questionId: q.id, guess: { value: midGuess(q), system: 'metric' } }),
      );
    }
    const s = gameReducer(initialState, { type: 'loaded', puzzle, rules, receipts, auto: false });
    expect(s.phase).toBe('done');
  });

  it('a background resume of an unfinished round waits on the ready gate', async () => {
    const api = createGameApi(localTransport);
    const puzzle = await api.getDailyPuzzle(DAY);
    const rules = await api.getScoringRules();
    const q = puzzle.questions[0];
    if (!q) throw new Error('no question');
    const receipt = await api.submitGuess(puzzle.ref, {
      questionId: q.id,
      guess: { value: midGuess(q), system: 'metric' },
    });
    const s = gameReducer(initialState, { type: 'loaded', puzzle, rules, receipts: [receipt], auto: true });
    expect(s.phase).toBe('ready');
    const begun = gameReducer(s, { type: 'begin', elapsedMs: 0 });
    expect(begun.phase).toBe('ask');
    expect(begun.estimate?.value).toBeNull();
  });

  it('a question still open and live when a resume finds it waits on the ready gate too, even with nothing answered yet', async () => {
    const { puzzle, rules } = await loadFixtures();
    const s = gameReducer(initialState, {
      type: 'loaded',
      puzzle,
      rules,
      receipts: [],
      auto: true,
      resumeElapsedMs: 9000,
    });
    expect(s.phase).toBe('ready');
    expect(s.resumeElapsedMs).toBe(9000);
  });

  it('continuing seeds the clock with only the real time left, not a fresh one', async () => {
    const { puzzle, rules } = await loadFixtures();
    const s = gameReducer(initialState, {
      type: 'loaded',
      puzzle,
      rules,
      receipts: [],
      auto: true,
      resumeElapsedMs: 9000,
    });
    const begun = gameReducer(s, { type: 'begin', elapsedMs: 21000 });
    expect(begun.phase).toBe('ask');
    expect(begun.resumeElapsedMs).toBe(21000);
  });

  it('a question whose real time ran out while away is settled straight to its reveal', async () => {
    const { puzzle, rules } = await loadFixtures();
    const q = puzzle.questions[0];
    if (!q) throw new Error('no question');
    const receipt = await createGameApi(localTransport).submitGuess(puzzle.ref, {
      questionId: q.id,
      guess: { value: midGuess(q), system: 'metric' },
    });
    const s = gameReducer(initialState, {
      type: 'loaded',
      puzzle,
      rules,
      receipts: [receipt],
      auto: true,
      forceRevealLast: true,
    });
    expect(s.phase).toBe('reveal');
    expect(s.receipts).toHaveLength(1);
  });

  it('an explicit start opens the first question even with saved receipts', async () => {
    const api = createGameApi(localTransport);
    const puzzle = await api.getDailyPuzzle(DAY);
    const rules = await api.getScoringRules();
    const q = puzzle.questions[0];
    if (!q) throw new Error('no question');
    const receipt = await api.submitGuess(puzzle.ref, {
      questionId: q.id,
      guess: { value: midGuess(q), system: 'metric' },
    });
    const s = gameReducer(initialState, { type: 'loaded', puzzle, rules, receipts: [receipt], auto: false });
    expect(s.phase).toBe('ask');
  });
});

describe('estimate', () => {
  it('slider position maps onto the ruler, log scale', async () => {
    const s = await readyState();
    const q = s.puzzle?.questions[0];
    if (!q) throw new Error('no question');
    const ruler = shownRuler(q);
    const mid = gameReducer(s, { type: 'setSlider', position: 0.5 });
    expect(Math.abs((mid.estimate?.value ?? 0) / fromPosition(0.5, ruler) - 1)).toBeLessThan(0.005);
    const low = gameReducer(s, { type: 'setSlider', position: -5 });
    expect(Math.abs((low.estimate?.value ?? 0) / ruler.min - 1)).toBeLessThan(0.005);
  });

  it('typed guesses past the ruler but within the slack are kept and scored as typed', async () => {
    const s = await readyState();
    const q = s.puzzle?.questions[0];
    if (!q) throw new Error('no question');
    const ruler = shownRuler(q);
    const past = ruler.max * 10;
    const t = gameReducer(s, { type: 'setTyped', value: past });
    expect(Math.abs((t.estimate?.value ?? 0) / past - 1)).toBeLessThan(1e-5);
    expect(t.notice).toMatch(/scored as typed/);
  });

  it('typed guesses beyond the slack are moved to its limit, with a notice', async () => {
    const s = await readyState();
    const q = s.puzzle?.questions[0];
    if (!q || !s.rules) throw new Error('no question');
    const ruler = shownRuler(q);
    const slack = s.rules.input.maxGuessOutsideRulerDecades;
    const t = gameReducer(s, { type: 'setTyped', value: 1e30 });
    expect(Math.log10(t.estimate?.value ?? Number.NaN)).toBeCloseTo(Math.log10(ruler.max) + slack, 4);
    expect(t.notice).toMatch(/was moved/);
  });
});

describe('switching units', () => {
  it('leaves a question with no answer without one', async () => {
    const s = await readyState();
    const t = gameReducer(s, { type: 'setSystem', system: 'metric' });
    expect(t.estimate).toEqual({ value: null, system: 'metric' });
  });

  it('converts the current estimate, so the value stays the same', async () => {
    const s = await readyState();
    const q = s.puzzle?.questions.find((x) => x.presentations.us);
    if (!q) throw new Error('need a question with a US version');
    const onQuestion = { ...s, receipts: s.puzzle?.questions[0]?.id === q.id ? [] : s.receipts };
    const first = s.puzzle?.questions.findIndex((x) => x.id === q.id) ?? 0;
    const guess = midGuess(q);
    const sized = {
      ...onQuestion,
      receipts: Array.from({ length: first }, () => ({}) as GuessReceipt),
      estimate: { value: guess, system: 'metric' as const },
      system: 'metric' as const,
    };
    const toUs = gameReducer(sized, { type: 'setSystem', system: 'us' });
    const factor = q.presentations.us?.fromMetric ?? 1;
    expect(toUs.estimate?.system).toBe('us');
    expect((toUs.estimate?.value ?? 0) / (guess * factor)).toBeCloseTo(1, 6);
    const back = gameReducer(toUs, { type: 'setSystem', system: 'metric' });
    expect((back.estimate?.value ?? 0) / guess).toBeCloseTo(1, 6);
  });

  it('a question with no US version stays in metric and the choice is remembered', async () => {
    const s = await readyState();
    const noUs = s.puzzle?.questions.find((x) => !x.presentations.us);
    if (!noUs) return;
    const first = s.puzzle?.questions.findIndex((x) => x.id === noUs.id) ?? 0;
    const at = { ...s, receipts: Array.from({ length: first }, () => ({}) as GuessReceipt) };
    const t = gameReducer(at, { type: 'setSystem', system: 'us' });
    expect(t.system).toBe('us');
    expect(t.estimate?.system).toBe('metric');
  });
});

describe('locking in', () => {
  it('a received receipt moves to reveal, and next moves on to the next question', async () => {
    const api = createGameApi(localTransport);
    const s = await readyState();
    const q = s.puzzle?.questions[0];
    if (!q || !s.puzzle) throw new Error('no question');
    const receipt = await api.submitGuess(s.puzzle.ref, {
      questionId: q.id,
      guess: { value: midGuess(q), system: 'metric' },
    });
    const revealed = gameReducer(s, { type: 'received', receipt });
    expect(revealed.phase).toBe('reveal');
    const nextQ = gameReducer(revealed, { type: 'next' });
    expect(nextQ.phase).toBe('ask');
    expect(nextQ.receipts).toHaveLength(1);
    expect(nextQ.estimate?.value).toBeNull();
  });

  it('after the fifth receipt, next goes to done', async () => {
    const api = createGameApi(localTransport);
    const s = await readyState();
    if (!s.puzzle) throw new Error('no puzzle');
    let state = s;
    for (const q of s.puzzle.questions) {
      const receipt = await api.submitGuess(s.puzzle.ref, {
        questionId: q.id,
        guess: { value: midGuess(q), system: 'metric' },
      });
      state = gameReducer(gameReducer(state, { type: 'received', receipt }), { type: 'next' });
    }
    expect(state.phase).toBe('done');
    expect(state.receipts).toHaveLength(s.puzzle.questions.length);
  });
});
