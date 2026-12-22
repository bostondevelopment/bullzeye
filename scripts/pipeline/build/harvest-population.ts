/**
 * Demonstration harvest: country populations, from Wikidata, with their point-in-time qualifier read as
 * `asOf`. This is the second pilot slice (after harvest-mountains.ts), chosen because population is
 * explicitly time-sensitive, which exercises the `asOf` field the plan requires for anything that changes.
 * Run with: npx tsx scripts/pipeline/build/harvest-population.ts
 *
 * QIDs were resolved with wbsearchentities immediately before use (never recalled from memory), the same
 * lesson harvest-mountains.ts records.
 */
import { WIKIDATA_USER_AGENT } from '../adapters/wikidata.ts';
import { fetchRaw } from '../lib/raw.ts';

/**
 * Wikidata time values carry a precision code (11 = day, 10 = month, 9 = year) and always zero-pad the
 * parts below that precision ("+2021-00-00T00:00:00Z" for a year-only date). Our asOf format (YYYY,
 * YYYY-MM or YYYY-MM-DD) needs those zero parts trimmed off, keyed by the precision rather than guessed
 * from the zeros alone (a real 00 day is impossible, but trusting that over precision would be fragile).
 */
function isoDateFromWikidataTime(time: string, precision: number | undefined): string {
  const [, y, m, d] = /^\+?(-?\d+)-(\d{2})-(\d{2})/.exec(time) ?? [];
  if (!y) throw new Error(`could not read a date from "${time}"`);
  if (precision !== undefined && precision <= 9) return y;
  if (precision === 10) return `${y}-${m}`;
  return `${y}-${m}-${d}`;
}

const COUNTRIES: Record<string, string> = {
  Q17: 'Japan',
  Q145: 'United Kingdom',
  Q155: 'Brazil',
  Q1033: 'Nigeria',
  Q79: 'Egypt',
};

interface PopulationFact {
  qid: string;
  label: string;
  population: number;
  asOf: string | undefined;
  locator: string;
}

/** Reads P1082 (population) from the entity's own JSON, preferring the statement with the latest P585
 * (point in time) qualifier, since most items carry several (one per census or estimate). */
async function fetchLatestPopulation(qid: string, label: string): Promise<PopulationFact | undefined> {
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
  const claims = entity.claims.P1082 ?? [];
  let best: { amount: number; asOf: string | undefined; id: string } | undefined;
  for (const claim of claims) {
    const dv = claim.mainsnak?.datavalue?.value;
    if (!dv) continue;
    const pointInTime = claim.qualifiers?.P585?.[0]?.datavalue?.value?.time as string | undefined;
    const precision = claim.qualifiers?.P585?.[0]?.datavalue?.value?.precision as number | undefined;
    const asOf = pointInTime ? isoDateFromWikidataTime(pointInTime, precision) : undefined;
    if (!best || (asOf && (!best.asOf || asOf > best.asOf))) {
      best = { amount: Number(dv.amount), asOf, id: claim.id };
    }
  }
  if (!best) return undefined;
  return { qid, label, population: best.amount, asOf: best.asOf, locator: `${qid}#${best.id}` };
}

async function main() {
  for (const [qid, label] of Object.entries(COUNTRIES)) {
    const fact = await fetchLatestPopulation(qid, label);
    if (fact)
      console.log(
        `${fact.qid}\t${fact.label}\t${fact.population.toLocaleString()}\tasOf=${fact.asOf}\t${fact.locator}`,
      );
    else console.log(`${qid}\t${label}\tSKIP: no P1082 statement found`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
