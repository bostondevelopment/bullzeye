/**
 * The bird's behaviour around the edges: being interrupted, being resized, losing its pictures,
 * and being asked to hold still. None of this needs a browser, because the decision of what to
 * show is a pure function and the placement of it is arithmetic in stage units.
 */

import { describe, expect, it } from 'vitest';
import {
  type Conditions,
  decide,
  gapFor,
  IDLE_GAP_MAX,
  IDLE_GAP_MIN,
  IDLE_GAP_MS,
  pickIdle,
  type Repertoire,
} from '../../src/client/shot/bird9/director';
import { FRAMES } from '../../src/client/shot/bird9/frames';
import { repertoireFor, warmWaves } from '../../src/client/shot/bird9/live';
import {
  blinkPlan,
  chirpPlan,
  framesOf,
  landingPlan,
  lookPlan,
  type Plan,
  perchedPlan,
  perchShufflePlan,
  sample,
  takeoffPlan,
} from '../../src/client/shot/bird9/motion';

const PERCH = { x: 292, y: 71 };

function repertoire(perch = PERCH): Repertoire {
  return {
    perched: perchedPlan('right', perch),
    idles: [blinkPlan('right', perch), chirpPlan('right', perch), lookPlan('right', perch)],
    leaving: takeoffPlan('right', perch),
    returning: landingPlan('right', perch),
  };
}

const all = () => true;
const none = () => false;

function ask(r: Repertoire, over: Partial<Conditions> = {}) {
  const base: Conditions = {
    now: 0,
    since: 0,
    t: 0,
    haveFrames: all,
    still: false,
    doing: null,
    nextIdle: IDLE_GAP_MS,
    away: false,
  };
  return decide(r, { ...base, ...over });
}

describe('being interrupted', () => {
  it('drops a half-finished idle the moment the arrow comes', () => {
    const r = repertoire();
    // mid-blink
    const mid = ask(r, { now: IDLE_GAP_MS + 40, doing: { plan: r.idles[0] as Plan, at: IDLE_GAP_MS } });
    expect(mid.doing).not.toBeNull();

    const shot = ask(r, { now: IDLE_GAP_MS + 60, t: 0.01, doing: mid.doing });
    expect(shot.plan).toBe(r.leaving);
    expect(shot.doing).toBeNull();
  });

  it('starts the departure at its beginning however late the interruption lands', () => {
    const r = repertoire();
    for (const now of [0, 500, 9_000, 123_456]) {
      const d = ask(r, { now, t: 0.0001 });
      expect(d.plan).toBe(r.leaving);
      expect(d.ms).toBeLessThan(1);
    }
  });

  it('never reads past the end of the departure, however large t grows', () => {
    const r = repertoire();
    for (const t of [1, 1.5, 12]) {
      const d = ask(r, { t });
      expect(d.ms).toBe(r.leaving.ms);
      expect(() => sample(r.leaving, d.ms)).not.toThrow();
    }
  });

  it('plays only one idle at a time', () => {
    const r = repertoire();
    let c: Partial<Conditions> = { now: IDLE_GAP_MS };
    let d = ask(r, c);
    const first = d.doing?.plan;
    expect(first).toBeDefined();
    // part-way through, the next tick must not swap to a different idle
    for (const now of [IDLE_GAP_MS + 10, IDLE_GAP_MS + 40, IDLE_GAP_MS + 80]) {
      c = { now, doing: d.doing, nextIdle: d.nextIdle };
      d = ask(r, c);
      expect(d.doing?.plan).toBe(first);
    }
  });

  it('returns to the perch when an idle finishes', () => {
    const r = repertoire();
    const blink = r.idles[0] as Plan;
    const d = ask(r, {
      now: IDLE_GAP_MS + blink.ms,
      doing: { plan: blink, at: IDLE_GAP_MS },
      nextIdle: IDLE_GAP_MS * 2,
    });
    expect(d.plan).toBe(r.perched);
    expect(d.doing).toBeNull();
  });
});

