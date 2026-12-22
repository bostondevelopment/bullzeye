/**
 * Builds data/units.json -- every spelling a player might type for a unit, keyed by the unit code as it
 * appears in a question's `presentation.unit` -- from data/canon/unit.csv, the single authoritative place
 * that list is kept. src/domain/format.ts reads this file instead of hand-duplicating the list in code.
 *
 * Run with: npx tsx scripts/pipeline/build/export-units.ts
 */
import { writeFile } from 'node:fs/promises';
import { loadCanon } from '../lib/files.ts';

async function main() {
  const t = await loadCanon('data/canon');
  const out: Record<string, string[]> = {};
  for (const u of [...t.units].sort((a, b) => a.code.localeCompare(b.code))) {
    out[u.code] = [u.code, ...u.synonyms];
  }
  await writeFile('data/units.json', `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  console.log(`Exported ${Object.keys(out).length} unit(s) to data/units.json.`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
