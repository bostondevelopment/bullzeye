import { describe, expect, it } from 'vitest';
import { pickIds } from '../../src/domain/pick';
import { buildShareText as shareText } from '../../src/domain/share';
import { loadBank } from '../../src/server/bank';

const bank = loadBank();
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

describe('shareText', () => {
  it('lists the total, squares and streak, without spoilers', () => {
    const r = (accuracy: number) => ({ score: { accuracy, total: accuracy } }) as never;
    const text = shareText([r(90), r(60), r(30), r(5), r(100)], bank.rules, 'No. 5', 3);
    expect(text).toBe(
      'BullzEye 🐮🏹🎯 No. 5\n285/500\n🟨🟦🟪⬛🎯\nStreak 3\nhttps://bostondevelopment.github.io/bullzeye/',
    );
    expect(text).not.toMatch(/Truth|prompt|crowd/i);
  });
});
