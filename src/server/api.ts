import type { z } from 'zod';
import {
  API_VERSION,
  type ErrorBodySchema,
  GuessReceiptSchema,
  GuessRequestSchema,
  PuzzleDTOSchema,
  PuzzleModeSchema,
  type PuzzleRef,
  ScoringRulesDTOSchema,
} from '../contracts/api';
import { ApiError } from '../contracts/errors';
import { isDateKey } from '../domain/dates';
import { type LoadedBank, loadBank } from './bank';
import { evaluateGuess } from './evaluate';
import { buildPuzzle } from './puzzles';

export type Handler = (request: Request) => Promise<Response>;

const PRACTICE_SEED = /^[a-z0-9]{4,32}$/;

/**
 * The API as a pure function from Request to Response.
 * The same handler runs in the Vite dev server, in the browser for the static build, and in tests.
 */
export function createApi(bank: LoadedBank): Handler {
  return async (request) => {
    try {
      return await route(bank, request);
    } catch (err) {
      if (err instanceof ApiError) return errorResponse(err.status, err.code, err.message);
      console.error(err);
      return errorResponse(500, 'internal_error', 'Something went wrong on the server.');
    }
  };
}

async function route(bank: LoadedBank, request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const parts = path.split('/').filter(Boolean); // api, v1, ...
  if (parts[0] !== 'api' || parts[1] !== API_VERSION) {
    return errorResponse(404, 'not_found', `No route for ${path}`);
  }
  const rest = parts.slice(2);

  if (rest.length === 1 && rest[0] === 'health') {
    if (method !== 'GET') return methodNotAllowed(method);
    return json(200, { status: 'ok' });
  }
  if (rest.length === 1 && rest[0] === 'scoring') {
    if (method !== 'GET') return methodNotAllowed(method);
    return json(200, ScoringRulesDTOSchema.parse(bank.rules));
  }

  if (rest[0] === 'puzzles' && rest.length >= 3) {
    const modeParse = PuzzleModeSchema.safeParse(rest[1]);
    if (!modeParse.success) return errorResponse(404, 'not_found', `Unknown puzzle mode ${rest[1]}`);
    const ref: PuzzleRef = { mode: modeParse.data, key: decodeURIComponent(rest[2] ?? '') };
    validateKey(ref);

    if (rest.length === 3) {
      if (method !== 'GET') return methodNotAllowed(method);
      return json(200, PuzzleDTOSchema.parse(buildPuzzle(bank, ref)));
    }
    if (rest.length === 4 && rest[3] === 'answers') {
      if (method !== 'POST') return methodNotAllowed(method);
      const body = await readJson(request);
      const parsed = GuessRequestSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse(
          400,
          'invalid_request',
          parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        );
      }
      return json(200, GuessReceiptSchema.parse(evaluateGuess(bank, ref, parsed.data)));
    }
  }
  return errorResponse(404, 'not_found', `No route for ${method} ${path}`);
}

function validateKey(ref: PuzzleRef): void {
  if (ref.mode === 'daily' && !isDateKey(ref.key)) {
    throw new ApiError(400, 'invalid_date', 'Daily puzzles are keyed by date, YYYY-MM-DD');
  }
  if (ref.mode === 'practice' && !PRACTICE_SEED.test(ref.key)) {
    throw new ApiError(400, 'invalid_seed', 'Practice seeds are 4 to 32 lowercase letters or digits');
  }
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, 'invalid_json', 'Request body must be JSON');
  }
}

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

const errorResponse = (status: number, code: string, message: string): Response =>
  json(status, { error: { code, message } } satisfies z.infer<typeof ErrorBodySchema>);

const methodNotAllowed = (method: string): Response =>
  errorResponse(405, 'method_not_allowed', `${method} is not allowed here`);

/** The default API, loaded from data/. Fails fast if a bank is invalid. */
export const api: Handler = createApi(loadBank());
