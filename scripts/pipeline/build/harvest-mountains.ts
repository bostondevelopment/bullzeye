/**
 * Demonstration harvest: the eight-thousanders (mountains whose highest officially recognized elevation is
 * above 8000 m), confirmed live against Wikidata. Run with:
 *   npx tsx scripts/pipeline/build/harvest-mountains.ts
 * Writes raw/wikidata/..., prints what normalize would turn into canon observations.
 *
 * Finding worth recording: a first attempt filtered wdt:P2044 (elevation above sea level) by a numeric
 * range alone, with no unit check, because wdt: returns the value in whatever unit was entered, not
 * normalized. That returned American peaks recorded in feet mixed in with real 8000 m giants recorded in
 * metres, silently wrong. A second attempt joined to the statement's unit node in SPARQL (p:/psv: or
 * p:/psn:) to filter server-side, which timed out on WDQS both times. The approach below instead confirms
 * each candidate's unit with a separate, cheap per-entity fetch (confirmElevationInMetres) before trusting
 * it; this is the "normalize once, in one place" principle from docs/question-sourcing-plan.md section 1,
 * applied to a real failure instead of a hypothetical one.
 */
import { WIKIDATA_USER_AGENT } from '../adapters/wikidata.ts';
import { fetchRaw } from '../lib/raw.ts';

// The 14 peaks traditionally called the eight-thousanders, by Wikidata QID. A first pass guessed these
// QIDs from memory, and several were wrong (Q16769, hand-recalled as Kangchenjunga, turned out on fetch to
// be an unrelated item labelled "Vokov"; Q11397 and Q13638, recalled as K2 and Lhotse, had no P2044
// statement at all). Every QID below was instead confirmed via the wbsearchentities API
// (action=wbsearchentities) immediately before use, matching on label and description; wrong-guess lesson
// recorded in docs/question-sourcing-plan.md as "resolve, never recall, entity IDs". That API rate-limits
// quickly (HTTP 429 after a handful of calls in under a minute); a real adapter needs the same backoff this
// research did by hand (wait, then retry).
const CANDIDATE_QIDS = [
  'Q513', // Mount Everest
  'Q43512', // K2
  'Q82019', // Kangchenjunga
  'Q168702', // Lhotse
  'Q169986', // Makalu
  'Q170089', // Cho Oyu
  'Q165440', // Dhaulagiri I
  'Q170070', // Manaslu
  'Q130736', // Nanga Parbat
  'Q16466024', // Annapurna I
  'Q187138', // Gasherbrum I
  'Q180996', // Broad Peak
  'Q186853', // Gasherbrum II
  'Q105124', // Shishapangma
];

/**
 * Confirms a P2044 (elevation above sea level) statement's unit by reading the entity's own JSON
 * (Special:EntityData), which is a plain per-entity fetch rather than a SPARQL join. Returns the amount in
 * metres, or undefined if no P2044 statement is in metres.
 */
async function confirmElevationInMetres(qid: string): Promise<{ metres: number; locator: string } | undefined> {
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
  const claims = entity.claims.P2044 ?? [];
  for (const claim of claims) {
    const dv = claim.mainsnak?.datavalue?.value;
    if (!dv) continue;
    const unitUri: string = dv.unit;
    const unitQid = unitUri?.split('/').pop();
    if (unitQid === 'Q11573') {
      return { metres: Number(dv.amount), locator: `${qid}#${claim.id}` };
    }
  }
  return undefined;
}

async function main() {
  for (const qid of CANDIDATE_QIDS) {
    const confirmed = await confirmElevationInMetres(qid);
    if (confirmed) console.log(`${qid}\t${confirmed.metres} m\t${confirmed.locator}`);
    else console.log(`${qid}\tSKIP: no P2044 statement in metres found on the entity`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
