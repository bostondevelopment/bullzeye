/**
 * First use of the reusable harvester (docs/question-sourcing-plan.md section 12.3): three topics reusing
 * patterns already proven correct by the pilot, each supplying only a QID list and a property id.
 * Run with: npx tsx scripts/pipeline/build/harvest-batch-3.ts
 */
import { harvestSimpleQuantity } from '../lib/wikidata-harvest.ts';

// All QIDs below were resolved via wbsearchentities immediately before use, never recalled from memory —
// the standing rule from harvest-mountains.ts.
const BUILDINGS = [
  { qid: 'Q12495', label: 'Burj Khalifa' },
  { qid: 'Q18547', label: 'Shanghai Tower' },
  { qid: 'Q189476', label: 'Abraj Al Bait' },
  { qid: 'Q1077308', label: 'Ping An Finance Centre' },
  { qid: 'Q494895', label: 'Lotte World Tower' },
];

const COUNTRIES = [
  { qid: 'Q148', label: 'China' },
  { qid: 'Q668', label: 'India' },
  { qid: 'Q30', label: 'United States' },
  { qid: 'Q252', label: 'Indonesia' },
  { qid: 'Q843', label: 'Pakistan' },
];

const NFL_STADIUMS = [
  { qid: 'Q860790', label: 'Lambeau Field' },
  { qid: 'Q838284', label: 'AT&T Stadium' },
  { qid: 'Q10862290', label: 'MetLife Stadium' },
  { qid: 'Q19520501', label: 'SoFi Stadium' },
  { qid: 'Q544553', label: 'Arrowhead Stadium' },
];

async function main() {
  console.log('--- buildings (P2048 height, metre Q11573) ---');
  const buildings = await harvestSimpleQuantity(BUILDINGS, { propertyId: 'P2048', expectedUnitQid: 'Q11573' });
  for (const b of buildings) console.log(`${b.qid}\t${b.label}\t${b.value} m\t${b.locator}`);

  console.log('--- countries (P1082 population, latest by P585 point-in-time) ---');
  const countries = await harvestSimpleQuantity(COUNTRIES, {
    propertyId: 'P1082',
    pickLatestByTimeQualifier: { propertyId: 'P585' },
  });
  for (const c of countries) console.log(`${c.qid}\t${c.label}\t${c.value}\tasOf=${c.asOf}\t${c.locator}`);

  console.log('--- NFL stadiums (P1083 capacity) ---');
  const stadiums = await harvestSimpleQuantity(NFL_STADIUMS, { propertyId: 'P1083' });
  for (const s of stadiums) console.log(`${s.qid}\t${s.label}\t${s.value}\t${s.locator}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
