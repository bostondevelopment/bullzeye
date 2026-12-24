/**
 * Builds the shipped-bank shape (data/questions.json / data/answers.json / data/sources.json, per
 * docs/question-sourcing-plan.md section 4, L5) from data/canon/, for every `verified` question.
 *
 * Writes to data/canon/preview/ by default, NOT to data/questions.json or data/answers.json: this repo's
 * working tree has its own in-progress edits to those files (data/questions.json, data/scoring.json,
 * src/contracts/banks.ts), so this script never overwrites them. Pass --write-live to target the real
 * files once that work has landed and you want to replace the bank for real.
 *
 * Run with: npx tsx scripts/pipeline/build/export-bank.ts
 */
import { mkdir, writeFile } from 'node:fs/promises';
import type { Observation } from '../../../src/contracts/canon.ts';
import { loadCanon } from '../lib/files.ts';
import { unitConvert } from '../lib/units.ts';

const OUT_DIR = process.argv.includes('--write-live') ? 'data' : 'data/canon/preview';

async function main() {
  const t = await loadCanon('data/canon');
  const unitByCode = new Map(t.units.map((u) => [u.code, u]));
  const measureById = new Map(t.measures.map((m) => [m.id, m]));
  const observationById = new Map(t.observations.map((o) => [o.id, o]));
  const sourceById = new Map(t.sources.map((s) => [s.id, s]));
  const topicRefById = new Map(t.tags.filter((g) => g.type === 'topic').map((g) => [g.id, g.ref]));

  const verified = t.questions.filter((q) => q.status === 'verified');

  const questionsOut: unknown[] = [];
  const answersOut: unknown[] = [];
  const skipped: string[] = [];

  for (const q of verified) {
    const fact = t.questionFacts.find((f) => f.questionId === q.id && f.role === 'answer');
    const obs = fact && observationById.get(fact.observationId);
    if (!obs) {
      skipped.push(`${q.id}: no answer observation`);
      continue;
    }
    const measure = measureById.get(obs.measureId);
    const canonicalUnit = measure && unitByCode.get(measure.canonicalUnit);
    if (!measure || !canonicalUnit) {
      skipped.push(`${q.id}: measure or its canonical unit is missing`);
      continue;
    }

    const metricUnit = unitByCode.get(q.metric.unit);
    if (!metricUnit) {
      skipped.push(`${q.id}: metric unit "${q.metric.unit}" is not in unit.csv`);
      continue;
    }
    const metricValue = unitConvert(obs.value, canonicalUnit, metricUnit);

    const presentations: Record<string, unknown> = {
      metric: { prompt: q.metric.prompt, unit: q.metric.unit, span: q.span },
    };
    const truths: Record<string, unknown> = {
      metric: { value: metricValue, fact: factSentenceFor(q.id, obs, sourceById) },
    };

    if (q.us) {
      const usUnit = unitByCode.get(q.us.unit);
      if (!usUnit) {
        skipped.push(`${q.id}: US unit "${q.us.unit}" is not in unit.csv`);
        continue;
      }
      const usValueRaw = unitConvert(obs.value, canonicalUnit, usUnit);
      const fromMetric = usValueRaw / metricValue;
      // Match the shipped bank's existing convention (see data/answers.json): round the displayed US value
      // to a whole unit for anything above 1, so "29032" rather than "29031.699...".
      const usValue = usValueRaw >= 1 ? Math.round(usValueRaw) : usValueRaw;
      presentations.us = { prompt: q.us.prompt, unit: q.us.unit, span: q.span, fromMetric };
      truths.us = { value: usValue, fact: factSentenceFor(q.id, obs, sourceById) };
    }

    // The shipped bank's id pattern (QuestionBankSchema) is stricter than canon's: /^[a-z0-9]+$/, no
    // hyphens. Canon ids keep hyphens for readability; strip them only at the export boundary.
    const shippedId = q.id.replace(/-/g, '');
    const topicTag = t.questionTags.find((qt) => qt.questionId === q.id && topicRefById.has(qt.tagId));
    const category = topicTag && topicRefById.get(topicTag.tagId);
    questionsOut.push({ id: shippedId, short: q.short, category, hard: q.hard, presentations });
    answersOut.push({ id: shippedId, truths });
  }

  const sourcesOut = t.sources.map((s) => ({
    id: s.id,
    title: s.title,
    publisher: s.publisher,
    url: s.url,
    licence: s.licence,
    retrievedAt: s.retrievedAt,
  }));

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(
    `${OUT_DIR}/questions.json`,
    `${JSON.stringify({ schemaVersion: 1, questions: questionsOut }, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    `${OUT_DIR}/answers.json`,
    `${JSON.stringify({ schemaVersion: 1, answers: answersOut }, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    `${OUT_DIR}/sources.json`,
    `${JSON.stringify({ schemaVersion: 1, sources: sourcesOut }, null, 2)}\n`,
    'utf8',
  );

  console.log(`Exported ${questionsOut.length} verified question(s) to ${OUT_DIR}/.`);
  if (skipped.length > 0) {
    console.log(`Skipped ${skipped.length}:`);
    for (const s of skipped) console.log(`  ${s}`);
  }
}

function factSentenceFor(
  _questionId: string,
  obs: Observation,
  sourceById: Map<string, { title: string; publisher: string }>,
): string {
  const source = sourceById.get(obs.sourceId);
  const asOf = obs.asOf ? ` (as of ${obs.asOf})` : '';
  return source ? `Source: ${source.title}, ${source.publisher}${asOf}.` : `${asOf}`.trim() || 'No source recorded.';
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
