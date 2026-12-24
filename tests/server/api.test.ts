import { describe, expect, it } from 'vitest';
import { API_BASE, GuessReceiptSchema, PuzzleDTOSchema, ScoringRulesDTOSchema } from '../../src/contracts/api';
import { toPosition } from '../../src/domain/scale';
import { createApi } from '../../src/server/api';
import { loadBank } from '../../src/server/bank';

const api = createApi(loadBank());
const DAY = '2026-12-20';

const call = (method: string, path: string, body?: unknown) => {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  return api(new Request(`http://localhost${path}`, init));
};

describe('GET routes', () => {
  it('health', async () => {
    const r = await call('GET', `${API_BASE}/health`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ status: 'ok' });
  });

  it('scoring rules match the contract', async () => {
    const r = await call('GET', `${API_BASE}/scoring`);
    const body = await r.json();
    expect(ScoringRulesDTOSchema.parse(body)).toBeTruthy();
  });

  it('daily puzzle matches the contract and contains no answers', async () => {
    const r = await call('GET', `${API_BASE}/puzzles/daily/${DAY}`);
    expect(r.status).toBe(200);
    const body = await r.json();
    const puzzle = PuzzleDTOSchema.parse(body);
    expect(puzzle.ref).toEqual({ mode: 'daily', key: DAY });
    expect(puzzle.questions).toHaveLength(5);
    const text = JSON.stringify(body);
    expect(text).not.toMatch(/"truths"|"truth"|"fact"/);
  });

  it('daily puzzle is deterministic for a date', async () => {
    const a = await (await call('GET', `${API_BASE}/puzzles/daily/${DAY}`)).json();
    const b = await (await call('GET', `${API_BASE}/puzzles/daily/${DAY}`)).json();
    expect(a).toEqual(b);
  });

  it('practice puzzle carries no puzzle number', async () => {
    const body = await (await call('GET', `${API_BASE}/puzzles/practice/abcd1234`)).json();
    expect(PuzzleDTOSchema.parse(body).number).toBeNull();
  });
});

describe('POST answers', () => {
  it('returns a receipt that reveals the truth', async () => {
    const puzzle = PuzzleDTOSchema.parse(await (await call('GET', `${API_BASE}/puzzles/daily/${DAY}`)).json());
    const q = puzzle.questions.find((x) => x.presentations.us) ?? puzzle.questions[0];
    if (!q) throw new Error('no question');
    const r = await call('POST', `${API_BASE}/puzzles/daily/${DAY}/answers`, {
      questionId: q.id,
      guess: { value: q.presentations.metric.ruler.max, system: 'metric' },
    });
    expect(r.status).toBe(200);
    const receipt = GuessReceiptSchema.parse(await r.json());
    expect(receipt.questionId).toBe(q.id);
    expect(receipt.truth.metric).toBeGreaterThan(0);
    expect(receipt.score.total).toBeGreaterThanOrEqual(0);
  });

  it('no answer scores nothing but still reveals the truth, and leaving the guess out is an error', async () => {
    const puzzle = PuzzleDTOSchema.parse(await (await call('GET', `${API_BASE}/puzzles/daily/${DAY}`)).json());
    const path = `${API_BASE}/puzzles/daily/${DAY}/answers`;
    for (const q of puzzle.questions) {
      const receipt = GuessReceiptSchema.parse(
        await (await call('POST', path, { questionId: q.id, guess: null })).json(),
      );
      expect(receipt.guess).toBeNull();
      expect(receipt.score).toMatchObject({ accuracy: 0, total: 0, exactAccuracy: 0 });
      expect(receipt.truth.metric).toBeGreaterThan(0);
    }
    expect((await call('POST', path, { questionId: puzzle.questions[0]?.id })).status).toBe(400);
  });

  it('rejects a question that is not in the puzzle (422)', async () => {
    const r = await call('POST', `${API_BASE}/puzzles/daily/${DAY}/answers`, {
      questionId: 'not-a-question',
      guess: { value: 5, system: 'metric' },
    });
    expect(r.status).toBe(422);
    expect((await r.json()).error.code).toBe('question_not_in_puzzle');
  });

  it('rejects a US guess for a question with no US version (422)', async () => {
    const puzzle = PuzzleDTOSchema.parse(await (await call('GET', `${API_BASE}/puzzles/practice/zzzz9999`)).json());
    const noUs = puzzle.questions.find((x) => !x.presentations.us);
    if (!noUs) return;
    const r = await call('POST', `${API_BASE}/puzzles/practice/zzzz9999/answers`, {
      questionId: noUs.id,
      guess: { value: 5, system: 'us' },
    });
    expect(r.status).toBe(422);
    expect((await r.json()).error.code).toBe('system_unavailable');
  });

  it('rejects a guess far outside the ruler (422)', async () => {
    const puzzle = PuzzleDTOSchema.parse(await (await call('GET', `${API_BASE}/puzzles/daily/${DAY}`)).json());
    const q = puzzle.questions[0];
    if (!q) throw new Error('no question');
    const r = await call('POST', `${API_BASE}/puzzles/daily/${DAY}/answers`, {
      questionId: q.id,
      guess: { value: 1e30, system: 'metric' },
    });
    expect(r.status).toBe(422);
    expect((await r.json()).error.code).toBe('guess_out_of_range');
  });

  it('scores a guess slightly past the ruler as typed, and flags it', async () => {
    const puzzle = PuzzleDTOSchema.parse(await (await call('GET', `${API_BASE}/puzzles/daily/${DAY}`)).json());
    const q = puzzle.questions[0];
    if (!q) throw new Error('no question');
    const ruler = q.presentations.metric.ruler;
    const typed = ruler.max * 3;
    const r = await call('POST', `${API_BASE}/puzzles/daily/${DAY}/answers`, {
      questionId: q.id,
      guess: { value: typed, system: 'metric' },
    });
    const receipt = GuessReceiptSchema.parse(await r.json());
    expect(receipt.guess?.outsideRuler).toBe(true);
    expect(receipt.guess?.value).toBeCloseTo(typed, -(Math.floor(Math.log10(typed)) - 5));
    const expectedDistance = Math.abs(toPosition(typed, ruler) - toPosition(receipt.truth.metric, ruler));
    expect(receipt.score.distance).toBeCloseTo(expectedDistance, 5);
    expect(receipt.score.scoringVersion).toBe('normalized-v2');
  });
});

describe('errors', () => {
  it('bad date is 400', async () => {
    const r = await call('GET', `${API_BASE}/puzzles/daily/20-12-2026`);
    expect(r.status).toBe(400);
    expect((await r.json()).error.code).toBe('invalid_date');
  });
  it('bad seed is 400', async () => {
    expect((await call('GET', `${API_BASE}/puzzles/practice/x`)).status).toBe(400);
  });
  it('invalid JSON body is 400', async () => {
    const r = await call('POST', `${API_BASE}/puzzles/daily/${DAY}/answers`, '{not json');
    expect(r.status).toBe(400);
    expect((await r.json()).error.code).toBe('invalid_json');
  });
  it('an invalid body is 400 with the field named', async () => {
    const r = await call('POST', `${API_BASE}/puzzles/daily/${DAY}/answers`, {
      questionId: 'x',
      guess: { value: -1, system: 'us' },
    });
    expect(r.status).toBe(400);
    expect((await r.json()).error.message).toMatch(/guess\.value/);
  });
  it('wrong method is 405 and unknown path is 404', async () => {
    expect((await call('POST', `${API_BASE}/health`)).status).toBe(405);
    expect((await call('GET', '/nope')).status).toBe(404);
  });
});
