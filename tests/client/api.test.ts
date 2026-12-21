import { describe, expect, it } from 'vitest';
import { createGameApi } from '../../src/client/api/gameApi';
import { localTransport } from '../../src/client/api/transports';
import { ApiError } from '../../src/contracts/errors';

const api = createGameApi(localTransport);

describe('client API over the in-page transport', () => {
  it('parses rules and puzzles through the contract', async () => {
    const rules = await api.getScoringRules();
    expect(rules.questionsPerPuzzle).toBe(5);
    const puzzle = await api.getDailyPuzzle('2026-12-20');
    expect(puzzle.questions).toHaveLength(rules.questionsPerPuzzle);
  });

  it('turns server errors into ApiError with the code and message', async () => {
    const err = await api.getDailyPuzzle('20-12-2026').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('invalid_date');
    expect((err as ApiError).status).toBe(400);
  });

  it('a practice puzzle has a number of null and a daily one does not', async () => {
    expect((await api.getPracticePuzzle('abcd1234')).number).toBeNull();
    expect((await api.getDailyPuzzle('2026-12-20')).number).not.toBeNull();
  });
});
