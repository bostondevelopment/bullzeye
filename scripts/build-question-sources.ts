/**
 * Builds data/question-sources.json: where each question's answer comes from, as links for the results page.
 * Reads the sources already recorded in data/drafts and data/canon. A question with none recorded is left out,
 * and its result then shows no source. Run with `npm run questions:sources` after adding questions.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { AnswerSource } from '../src/contracts/banks';

const OUT = 'data/question-sources.json';

/** Answers corrected after the canon was built, with what they were corrected from. See docs/adding-questions.md. */
const CORRECTED: Record<string, string> = {
  speedcheetah: 'https://en.wikipedia.org/wiki/Cheetah',
  nflcapattstadium: 'https://en.wikipedia.org/wiki/AT%26T_Stadium',
  bbcapyankeestadium: 'https://en.wikipedia.org/wiki/Yankee_Stadium',
  nbacaptdgarden: 'https://en.wikipedia.org/wiki/TD_Garden',
  pop2india: 'https://data.worldbank.org/indicator/SP.POP.TOTL?locations=IN',
  popnigeria: 'https://data.worldbank.org/indicator/SP.POP.TOTL?locations=NG',
};

const PUBLISHERS: Record<string, string> = {
  'data.worldbank.org': 'World Bank',
  'guinnessworldrecords.com': 'Guinness World Records',
  'science.nasa.gov': 'NASA',
  'bbc.com': 'BBC',
  'npr.org': 'NPR',
  'nationalgeographic.com': 'National Geographic',
  'nssdc.gsfc.nasa.gov': 'NASA',
  'genome.gov': 'National Human Genome Research Institute',
  'pubs.usgs.gov': 'US Geological Survey',
  'un.org': 'United Nations',
  'toureiffel.paris': 'The Eiffel Tower',
  'space.com': 'Space.com',
  'minecraft.net': 'Minecraft',
  'pcgamer.com': 'PC Gamer',
  'netflix.com': 'Netflix',
  'boxofficemojo.com': 'Box Office Mojo',
  'coca-cola.com': 'Coca-Cola',
  'lego.com': 'LEGO',
};

/** Names a link by its publisher, and by its article where that is a Wikipedia page. */
function fromUrl(url: string): AnswerSource {
  const { hostname, pathname } = new URL(url);
  const host = hostname.replace(/^www\./, '');
  const article = host === 'en.wikipedia.org' && pathname.match(/^\/wiki\/(.+)$/)?.[1];
  if (article) return { title: `Wikipedia: ${decodeURIComponent(article).replaceAll('_', ' ')}`, url };
  return { title: PUBLISHERS[host] ?? host, url };
}

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const canon = <T>(name: string): T[] =>
  readFileSync(`data/canon/${name}.jsonl`, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as T);

const found = new Map<string, AnswerSource[]>();

for (const file of readdirSync('data/drafts').filter((f) => f.endsWith('.json'))) {
  const { questions } = json(`data/drafts/${file}`) as { questions: { id: string; sources?: string[] }[] };
  for (const q of questions) if (q.sources?.length) found.set(q.id, q.sources.map(fromUrl));
}

const entities = new Map(canon<{ id: string; label: string }>('entity').map((e) => [e.id, e.label]));
const observations = new Map(
  canon<{ id: string; entityId: string; locator: string }>('observation').map((o) => [o.id, o]),
);
for (const { questionId, observationId } of canon<{ questionId: string; observationId: string }>('question_fact')) {
  const o = observations.get(observationId);
  if (!o) continue;
  // The locator says exactly where the value was read: a Wikidata entity, or the title of a Wikipedia list.
  const entity = o.locator.match(/^Q\d+/)?.[0];
  const source = entity
    ? { title: `Wikidata: ${entities.get(o.entityId) ?? entity}`, url: `https://www.wikidata.org/wiki/${entity}` }
    : fromUrl(
        `https://en.wikipedia.org/wiki/${encodeURIComponent(o.locator.replace(/ \([^)]*\)$/, '').replaceAll(' ', '_'))}`,
      );
  found.set(questionId.replaceAll('-', ''), [source]);
}

for (const [id, url] of Object.entries(CORRECTED)) found.set(id, [fromUrl(url)]);

const ids = (json('data/questions.json') as { questions: { id: string }[] }).questions.map((q) => q.id);
const sources = Object.fromEntries(ids.filter((id) => found.has(id)).map((id) => [id, found.get(id)]));
writeFileSync(OUT, `${JSON.stringify({ schemaVersion: 1, sources }, null, 2)}\n`);
const missing = ids.filter((id) => !found.has(id));
console.log(
  `${OUT}: ${ids.length - missing.length} of ${ids.length} questions have a source.\nNone: ${missing.join(', ')}`,
);
