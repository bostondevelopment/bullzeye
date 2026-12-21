import { describe, expect, it } from 'vitest';
import { TIERS } from '../../src/client/components/legend';
import { ringFor } from '../../src/domain/placement';

/** The legend shows the approved aligned mapping: it must agree with the rings the arrows land in. */
describe('accuracy legend', () => {
  it('lists every ring once, highest first, ending with a miss', () => {
    expect(TIERS.map((t) => t.ring)).toEqual(['gold', 'red', 'blue', 'navy', 'white', 'off']);
  });

  it('starts each ring at the accuracy on its label', () => {
    for (const t of TIERS.filter((x) => x.ring !== 'off')) {
      const min = Number(t.label.replace('+', ''));
      expect(ringFor(min), t.label).toBe(t.ring);
      expect(ringFor(min - 0.01), t.label).not.toBe(t.ring);
    }
    expect(ringFor(9.99)).toBe('off');
  });
});
