import type { GuessReceipt, ScoringRulesDTO } from '../contracts/api';
import { PUBLIC_HOST } from '../contracts/site';
import { squareFor } from './score';

/**
 * The top line of a share card: where the game lives, then Bully himself, drawn, bow and target.
 *
 * The address leads rather than trails. Pasting the card anywhere that unfurls links is how
 * anyone else arrives at the game, and a reader who scrolls past four lines of coloured squares
 * has already decided whether to care by the time a trailing link reaches them.
 */
const MASTHEAD = `${PUBLIC_HOST} 🐮🏹🎯`;

/**
 * Spoiler-free share text: one emoji per question, the same ring colour (or a bullseye/miss) as the target shows.
 *
 * `head` labels which puzzle it was -- `#7` for a daily, `practice` otherwise -- and rides on the
 * score line, where it reads as a reference rather than a heading. Empty is allowed, and leaves
 * the score on its own rather than a dangling separator.
 */
export function buildShareText(
  receipts: GuessReceipt[],
  rules: ScoringRulesDTO,
  head: string,
  streak: number | null,
): string {
  const total = receipts.reduce((sum, r) => sum + r.score.total, 0);
  const squares = receipts.map((r) => squareFor(r.score.accuracy, rules.shareSquares)).join('');
  const score = [`${total}/${rules.maxTotal}`, head].filter(Boolean).join(' ');
  const lines = [MASTHEAD, score, squares];
  if (streak !== null) lines.push(`Streak ${streak} 🔥`);
  return lines.join('\n');
}
