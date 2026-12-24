import { describe, expect, it } from 'vitest';
import { createGameApi } from '../../src/client/api/gameApi';
import { localTransport } from '../../src/client/api/transports';
import { gameReducer, initialState } from '../../src/client/state/reducer';
import { revealViewOf } from '../../src/client/state/selectors';
import { RESULTS_HASH, urlChangeFor } from '../../src/client/state/useResultsUrl';
import type { GuessReceipt, QuestionDTO } from '../../src/contracts/api';
import { QuestionBankSchema } from '../../src/contracts/banks';
import { checkSources, loadBank } from '../../src/server/bank';

describe('the address for each screen', () => {
  it('is the results one only for a finished daily', () => {
    expect(urlChangeFor('done', 'daily', '', true)).toEqual({ how: 'push', hash: RESULTS_HASH });
    expect(urlChangeFor('done', 'practice', '', true)).toBeNull();
    expect(urlChangeFor('ask', 'practice', RESULTS_HASH, true)).toEqual({ how: 'push', hash: '' });
    expect(urlChangeFor('done', 'daily', RESULTS_HASH, true)).toBeNull();
  });
  it('is corrected in place on the first screen of a visit', () => {
    expect(urlChangeFor('done', 'daily', '', false)?.how).toBe('replace');
    expect(urlChangeFor('intro', 'daily', RESULTS_HASH, false)).toEqual({ how: 'replace', hash: '' });
  });
  it('waits while a puzzle loads, or has failed to', () => {
    expect(urlChangeFor('loading', 'daily', RESULTS_HASH, false)).toBeNull();
    expect(urlChangeFor('error', 'daily', RESULTS_HASH, true)).toBeNull();
  });
});

it('going home keeps the units and drops the round', () => {
  const s = gameReducer({ ...initialState, phase: 'done', system: 'metric' }, { type: 'home' });
  expect(s).toMatchObject({ phase: 'intro', system: 'metric', puzzle: null, receipts: [] });
});

describe('facts and sources', () => {
  const question: QuestionDTO = {
    id: 'q',
    short: 'Q',
    presentations: { metric: { prompt: 'How many?', unit: 'count', ruler: { scale: 'log', min: 1, max: 100 } } },
  };
  const receipt = (fact: string, sources?: GuessReceipt['sources']): GuessReceipt => ({
    ref: { mode: 'daily', key: '2026-12-20' },
    questionId: 'q',
    guess: null,
    truth: { metric: 10 },
    fact: { metric: fact },
    ...(sources ? { sources } : {}),
    score: { accuracy: 0, total: 0 },
  });
  const link = { title: 'Wikipedia: Ten', url: 'https://en.wikipedia.org/wiki/10' };

  it('keeps a real fact and its links', () => {
    expect(revealViewOf(receipt('Ten is a number.', [link]), question, 'us')).toMatchObject({
      funFact: 'Ten is a number.',
      sources: [link],
    });
  });
  it('treats a line that only names a source as a source, not a fact', () => {
    const line = 'Source: World Bank, total population, 2021.';
    expect(revealViewOf(receipt(line, [link]), question, 'us')).toMatchObject({ funFact: null, sources: [link] });
    // saved before links were sent: the name still shows
    expect(revealViewOf(receipt(line), question, 'us').sources).toEqual([
      { title: 'World Bank, total population, 2021' },
    ]);
  });
  it('shows no source when none is recorded', () => {
    expect(revealViewOf(receipt('Ten is a number.'), question, 'us').sources).toEqual([]);
  });

  it('are recorded for every question in the bank', () => {
    const { questions, sources } = loadBank();
    expect(questions.filter((q) => !sources[q.id]).map((q) => q.id)).toEqual([]);
  });

  it('are sent with a scored guess, and never with the puzzle', async () => {
    const api = createGameApi(localTransport);
    const puzzle = await api.getDailyPuzzle('2026-12-20');
    const { sources } = loadBank();
    let sent = 0;
    for (const q of puzzle.questions) {
      const r = await api.submitGuess(puzzle.ref, { questionId: q.id, guess: null });
      expect(r.sources).toEqual(sources[q.id]);
      if (r.sources) sent++;
    }
    expect(sent).toBeGreaterThan(0);
    // read raw, since the client's schema would drop a field it does not know
    const raw = await (await localTransport('GET', '/api/v1/puzzles/daily/2026-12-20')).text();
    expect(raw).not.toMatch(/"(sources|fact|truth)"/);
  });

  it('are only listed for questions that exist', () => {
    const questions = QuestionBankSchema.parse({ schemaVersion: 1, questions: [] });
    expect(checkSources({ ghost: [link] }, questions)).toEqual(['[sources] unknown question ghost']);
  });
});
