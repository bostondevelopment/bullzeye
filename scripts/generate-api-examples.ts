/**
 * Regenerates docs/api/examples/*.json by calling the real API handler.
 * The examples are the documented request and response shapes. Tests check them against the schemas.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { api } from '../src/server/index';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'docs', 'api', 'examples');
mkdirSync(outDir, { recursive: true });

const DAY = '2026-12-20';
const SEED = 'example01';

interface Exchange {
  method: 'GET' | 'POST';
  path: string;
  body?: unknown;
  status: number;
  response: unknown;
}

async function call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Exchange> {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  const request = new Request(`http://localhost${path}`, init);
  const response = await api(request);
  return { method, path, body, status: response.status, response: await response.json() };
}

const write = (file: string, ex: Exchange) => {
  const payload = {
    request: { method: ex.method, path: ex.path, body: ex.body ?? null },
    status: ex.status,
    body: ex.response,
  };
  writeFileSync(join(outDir, file), `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`${ex.status} ${ex.method} ${ex.path} -> ${file}`);
};

const main = async () => {
  write('health.get.json', await call('GET', '/api/v1/health'));
  write('scoring.get.json', await call('GET', '/api/v1/scoring'));
  const daily = await call('GET', `/api/v1/puzzles/daily/${DAY}`);
  write('daily-puzzle.get.json', daily);
  write('practice-puzzle.get.json', await call('GET', `/api/v1/puzzles/practice/${SEED}`));

  // Pick a question from the day's puzzle that has a US variant, so the example is valid.
  const puzzle = daily.response as {
    questions: {
      id: string;
      presentations: { us?: { ruler: { scale: 'linear' | 'log'; min: number; max: number } } };
    }[];
  };
  const q = puzzle.questions.find((x) => x.presentations.us);
  if (!q?.presentations.us) throw new Error('no US question in the example puzzle');
  const { scale, min, max } = q.presentations.us.ruler;
  const mid = scale === 'log' ? Math.sqrt(min * max) : (min + max) / 2;

  write(
    'daily-answer.post.json',
    await call('POST', `/api/v1/puzzles/daily/${DAY}/answers`, {
      questionId: q.id,
      guess: { value: mid, system: 'us' },
    }),
  );
  write('error-bad-date.get.json', await call('GET', '/api/v1/puzzles/daily/20-12-2026'));
  write(
    'error-out-of-range.post.json',
    await call('POST', `/api/v1/puzzles/daily/${DAY}/answers`, {
      questionId: q.id,
      guess: { value: 1e30, system: 'us' },
    }),
  );
};

void main();
