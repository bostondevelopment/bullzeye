/**
 * The reusable harvester from docs/question-sourcing-plan.md section 12.3: every harvest-*.ts script so
 * far (mountains, population, Olympics, baseball stadiums) hand-rolled the same four steps — resolve a
 * QID, fetch its entity JSON, read one property's claim (checking a unit and/or a disambiguating
 * qualifier), done. Factored here so a new topic is a QID list and a property id, not a new file.
 */
import { WIKIDATA_USER_AGENT } from '../adapters/wikidata.ts';
import { fetchRaw } from '../lib/raw.ts';

export interface HarvestItem {
  qid: string;
  label: string;
}

export interface HarvestedValue extends HarvestItem {
  value: number;
  asOf?: string;
  locator: string;
}

export interface HarvestOptions {
  propertyId: string;
  /** The QID of the expected unit (e.g. Q11573 for metre). Omit for a unit-less count. Required unless the
   * property is known to be unit-less — see the mountain-elevation finding in harvest-mountains.ts for why
   * skipping this check is the actual bug, not a shortcut. */
  expectedUnitQid?: string;
  /** When a property is overloaded (see the Olympics P1132 finding in harvest-olympics.ts), a qualifier
   * whose value disambiguates which claim to take. Only the first matching claim is taken; a single claim
   * with no qualifier is accepted even if this is set, since there is nothing to disambiguate. */
  disambiguateByQualifier?: { propertyId: string; acceptedValueQids: string[] };
  /**
   * Many properties carry one claim PER TIME PERIOD, not one claim per entity — population is the proven
   * example: a first pass at country population via this harvester, with no latest-picking, silently
   * returned the United States' 1790 census figure (3,929,214) instead of its current population, because
   * `harvestOne` took whichever claim the API listed first. Set this whenever a property can have more than
   * one dated value (population, GDP, area after border changes) and pick the one with the latest
   * qualifier instead of an arbitrary claim. `propertyId` is normally 'P585' (point in time).
   */
  pickLatestByTimeQualifier?: { propertyId: string };
}

/** Wikidata time values carry a precision code (11 = day, 10 = month, 9 = year or coarser) and always
 * zero-pad the parts below that precision ("+2021-00-00T00:00:00Z" for a year-only date); trim by
 * precision, not by guessing from the zeros. */
function isoDateFromWikidataTime(time: string, precision: number | undefined): string {
  const [, y, m, d] = /^\+?(-?\d+)-(\d{2})-(\d{2})/.exec(time) ?? [];
  if (!y) throw new Error(`could not read a date from "${time}"`);
  if (precision !== undefined && precision <= 9) return y;
  if (precision === 10) return `${y}-${m}`;
  return `${y}-${m}-${d}`;
}

async function fetchEntity(qid: string): Promise<Record<string, unknown> | undefined> {
  const { text, status } = await fetchRaw({
    rawDir: 'raw',
    sourceId: 'wikidata',
    url: `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`,
    name: qid,
    ext: 'json',
    userAgent: WIKIDATA_USER_AGENT,
  });
  if (status !== 200) return undefined;
  return JSON.parse(text).entities[qid];
}

export async function harvestOne(item: HarvestItem, opts: HarvestOptions): Promise<HarvestedValue | undefined> {
  const entity = await fetchEntity(item.qid);
  if (!entity) return undefined;
  const claims = ((entity.claims as Record<string, unknown[]>)[opts.propertyId] ?? []) as Array<
    Record<string, unknown>
  >;

  if (opts.pickLatestByTimeQualifier) {
    const timeProp = opts.pickLatestByTimeQualifier.propertyId;
    let best: { amount: number; asOf: string | undefined; id: string } | undefined;
    for (const claim of claims) {
      const mainsnak = claim.mainsnak as { datavalue?: { value?: { amount?: string } } };
      const dv = mainsnak?.datavalue?.value;
      if (!dv || dv.amount === undefined) continue;
      const qualifiers = claim.qualifiers as Record<string, unknown[]> | undefined;
      const timeValue = qualifiers?.[timeProp]?.[0] as
        | { datavalue?: { value?: { time?: string; precision?: number } } }
        | undefined;
      const time = timeValue?.datavalue?.value;
      const asOf = time?.time ? isoDateFromWikidataTime(time.time, time.precision) : undefined;
      if (!best || (asOf && (!best.asOf || asOf > best.asOf))) {
        best = { amount: Number(dv.amount), asOf, id: claim.id as string };
      }
    }
    if (!best) return undefined;
    return best.asOf === undefined
      ? { ...item, value: best.amount, locator: `${item.qid}#${best.id}` }
      : { ...item, value: best.amount, asOf: best.asOf, locator: `${item.qid}#${best.id}` };
  }

  for (const claim of claims) {
    const mainsnak = claim.mainsnak as { datavalue?: { value?: { amount?: string; unit?: string } } };
    const dv = mainsnak?.datavalue?.value;
    if (!dv || dv.amount === undefined) continue;
    if (opts.expectedUnitQid) {
      const unitQid = dv.unit?.split('/').pop();
      if (unitQid !== opts.expectedUnitQid) continue;
    }
    if (opts.disambiguateByQualifier && claims.length > 1) {
      const qualifiers = claim.qualifiers as Record<string, unknown[]> | undefined;
      const q = qualifiers?.[opts.disambiguateByQualifier.propertyId]?.[0] as
        | { datavalue?: { value?: { id?: string } } }
        | undefined;
      const qid = q?.datavalue?.value?.id;
      if (qid === undefined || !opts.disambiguateByQualifier.acceptedValueQids.includes(qid)) continue;
    }
    return { ...item, value: Number(dv.amount), locator: `${item.qid}#${claim.id as string}` };
  }
  return undefined;
}

export async function harvestSimpleQuantity(items: HarvestItem[], opts: HarvestOptions): Promise<HarvestedValue[]> {
  const out: HarvestedValue[] = [];
  for (const item of items) {
    const v = await harvestOne(item, opts);
    if (v) out.push(v);
    else console.error(`SKIP ${item.qid} (${item.label}): no matching ${opts.propertyId} claim`);
  }
  return out;
}
