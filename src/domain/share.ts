import type { GuessReceipt, ScoringRulesDTO } from '../contracts/api';
import { PUBLIC_URL } from '../contracts/site';
import { squareFor } from './score';

/** The game's name on a share card: Bully himself, drawn, bow and target, as emoji. */
const BULLZEYE = 'BullzEye 🐮🏹🎯';

/**
 * Spoiler-free share text: one emoji per question, the same ring colour (or a bullseye/miss) as the target shows.
 * `head` is just the puzzle label ("No. 7" or "practice"); the BullzEye brand line is added here.
 *
 * It ends with the game's public address. Pasting the card anywhere that unfurls links is how
 * anyone else arrives at the game, and without the address there is nothing for them to open and
 * nothing for the sharing card to attach itself to.
 */
export function buildShareText(
  receipts: GuessReceipt[],
  rules: ScoringRulesDTO,
  head: string,
  streak: number | null,
): string {
  const total = receipts.reduce((sum, r) => sum + r.score.total, 0);
  const squares = receipts.map((r) => squareFor(r.score.accuracy, rules.shareSquares)).join('');
  const lines = [`${BULLZEYE} ${head}`, `${total}/${rules.maxTotal}`, squares];
  if (streak !== null) lines.push(`Streak ${streak}`);
  lines.push(PUBLIC_URL);
  return lines.join('\n');
}
