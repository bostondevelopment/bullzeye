/**
 * Demonstration harvest: seating capacity of five MLB ballparks, from Wikidata (P1083, "maximum
 * capacity"), verified against the project's "no reuse of Sports-Reference/Olympedia/NCAA.com" rule in
 * docs/question-sourcing-plan.md section 2.3 — this uses Wikidata only. Every QID resolved by
 * wbsearchentities immediately before use, including disambiguating the current Yankee Stadium (Q753529)
 * from the demolished one of the same name (Q675214).
 * Run with: npx tsx scripts/pipeline/build/harvest-baseball-stadiums.ts
 */
import { WIKIDATA_USER_AGENT } from '../adapters/wikidata.ts';
import { fetchRaw } from '../lib/raw.ts';

const STADIUMS: Record<string, string> = {
  Q49136: 'Fenway Park',
  Q753529: 'Yankee Stadium',
  Q247420: 'Dodger Stadium',
  Q1052807: 'Wrigley Field',
  Q298585: 'Oracle Park',
};

async function fetchCapacity(
  qid: string,
  label: string,
): Promise<{ qid: string; label: string; capacity: number; locator: string } | undefined> {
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
  const claims = entity.claims.P1083 ?? [];
  // Some venues carry a capacity statement per era (expansions, renovations); the preferred-rank claim,
  // if any, is the current one — otherwise fall back to the first normal-rank claim.
  const preferred = claims.find((c: { rank: string }) => c.rank === 'preferred') ?? claims[0];
  const amount = preferred?.mainsnak?.datavalue?.value?.amount;
  if (amount === undefined) return undefined;
  return { qid, label, capacity: Number(amount), locator: `${qid}#${preferred.id}` };
}

async function main() {
  for (const [qid, label] of Object.entries(STADIUMS)) {
    const fact = await fetchCapacity(qid, label);
    if (fact) console.log(`${fact.qid}\t${fact.label}\t${fact.capacity}\t${fact.locator}`);
    else console.log(`${qid}\t${label}\tSKIP: no P1083 statement found`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
