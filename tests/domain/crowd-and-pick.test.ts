import { describe, expect, it } from 'vitest';
import { simulateCrowd } from '../../src/domain/crowd';
import { pickIds } from '../../src/domain/pick';
import { buildShareText as shareText } from '../../src/domain/share';
import { loadBank } from '../../src/server/bank';

const bank = loadBank();
const model = bank.scoring.crowdModel;
const ids = bank.questions.map((q) => q.id);

describe('pickIds', () => {
  it('same key gives the same ids', () => {
    expect(pickIds(ids, '2026-12-16', 5)).toEqual(pickIds(ids, '2026-12-16', 5));
  });
  it('returns n distinct ids', () => {
    const picked = pickIds(ids, '2026-12-16', 5);
    expect(picked).toHaveLength(5);
    expect(new Set(picked).size).toBe(5);
  });
  it('different dates give different sets', () => {
    const sets = new Set<string>();
    for (let d = 1; d <= 20; d++) sets.add(pickIds(ids, `2026-12-${String(d).padStart(2, '0')}`, 5).join());
    expect(sets.size).toBeGreaterThan(15);
  });
});

describe('simulateCrowd', () => {
  it('is reproducible for the same key', () => {
    const q = { id: 'burj', hard: 0.5, truth: 828 };
    expect(simulateCrowd(q, 'k', model)).toEqual(simulateCrowd(q, 'k', model));
  });
  it('band brackets the median for every question', () => {
    for (const q of bank.questions) {
      const t = bank.answers.get(q.id)?.truths.metric.value ?? 1;
      const c = simulateCrowd({ id: q.id, hard: q.hard, truth: t }, 'x', model);
      expect(c.lo).toBeLessThan(c.median);
      expect(c.median).toBeLessThan(c.hi);
    }
  });
});

describe('shareText', () => {
  it('lists the total, squares, diamonds and streak, without spoilers', () => {
    const r = (accuracy: number, bonus: number) => ({ score: { accuracy, bonus, total: accuracy + bonus } }) as never;
    const text = shareText([r(90, 10), r(60, 0), r(30, 5), r(5, 0), r(100, 50)], bank.rules, 'BullzEye No. 5', 3);
    expect(text).toBe('BullzEye No. 5 · 350/750\n🟩🟨🟧🟥🟩\n◆◇◆◇◆ beat the crowd\nStreak 3');
    expect(text).not.toMatch(/Truth|prompt/i);
  });
});
