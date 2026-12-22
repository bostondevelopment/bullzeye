/**
 * Demonstration harvest: number of participating athletes at the five most recent Summer Olympics, from
 * Wikidata. Run with: npx tsx scripts/pipeline/build/harvest-olympics.ts
 *
 * P1132 ("number of participants") was verified via the wbsearchentities API before use; a first guess of
 * "P1339" (recalled from memory, never checked) would have been wrong. Every QID below was likewise
 * resolved by name search, never recalled, the same discipline as harvest-mountains.ts.
 *
 * Second finding: P1132 is overloaded. Most Games items carry TWO P1132 statements on the same property:
 * one counting athletes, one counting national delegations (e.g. Tokyo 2020 has both "206" and "11420").
 * Trusting the first claim returned silently picked the wrong one for three of the five editions (206,
 * 204, 204 are delegation counts, not athlete counts). The two are told apart by the P11279 ("counts")
 * qualifier, but even that is not used consistently: most editions qualify the athlete claim with
 * Q11292782 "Olympic athletics competitor", but London 2012 used the more generic Q2066131 "athlete"
 * instead for the same role. `fetchParticipants` accepts either, found by checking what each item
 * actually carries rather than assuming the one QID seen first generalizes.
 */
import { WIKIDATA_USER_AGENT } from '../adapters/wikidata.ts';
import { fetchRaw } from '../lib/raw.ts';

const GAMES: Record<string, string> = {
  Q995653: '2024 Summer Olympics',
  Q181278: '2020 Summer Olympics',
  Q8613: '2016 Summer Olympics',
  Q8577: '2012 Summer Olympics',
  Q8567: '2008 Summer Olympics',
};

// Both QIDs seen in practice for the P11279 qualifier that marks a P1132 claim as counting athletes
// (not delegations): Q11292782 "Olympic athletics competitor" and Q2066131 "athlete".
const ATHLETE_COUNTS_QIDS = new Set(['Q11292782', 'Q2066131']);

async function fetchParticipants(
  qid: string,
  label: string,
): Promise<{ qid: string; label: string; count: number; locator: string } | undefined> {
  const { text, status } = await fetchRaw({
    rawDir: 'raw',
    sourceId: 'wikidata',
    url: `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`,
    name: qid,
    ext: 'json',
    userAgent: WIKIDATA_USER_AGENT,
  });
  if (status !== 200) return undefined;
  const entity = JSON.parse(text).entities[qid];
  const claims: unknown[] = entity.claims.P1132 ?? [];
  for (const claim of claims as Array<Record<string, unknown>>) {
    const qualifierId = (claim.qualifiers as Record<string, unknown[]> | undefined)?.P11279?.[0] as
      | { datavalue?: { value?: { id?: string } } }
      | undefined;
    const countsWhat = qualifierId?.datavalue?.value?.id;
    const mainsnak = claim.mainsnak as { datavalue?: { value?: { amount?: string } } };
    const amount = mainsnak?.datavalue?.value?.amount;
    if (amount === undefined) continue;
    // A single-claim item (e.g. Paris 2024 at the time of writing) has no qualifier to check; otherwise
    // only take the claim explicitly qualified as counting athletes, never delegations.
    if (claims.length === 1 || (countsWhat !== undefined && ATHLETE_COUNTS_QIDS.has(countsWhat))) {
      return { qid, label, count: Number(amount), locator: `${qid}#${claim.id as string}` };
    }
  }
  return undefined;
}

async function main() {
  for (const [qid, label] of Object.entries(GAMES)) {
    const fact = await fetchParticipants(qid, label);
    if (fact) console.log(`${fact.qid}\t${fact.label}\t${fact.count}\t${fact.locator}`);
    else console.log(`${qid}\t${label}\tSKIP: no P1132 statement found`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