describe('when the pictures do not arrive', () => {
  it('draws nothing rather than a wrong pose', () => {
    const r = repertoire();
    expect(ask(r, { haveFrames: none }).plan).toBeNull();
    expect(ask(r, { haveFrames: none, t: 0.5 }).plan).toBeNull();
  });

  it('still perches when only the perch has loaded', () => {
    const r = repertoire();
    const onlyPerch = (p: Plan) => p === r.perched;
    const d = ask(r, { now: IDLE_GAP_MS, haveFrames: onlyPerch });
    expect(d.plan).toBe(r.perched);
    expect(d.doing).toBeNull();
  });

  it('plays the idles that did load and skips the ones that did not', () => {
    const r = repertoire();
    const chirp = r.idles[1] as Plan;
    const only = (p: Plan) => p === r.perched || p === chirp;
    const d = ask(r, { now: IDLE_GAP_MS * 3, haveFrames: only });
    expect(d.doing?.plan).toBe(chirp);
  });

  it('keeps waiting rather than giving up for good', () => {
    const r = repertoire();
    expect(ask(r, { now: 1000, haveFrames: none }).plan).toBeNull();
    expect(ask(r, { now: 2000, haveFrames: all }).plan).toBe(r.perched);
  });
});

describe('reduced motion', () => {
  it('holds one frame and never advances', () => {
    const r = repertoire();
    const seen = new Set<string>();
    for (const now of [0, 100, 5_000, IDLE_GAP_MS * 4, 90_000]) {
      const d = ask(r, { now, still: true });
      expect(d.plan).toBe(r.perched);
      expect(d.ms).toBe(0);
      expect(d.doing).toBeNull();
      seen.add(sample(d.plan as Plan, d.ms).frame.key);
    }
    expect(seen.size).toBe(1);
  });

  it('still gets out of the way when the arrow comes', () => {
    const r = repertoire();
    expect(ask(r, { still: true, t: 0.4 }).plan).toBe(r.leaving);
  });
});

describe('a layout that moves', () => {
  it('puts the toes on the perch wherever the perch is', () => {
    // the target slides sideways with the viewport; the bird's perch slides with it
    for (const x of [240, 292, 360, 419.215]) {
      const p = sample(perchedPlan('right', { x, y: 71 }), 0);
      expect(p.foot?.x).toBeCloseTo(x, 3);
      expect(p.foot?.y).toBeCloseTo(71, 3);
    }
  });

  it('draws the same size at any perch, so a resize never rescales the bird', () => {
    const a = sample(perchedPlan('right', { x: 240, y: 71 }), 0);
    const b = sample(perchedPlan('right', { x: 419.215, y: 44 }), 0);
    expect(b.w).toBeCloseTo(a.w, 4);
    expect(b.h).toBeCloseTo(a.h, 4);
  });

  it('shifts a whole sequence rigidly when the perch shifts', () => {
    const d = 127.215;
    const near = takeoffPlan('right', { x: 292, y: 71 });
    const far = takeoffPlan('right', { x: 292 + d, y: 71 });
    for (let ms = 0; ms <= near.ms; ms += 40) {
      const a = sample(near, ms);
      const b = sample(far, ms);
      expect(b.at.x - a.at.x).toBeCloseTo(d, 3);
      expect(b.at.y).toBeCloseTo(a.at.y, 3);
      expect(b.frame.key).toBe(a.frame.key);
    }
  });

  it('lands on the perch it was given, not the one it was built around', () => {
    const perch = { x: 419.215, y: 44 };
    const land = landingPlan('right', perch);
    const end = sample(land, land.ms);
    expect(end.foot?.x).toBeCloseTo(perch.x, 2);
    expect(end.foot?.y).toBeCloseTo(perch.y, 2);
  });
});

