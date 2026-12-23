/**
 * Harvest: real award-win counts via the Wikipedia wikitext adapter, replacing the Wikidata P166 stub that
 * was shipped `disputed` (see build-pilot-canon-2.ts for that finding). Confirms the fix on the same three
 * artists the Wikidata undercount was first found on, plus one Oscar/Emmy example (Meryl Streep) to prove
 * the same adapter generalizes across award families, not just Grammys.
 *
 * Real finding: the first attempt used "Beyoncé" (her main biography page) as the page title and got
 * nothing back, because the awards infobox lives on the dedicated "List of awards and nominations
 * received by Beyoncé" page, not the main article — the same per-page-title care that QIDs need, applied
 * to Wikipedia page titles instead of Wikidata QIDs.
 *
 * Run with: npx tsx scripts/pipeline/build/harvest-awards.ts
 */
import { fetchAwardCount } from '../adapters/wikipedia-wikitext.ts';

const GRAMMY = ['Grammy Awards'];
const OSCAR = ['Academy Awards'];
const EMMY = ['Emmy Awards', 'Primetime Emmy'];

async function main() {
  console.log('--- Grammy wins (replacing the disputed Wikidata P166 stub) ---');
  for (const [page, label] of [
    ['List of awards and nominations received by Beyoncé', 'Beyoncé'],
    ['List of awards and nominations received by Quincy Jones', 'Quincy Jones'],
    ['List of awards and nominations received by Alison Krauss', 'Alison Krauss'],
  ] as const) {
    const r = await fetchAwardCount(page, GRAMMY, ['Grammy']);
    console.log(`${label}\t${r ? `${r.wins} wins (${r.method})` : 'NOT FOUND'}`);
  }

  console.log('--- Oscar + Emmy wins, same adapter, different award family (Meryl Streep) ---');
  const oscar = await fetchAwardCount('List of awards and nominations received by Meryl Streep', OSCAR);
  console.log(`Meryl Streep Academy Awards\t${oscar ? `${oscar.wins} wins (${oscar.method})` : 'NOT FOUND'}`);
  const emmy = await fetchAwardCount('List of awards and nominations received by Meryl Streep', EMMY);
  console.log(`Meryl Streep Emmy Awards\t${emmy ? `${emmy.wins} wins (${emmy.method})` : 'NOT FOUND'}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
