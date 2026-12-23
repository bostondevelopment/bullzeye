/**
 * Second scaling-plan batch (docs/question-sourcing-plan.md section 12): rivers, continental high points,
 * NBA arenas, and animal top speeds, all via the reusable harvester. QIDs resolved via wbsearchentities
 * immediately before use, never recalled from memory.
 * Run with: npx tsx scripts/pipeline/build/harvest-batch-4.ts
 */
import { harvestSimpleQuantity } from '../lib/wikidata-harvest.ts';

const RIVERS = [
  { qid: 'Q3392', label: 'Nile' },
  { qid: 'Q3783', label: 'Amazon' },
  { qid: 'Q5413', label: 'Yangtze' },
  { qid: 'Q1497', label: 'Mississippi River' },
  { qid: 'Q78707', label: 'Yenisei' },
];

const HIGH_POINTS = [
  { qid: 'Q130018', label: 'Denali' },
  { qid: 'Q7296', label: 'Mount Kilimanjaro' },
  { qid: 'Q39739', label: 'Aconcagua' },
  { qid: 'Q43105', label: 'Mount Elbrus' },
  { qid: 'Q163758', label: 'Vinson Massif' },
];

const NBA_ARENAS = [
  { qid: 'Q186125', label: 'Madison Square Garden' },
  { qid: 'Q186080', label: 'Crypto.com Arena' },
  { qid: 'Q639975', label: 'United Center' },
  { qid: 'Q432105', label: 'TD Garden' },
  { qid: 'Q15262098', label: 'Chase Center' },
];

const FAST_ANIMALS = [
  { qid: 'Q23907', label: 'Cheetah' },
  { qid: 'Q30535', label: 'Peregrine Falcon' },
  { qid: 'Q187943', label: 'Pronghorn' },
  { qid: 'Q127497', label: 'Sailfish' },
  { qid: 'Q328809', label: 'Blue Wildebeest' },
];

async function main() {
  // River lengths are stated in kilometres (Q828224) on Wikidata, not metres like mountain elevation — a
  // first pass assumed metres (Q11573) by analogy with harvest-mountains.ts and every river was skipped.
  // Checked the raw claim instead of assuming the same unit generalizes across properties.
  console.log('--- rivers (P2043 length, kilometre Q828224) ---');
  const rivers = await harvestSimpleQuantity(RIVERS, { propertyId: 'P2043', expectedUnitQid: 'Q828224' });
  for (const r of rivers) console.log(`${r.qid}\t${r.label}\t${r.value} km\t${r.locator}`);

  console.log('--- continental high points (P2044 elevation, metre Q11573) ---');
  const peaks = await harvestSimpleQuantity(HIGH_POINTS, { propertyId: 'P2044', expectedUnitQid: 'Q11573' });
  for (const p of peaks) console.log(`${p.qid}\t${p.label}\t${p.value} m\t${p.locator}`);

  console.log('--- NBA arenas (P1083 capacity) ---');
  const arenas = await harvestSimpleQuantity(NBA_ARENAS, { propertyId: 'P1083' });
  for (const a of arenas) console.log(`${a.qid}\t${a.label}\t${a.value}\t${a.locator}`);

  console.log('--- fast animals (P2052 speed, km/h Q180154) ---');
  const animals = await harvestSimpleQuantity(FAST_ANIMALS, { propertyId: 'P2052', expectedUnitQid: 'Q180154' });
  for (const a of animals) console.log(`${a.qid}\t${a.label}\t${a.value} km/h\t${a.locator}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