describe('staying out of the way of the game', () => {
  it('reads no clock of its own: the same inputs give the same answer', () => {
    const r = repertoire();
    const once = ask(r, { now: 7_777, doing: null });
    const twice = ask(r, { now: 7_777, doing: null });
    expect(twice.plan).toBe(once.plan);
    expect(twice.ms).toBe(once.ms);
    expect(twice.doing?.plan).toBe(once.doing?.plan);
  });

  it('imports nothing from the state, scoring or question bank', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const { join } = await import('node:path');
    const dir = join(process.cwd(), 'src', 'client', 'shot', 'bird9');
    const banned = /from '[^']*(state|domain|server|contracts|screens|components)\//;
    const offenders: string[] = [];
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      const src = readFileSync(join(dir, f), 'utf8');
      for (const line of src.split('\n')) if (banned.test(line)) offenders.push(`${f}: ${line.trim()}`);
    }
    expect(offenders).toEqual([]);
  });

  it('every frame it can ask for exists, so no sequence can throw mid-game', () => {
    const r = repertoire();
    const plans: Plan[] = [r.perched, ...r.idles, r.leaving, landingPlan('right', PERCH)];
    for (const p of plans) {
      for (const key of framesOf(p)) expect(FRAMES[key], key).toBeDefined();
      for (let ms = 0; ms <= p.ms + 200; ms += 17) expect(() => sample(p, ms)).not.toThrow();
    }
  });
});

describe('coming home', () => {
  const rep = repertoire();

  it('flies back in rather than reappearing on the rim', () => {
    // The whole point: `away` means the arrow is spent and the bird is off somewhere. It used to
    // simply be perched again on the next frame.
    const d = ask(rep, { away: true, t: 0, now: 9000 });
    expect(d.plan?.name).toBe(rep.returning.name);
    expect(d.ms).toBe(0);
    expect(d.away).toBe(false);
  });

  it('lets the landing finish before anything else is scheduled', () => {
    const start = ask(rep, { away: true, t: 0, now: 9000 });
    const mid = ask(rep, { t: 0, now: 9000 + rep.returning.ms / 2, doing: start.doing, nextIdle: start.nextIdle });
    expect(mid.plan?.name).toBe(rep.returning.name);
    expect(mid.ms).toBeCloseTo(rep.returning.ms / 2, 5);
  });

  it('does not queue an idle on top of the landing', () => {
    const start = ask(rep, { away: true, t: 0, now: 9000 });
    expect(start.nextIdle).toBeGreaterThanOrEqual(9000 + rep.returning.ms);
  });

  it('simply perches if the flight home never loaded', () => {
    // A bird stuck off screen because a sprite 404'd would be far worse than one that pops back.
    const partial = (p: Plan) => p.name !== rep.returning.name;
    const d = ask(rep, { away: true, t: 0, now: 9000, haveFrames: partial });
    // Back on the rim one way or another -- perched, or already into an idle -- but never still
    // flying, and never stuck away.
    expect(d.plan?.name).not.toBe(rep.returning.name);
    expect([rep.perched, ...rep.idles].map((p) => p.name)).toContain(d.plan?.name);
    expect(d.away).toBe(false);
  });

  it('is still away while the arrow is in the air', () => {
    expect(ask(rep, { t: 0.4 }).away).toBe(true);
  });

  it('comes straight back for a player who wants less motion', () => {
    const d = ask(rep, { away: true, t: 0, still: true });
    expect(d.plan?.name).toBe(rep.perched.name);
    expect(d.away).toBe(false);
  });
});

