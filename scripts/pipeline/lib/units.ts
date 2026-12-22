import type { Unit } from '../../../src/contracts/canon.ts';

/**
 * Converts a value from one unit to another of the same canonical base (`canonical = value * factor +
 * offset`). Both units must share the same `canonical` field; throws otherwise, since that would mean
 * mixing dimensions (e.g. converting metres to seconds).
 */
export function unitConvert(value: number, from: Unit, to: Unit): number {
  if (from.canonical !== to.canonical) {
    throw new Error(
      `cannot convert ${from.code} (canonical ${from.canonical}) to ${to.code} (canonical ${to.canonical})`,
    );
  }
  const canonical = value * from.factor + from.offset;
  return (canonical - to.offset) / to.factor;
}
