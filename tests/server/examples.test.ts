import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ErrorBodySchema, GuessReceiptSchema, PuzzleDTOSchema, ScoringRulesDTOSchema } from '../../src/contracts/api';

/** The documented examples must match the schemas. If they drift, run `npm run api:examples`. */
const dir = join(process.cwd(), 'docs', 'api', 'examples');

describe('documented API examples', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

  it('there are examples', () => expect(files.length).toBeGreaterThan(5));

  for (const file of files) {
    it(`${file} matches its schema`, () => {
      const example = JSON.parse(readFileSync(join(dir, file), 'utf8')) as { status: number; body: unknown };
      if (example.status >= 400) {
        expect(ErrorBodySchema.parse(example.body)).toBeTruthy();
        return;
      }
      if (file.startsWith('scoring')) ScoringRulesDTOSchema.parse(example.body);
      else if (file.includes('puzzle')) PuzzleDTOSchema.parse(example.body);
      else if (file.includes('answer')) GuessReceiptSchema.parse(example.body);
      else expect(example.body).toBeTruthy();
    });
  }
});