describe('the idle rhythm', () => {
  it('varies the gap instead of running to a metronome', () => {
    const gaps = Array.from({ length: 200 }, (_, n) => gapFor(n));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(IDLE_GAP_MIN);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(IDLE_GAP_MAX);
    // Spread across the range, not clustered at one value.
    expect(new Set(gaps.map((g) => Math.round(g / 500))).size).toBeGreaterThan(4);
  });

  it('is the same gap every time for the same count', () => {
    expect(gapFor(17)).toBe(gapFor(17));
  });

  it('blinks far more often than it shuffles round', () => {
    const idles = repertoire().idles;
    const counts = new Map<string, number>();
    for (let n = 0; n < 600; n++) {
      const k = pickIdle(idles, n).name.split('/')[0] as string;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    expect(counts.get('blink') ?? 0).toBeGreaterThan(counts.get('chirp') ?? 0);
    expect(counts.get('chirp') ?? 0).toBeGreaterThan(counts.get('perchShuffle') ?? 0);
    // Still plays every one of them, or the rarer sprites would be dead weight again.
    for (const p of idles) expect(counts.get(p.name.split('/')[0] as string) ?? 0).toBeGreaterThan(0);
  });
});

describe('shuffling round on the rim', () => {
  const perch = PERCH;

  it('ends facing exactly where it started', () => {
    // Not a detail. `takeoffPlan` sends a left-facing bird 280 units to the LEFT, and the archer
    // is on the left: a bird that turned and stayed turned would fly across Bully on the next
    // shot. The round trip is what keeps the departure safe.
    for (const via of ['front', 'rear'] as const) {
      for (const side of ['left', 'right'] as const) {
        const p = perchShufflePlan(side, via, perch);
        expect(sample(p, 0).frame.key, p.name).toBe(`perch/${side}`);
        expect(sample(p, p.ms).frame.key, p.name).toBe(`perch/${side}`);
      }
    }
  });

  it('gets all the way round to the other view and back', () => {
    const p = perchShufflePlan('right', 'front', perch);
    const keys = [];
    for (let ms = 0; ms <= p.ms; ms += 10) keys.push(sample(p, ms).frame.key);
    expect(keys).toContain('perch/left');
    expect(keys).toContain('perch/front');
    expect(keys.indexOf('perch/left')).toBeGreaterThan(keys.indexOf('perch/front'));
    expect(keys.lastIndexOf('perch/front')).toBeGreaterThan(keys.lastIndexOf('perch/left'));
  });

  it('puts every perched view on screen between the two routes', () => {
    const seen = new Set<string>();
    for (const via of ['front', 'rear'] as const) {
      const p = perchShufflePlan('right', via, perch);
      for (let ms = 0; ms <= p.ms; ms += 10) seen.add(sample(p, ms).frame.key);
    }
    for (const v of ['right', 'left', 'front', 'rear', 'front_left', 'front_right', 'rear_left', 'rear_right']) {
      expect(seen, v).toContain(`perch/${v}`);
    }
  });

  it('never moves the feet off the rim', () => {
    const p = perchShufflePlan('right', 'front', perch);
    for (let ms = 0; ms <= p.ms; ms += 10) {
      const at = sample(p, ms);
      expect(at.grip).toBe(1);
      expect(at.foot?.x).toBeCloseTo(perch.x, 6);
      expect(at.foot?.y).toBeCloseTo(perch.y, 6);
    }
  });
});

describe('everything it can do, it can actually do', () => {
  /*
   * The bug this exists to stop, which has now happened twice.
   *
   * A plan whose sprites were never warmed is skipped by the director -- silently, and for ever,
   * because `haveFrames` simply keeps saying no. That is how the landing, the whole 32-sprite
   * flight set and the perch turn all came to be written, calibrated, lab-previewable and tested,
   * while a player never once saw them. Art that cannot be reached is worse than art that is
   * missing, because nothing fails.
   */
  for (const side of ['left', 'right'] as const) {
    it(`warms every sprite its ${side}-facing repertoire needs`, () => {
      const rep = repertoireFor(side, PERCH);
      const warmed = new Set(warmWaves(side, rep).flat());
      for (const plan of [rep.perched, ...rep.idles, rep.leaving, rep.returning]) {
        for (const key of framesOf(plan)) {
          expect(warmed, `${plan.name} needs ${key}, which nothing warms`).toContain(key);
        }
      }
    });
  }

  it('fetches nothing it never draws', () => {
    const rep = repertoireFor('right', PERCH);
    const used = new Set([rep.perched, ...rep.idles, rep.leaving, rep.returning].flatMap(framesOf));
    for (const key of new Set(warmWaves('right', rep).flat())) {
      expect(used, `${key} is downloaded but never drawn`).toContain(key);
    }
  });
});
