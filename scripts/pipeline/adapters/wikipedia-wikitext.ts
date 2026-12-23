/**
 * The Wikipedia wikitext adapter from docs/question-sourcing-plan.md section 12.2: Wikidata's P166
 * ("award received") statements are badly incomplete for award win counts (checked: Grammy wins for
 * Quincy Jones, Beyoncé, Alison Krauss came back 5/12/0 against public totals of roughly 28/35/27).
 * Wikipedia's dedicated "List of awards and nominations received by X" pages are maintained by editors
 * specifically to keep these counts current and are far more complete. Facts and counts derived from
 * Wikipedia text are fine to use (Wikidata-equivalent, CC0-style free facts); copying its prose verbatim
 * into a question is not — Wikipedia's text itself is CC BY-SA (see docs/question-sourcing-plan.md
 * section 0). This adapter only extracts numbers, never prose, for that reason.
 *
 * Three real page shapes were found when building this, in order of how reliable they are:
 *   1. `{{Infobox awards list}}` with `{{Custom award|[[Award Name]]|WINS|NOMINATIONS}}` lines — the most
 *      common and most reliable shape (seen on Beyoncé's and Meryl Streep's list pages). One infobox often
 *      covers several award families (Grammy, Academy/"Oscar", Emmy) in one fetch.
 *   2. `{{Infobox Musician Awards}}` with flat keys, either a short alias ("GrammyW"/"GrammyN") or a
 *      numbered slot ("award6" = award name, "award6W"/"award6N" = wins/nominations) — seen on Alison
 *      Krauss's list page.
 *   3. No infobox at all: a plain lead-sentence mention like "28 Grammy Awards" — seen on Quincy Jones's
 *      list page. Least reliable (prose can phrase this many ways), used only as a last resort.
 */
import { WIKIDATA_USER_AGENT } from './wikidata.ts';

export interface AwardCount {
  wins: number;
  nominations?: number;
  method: 'infobox-awards-list' | 'infobox-musician-awards' | 'lead-prose';
}

export async function fetchWikitext(page: string): Promise<string | undefined> {
  const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&format=json`;
  const res = await fetch(url, { headers: { 'User-Agent': WIKIDATA_USER_AGENT } });
  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 20000));
    return fetchWikitext(page);
  }
  const data = (await res.json()) as { parse?: { wikitext?: { '*': string } }; error?: unknown };
  if (data.error) return undefined;
  return data.parse?.wikitext?.['*'];
}

function matchesAlias(linkText: string, aliases: string[]): boolean {
  const normalized = linkText.toLowerCase();
  return aliases.some((a) => normalized.includes(a.toLowerCase()));
}

function fromInfoboxAwardsList(wikitext: string, aliases: string[]): AwardCount | undefined {
  const block = /\{\{Infobox awards list[\s\S]*?\n\}\}/i.exec(wikitext)?.[0];
  if (!block) return undefined;
  const rows = block.matchAll(/\{\{Custom award\|\[\[([^|\]]+)(?:\|[^\]]*)?\]\]\|(\d+)\|(\d+)\}\}/gi);
  for (const row of rows) {
    const [, linkText, wins, noms] = row;
    if (linkText && matchesAlias(linkText, aliases)) {
      return { wins: Number(wins), nominations: Number(noms), method: 'infobox-awards-list' };
    }
  }
  return undefined;
}

function fromInfoboxMusicianAwards(wikitext: string, aliases: string[], shortNames: string[]): AwardCount | undefined {
  const block = /\{\{Infobox Musician Awards[\s\S]*?\n?\}\}/i.exec(wikitext)?.[0];
  if (!block) return undefined;
  // Shape A: a short alias key pair, e.g. GrammyW / GrammyN.
  for (const short of shortNames) {
    const w = new RegExp(`\\|\\s*${short}W\\s*=\\s*(\\d+)`, 'i').exec(block)?.[1];
    const n = new RegExp(`\\|\\s*${short}N\\s*=\\s*(\\d+)`, 'i').exec(block)?.[1];
    if (w) return { wins: Number(w), ...(n ? { nominations: Number(n) } : {}), method: 'infobox-musician-awards' };
  }
  // Shape B: numbered slots, e.g. award6 = [[IBMA Awards]], award6W = 15, award6N = 18.
  const slots = block.matchAll(/award(\d+)\s*=\s*\[\[([^|\]]+)(?:\|[^\]]*)?\]\]/gi);
  for (const slot of slots) {
    const [, n, linkText] = slot;
    if (linkText && matchesAlias(linkText, aliases)) {
      const w = new RegExp(`award${n}W\\s*=\\s*(\\d+)`, 'i').exec(block)?.[1];
      const noms = new RegExp(`award${n}N\\s*=\\s*(\\d+)`, 'i').exec(block)?.[1];
      if (w)
        return { wins: Number(w), ...(noms ? { nominations: Number(noms) } : {}), method: 'infobox-musician-awards' };
    }
  }
  return undefined;
}

function fromLeadProse(wikitext: string, aliases: string[]): AwardCount | undefined {
  const lead = wikitext.slice(0, 4000);
  for (const alias of aliases) {
    const re = new RegExp(`(\\d+)\\s*\\[\\[${alias.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}[^\\]]*\\]\\]`, 'i');
    const m = re.exec(lead);
    if (m?.[1]) return { wins: Number(m[1]), method: 'lead-prose' };
  }
  return undefined;
}

/**
 * Looks for a win count for one award family (matched by any of `aliases`, e.g. ["Grammy Awards"]) on a
 * Wikipedia page, trying the three shapes above in order of reliability. `shortNames` are the short keys
 * `{{Infobox Musician Awards}}` sometimes uses (e.g. ["Grammy"] for GrammyW/GrammyN).
 */
export async function fetchAwardCount(
  page: string,
  aliases: string[],
  shortNames: string[] = [],
): Promise<AwardCount | undefined> {
  const wikitext = await fetchWikitext(page);
  if (!wikitext) return undefined;
  return (
    fromInfoboxAwardsList(wikitext, aliases) ??
    fromInfoboxMusicianAwards(wikitext, aliases, shortNames) ??
    fromLeadProse(wikitext, aliases)
  );
}
