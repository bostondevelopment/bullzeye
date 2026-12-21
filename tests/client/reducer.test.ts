import { describe, expect, it } from 'vitest';
import { createGameApi } from '../../src/client/api/gameApi';
import { localTransport } from '../../src/client/api/transports';
import { type GameState, gameReducer, initialState } from '../../src/client/state/reducer';
import type { GuessReceipt, PuzzleDTO, ScoringRulesDTO } from '../../src/contracts/api';

/** A guess in the middle of a question's metric ruler, so it is always in range. */
const midGuess = (q: PuzzleDTO['questions'][number]) => {
  const { minExp, maxExp } = q.presentations.metric.ruler;
  return 10 ** ((minExp + maxExp) / 2);
};

const DAY = '2026-12-20';

async function loadFixtures(): Promise<{ puzzle: PuzzleDTO; rules: ScoringRulesDTO }> {
  const api = createGameApi(localTransport);
  return { puzzle: await api.getDailyPuzzle(DAY), rules: await api.getScoringRules() };
}

async function readyState(receipts: GuessReceipt[] = []): Promise<GameState> {
  const { puzzle, rules } = await loadFixtures();
  return gameReducer(initialState, { type: 'loaded', puzzle, rules, receipts });
}

describe('loading', () => {
  it('starts on the first question with an estimate in the chosen system', async () => {
    const s = await readyState();
    expect(s.phase).toBe('ask');
    expect(s.receipts).toHaveLength(0);
    expect(s.estimate).not.toBeNull();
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
    const s = gameReducer(initialState, { type: 'loaded', puzzle, rules, receipts });
    expect(s.phase).toBe('done');
  });
});

describe('estimate', () => {
  it('slider position maps onto the ruler, log scale', async () => {
    const s = await readyState();
    const q = s.puzzle?.questions[0];
    if (!q) throw new Error('no question');
    const { minExp, maxExp } = q.presentations.us?.ruler ?? q.presentations.metric.ruler;
    const mid = gameReducer(s, { type: 'setSlider', position: 0.5 });
    expect(mid.estimate?.value).toBeCloseTo(10 ** ((minExp + maxExp) / 2), -1);
    const low = gameReducer(s, { type: 'setSlider', position: -5 });
    expect(low.estimate?.value).toBeCloseTo(10 ** minExp, 6);
  });

  it('typed guesses outside the ruler are moved onto it, with a notice', async () => {
    const s = await readyState();
    const t = gameReducer(s, { type: 'setTyped', value: 1e30 });
    const q = s.puzzle?.questions[0];
    if (!q || !t.estimate) throw new Error('no estimate');
    const { maxExp } = (t.estimate.system === 'us' && q.presentations.us ? q.presentations.us : q.presentations.metric)
      .ruler;
    expect(t.estimate.value).toBe(10 ** maxExp);
    expect(t.notice).toMatch(/was moved/);
  });
});

describe('switching units', () => {
  it('converts the current estimate, so the value stays the same', async () => {
    const s = await readyState();
    const q = s.puzzle?.questions.find((x) => x.presentations.us);
    if (!q) throw new Error('need a question with a US version');
    const onQuestion = { ...s, receipts: s.puzzle?.questions[0]?.id === q.id ? [] : s.receipts };
    const first = s.puzzle?.questions.findIndex((x) => x.id === q.id) ?? 0;
    const sized = {
      ...onQuestion,
      receipts: Array.from({ length: first }, () => ({}) as GuessReceipt),
      estimate: { value: 100, system: 'metric' as const },
      system: 'metric' as const,
    };
    const toUs = gameReducer(sized, { type: 'setSystem', system: 'us' });
    const factor = q.presentations.us?.fromMetric ?? 1;
    expect(toUs.estimate?.system).toBe('us');
    expect(toUs.estimate?.value).toBeCloseTo(100 * factor, 0);
    const back = gameReducer(toUs, { type: 'setSystem', system: 'metric' });
    expect(back.estimate?.value).toBeCloseTo(100, 6);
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
    const receipt = await api.submitGuess(s.puzzle.ref, { questionId: q.id, guess: { value: 100, system: 'metric' } });
    const revealed = gameReducer(s, { type: 'received', receipt });
    expect(revealed.phase).toBe('reveal');
    const nextQ = gameReducer(revealed, { type: 'next' });
    expect(nextQ.phase).toBe('ask');
    expect(nextQ.receipts).toHaveLength(1);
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
