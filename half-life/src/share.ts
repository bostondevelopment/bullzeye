import type { Result } from './types';
import { MAX_TOTAL } from './game/score';

export function shareText(rs: Result[], total: number, head: string, streak: number | null): string {
  const sq = rs.map(r => (r.acc >= 80 ? '🟩' : r.acc >= 50 ? '🟨' : r.acc >= 20 ? '🟧' : '🟥')).join('');
  const bt = rs.map(r => (r.bonus > 0 ? '◆' : '◇')).join('');
  return `${head} · ${total}/${MAX_TOTAL}\n${sq}\n${bt} beat the crowd` + (streak == null ? '' : `\nStreak ${streak}`);
}
