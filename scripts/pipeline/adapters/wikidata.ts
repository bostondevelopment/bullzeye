import { fetchRaw } from '../lib/raw.ts';

export const WIKIDATA_USER_AGENT =
  'BullzEyeQuestionBank/0.1 (https://github.com/bostondevelopment/bullzeye; data pipeline)';

export interface SparqlBinding {
  [variable: string]: { type: string; value: string; 'xml:lang'?: string; datatype?: string } | undefined;
}

export interface SparqlResult {
  head: { vars: string[] };
  results: { bindings: SparqlBinding[] };
}

/**
 * Runs a SPARQL query against the Wikidata Query Service, saving the raw response under raw/wikidata/.
 * Keep queries direct (avoid property paths like P279*, which have timed out on WDQS in practice) and bounded
 * with LIMIT. See docs/question-sourcing-plan.md section 2.1 for the access policy this follows.
 */
export async function runWikidataQuery(opts: { rawDir: string; name: string; query: string }): Promise<SparqlResult> {
  const url = `https://query.wikidata.org/sparql?${new URLSearchParams({ query: opts.query, format: 'json' })}`;
  const { text, status } = await fetchRaw({
    rawDir: opts.rawDir,
    sourceId: 'wikidata',
    url,
    name: opts.name,
    ext: 'json',
    userAgent: WIKIDATA_USER_AGENT,
    headers: { Accept: 'application/sparql-results+json' },
  });
  if (status !== 200) throw new Error(`Wikidata query "${opts.name}" returned HTTP ${status}`);
  return JSON.parse(text) as SparqlResult;
}

/** The Wikidata QID this item binding points at, e.g. "Q513" from ".../entity/Q513". */
export function qidOf(binding: SparqlBinding, variable: string): string {
  const uri = binding[variable]?.value;
  if (!uri) throw new Error(`binding has no "${variable}"`);
  const qid = uri.split('/').pop();
  if (!qid) throw new Error(`could not read a QID from "${uri}"`);
  return qid;
}

/** A staged row: the source's own shape, kept as written. See docs/question-sourcing-plan.md section 4 (L1). */
export interface StagedRow {
  sourceId: string;
  locator: string;
  payload: Record<string, unknown>;
  valueAsStated: string;
  unitAsStated: string;
}

/**
 * Stages one row per binding of a "subject has a quantity" query: expects `?item`, `?itemLabel`, `?value`,
 * and optionally `?unit` (a Wikidata unit entity URI, e.g. ".../entity/Q11573" for metre) and `?qualifier`
 * (e.g. a point-in-time literal, used as `asOf`).
 */
export function stageQuantityBindings(
  result: SparqlResult,
  opts: { sourceId: string; propertyId: string; unitLabel?: string },
): StagedRow[] {
  return result.results.bindings.map((b) => {
    const qid = qidOf(b, 'item');
    const value = b.value?.value;
    if (value === undefined) throw new Error(`binding for ${qid} has no "value"`);
    return {
      sourceId: opts.sourceId,
      locator: `${qid} ${opts.propertyId}`,
      payload: { qid, label: b.itemLabel?.value, value, qualifier: b.qualifier?.value },
      valueAsStated: value,
      unitAsStated: opts.unitLabel ?? 'unit not given by the query',
    };
  });
}
