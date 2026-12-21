import type { z } from 'zod';
import {
  API_BASE,
  ErrorBodySchema,
  type GuessReceipt,
  GuessReceiptSchema,
  type GuessRequest,
  type PuzzleDTO,
  PuzzleDTOSchema,
  type PuzzleRef,
  type ScoringRulesDTO,
  ScoringRulesDTOSchema,
} from '../../contracts/api';
import { ApiError } from '../../contracts/errors';

/** A way to send one request and get one Response. Either HTTP to a server, or the API in-process. */
export type Transport = (method: 'GET' | 'POST', path: string, body?: unknown) => Promise<Response>;

/** What the UI needs from the game backend. Components depend on this, never on fetch. */
export interface GameApi {
  getScoringRules(): Promise<ScoringRulesDTO>;
  getDailyPuzzle(date: string): Promise<PuzzleDTO>;
  getPracticePuzzle(seed: string): Promise<PuzzleDTO>;
  submitGuess(ref: PuzzleRef, request: GuessRequest): Promise<GuessReceipt>;
}

export function createGameApi(transport: Transport): GameApi {
  async function call<T>(schema: z.ZodType<T>, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const response = await transport(method, path, body);
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const parsed = ErrorBodySchema.safeParse(payload);
      if (parsed.success) throw new ApiError(response.status, parsed.data.error.code, parsed.data.error.message);
      throw new ApiError(response.status, 'unexpected_response', `Unexpected ${response.status} response`);
    }
    return schema.parse(payload);
  }

  return {
    getScoringRules: () => call(ScoringRulesDTOSchema, 'GET', `${API_BASE}/scoring`),
    getDailyPuzzle: (date) => call(PuzzleDTOSchema, 'GET', `${API_BASE}/puzzles/daily/${encodeURIComponent(date)}`),
    getPracticePuzzle: (seed) =>
      call(PuzzleDTOSchema, 'GET', `${API_BASE}/puzzles/practice/${encodeURIComponent(seed)}`),
    submitGuess: (ref, request) =>
      call(
        GuessReceiptSchema,
        'POST',
        `${API_BASE}/puzzles/${ref.mode}/${encodeURIComponent(ref.key)}/answers`,
        request,
      ),
  };
}
