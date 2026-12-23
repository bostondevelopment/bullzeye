import { describe, expect, it } from 'vitest';
import { PUBLIC_HOST, PUBLIC_URL } from '../../src/contracts/site';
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
  const r = (accuracy: number) => ({ score: { accuracy, total: accuracy } }) as never;
  const round = [r(90), r(60), r(30), r(5), r(100)];

  it('leads with the address, then the score, the squares and the streak', () => {
    const text = shareText(round, bank.rules, '#5', 3);
    expect(text).toBe('www.BullzEye.gg 🐮🏹🎯\n285/500 #5\n🟨🟦🟪⬛🎯\nStreak 3 🔥');
  });

  it('gives nothing away about the questions', () => {
    expect(shareText(round, bank.rules, '#5', 3)).not.toMatch(/Truth|prompt|crowd/i);
  });

  it('labels a practice round without a number, and leaves off the streak', () => {
    expect(shareText(round, bank.rules, 'practice', null)).toBe('www.BullzEye.gg 🐮🏹🎯\n285/500 practice\n🟨🟦🟪⬛🎯');
  });

  it('leaves the score alone rather than dangling a separator when there is no label', () => {
    expect(shareText(round, bank.rules, '', 3).split('\n')[1]).toBe('285/500');
  });

  it('advertises the same site the page tells crawlers about', () => {
    // the card says `www`, the metadata says the apex; they have to be one site
    expect(PUBLIC_HOST.toLowerCase()).toBe(`www.${new URL(PUBLIC_URL).hostname}`);
  });
});
