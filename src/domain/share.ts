import type { GuessReceipt, ScoringRulesDTO } from '../contracts/api';
import { squareFor } from './score';

/** Spoiler-free share text: one square per question by accuracy, a diamond if the crowd was beaten. */
export function buildShareText(
  receipts: GuessReceipt[],
  rules: ScoringRulesDTO,
  head: string,
  streak: number | null,
): string {
  const total = receipts.reduce((sum, r) => sum + r.score.total, 0);
  const squares = receipts.map((r) => squareFor(r.score.accuracy, rules.shareSquares)).join('');
  const diamonds = receipts.map((r) => (r.score.bonus > 0 ? '◆' : '◇')).join('');
  const lines = [`${head} · ${total}/${rules.maxTotal}`, squares, `${diamonds} beat the crowd`];
  if (streak !== null) lines.push(`Streak ${streak}`);
  return lines.join('\n');
}
