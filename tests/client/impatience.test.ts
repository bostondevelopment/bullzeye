import { describe, expect, it } from 'vitest';
import { STOMP_MS, stompFrame } from '../../src/client/shot/impatience/celebrate';
import { hoofWidth, pawFrame, plant, plantedLegs, restAnkle, SCRAPE_MS } from '../../src/client/shot/impatience/legs';
import { cameraGlance, glanceView } from '../../src/client/shot/impatience/motion';
import {
  AIM_GRACE_MS,
  decide,
  EAGER,
  IMPATIENCE,
  type Now,
  nothingSpent,
  SETTLED_MS,
  type Spent,
  STAGES,
  type Stage,
  thresholdOf,
} from '../../src/client/shot/impatience/schedule';
import cal from '../../src/client/shot/impatience.calibration.json';
import { blend, createPoser } from '../../src/client/shot/poses';
import type { Pose } from '../../src/client/shot/rig';
import { RIG } from '../../src/client/shot/rigData';

const TOTAL = 30_000;
/**
 * A moment on the clock. The default attention is a player who moved the ruler a second and a half
 * ago: past the aim grace, short of settled, so the plain 25/50/75 thresholds apply.
 */
const at = (elapsedMs: number, over: Partial<Now> = {}): Now => ({
  elapsedMs,
  totalMs: TOTAL,
  running: true,
  busy: false,
  sinceAimMs: 1500,
  ...over,
});
const sides = ['near', 'far'] as const;
const calLegs = cal.legs as unknown as Record<
  'near' | 'far',
  { joints: { ankle: [number, number] }; soleHull: [number, number][] }
>;

describe('impatience schedule', () => {
  it('thresholds sit at 0.25 / 0.5 / 0.75 of the countdown', () => {
    expect(thresholdOf('shoulders', TOTAL)).toBe(7500);
    expect(thresholdOf('scrape', TOTAL)).toBe(15000);
    expect(thresholdOf('glance', TOTAL)).toBe(22500);
  });
  it('uses the fallbacks when there is no countdown', () => {
    expect(thresholdOf('shoulders', 0)).toBe(6000);
    expect(thresholdOf('scrape', 0)).toBe(12000);
    expect(thresholdOf('glance', 0)).toBe(18000);
    expect(decide(at(6000, { totalMs: 0 }), nothingSpent()).play).toBe('shoulders');
    expect(decide(at(12000, { totalMs: 0 }), { ...nothingSpent(), shoulders: true }).play).toBe('scrape');
    expect(decide(at(18000, { totalMs: 0 }), { ...nothingSpent(), shoulders: true, scrape: true }).play).toBe('glance');
  });
  it('nothing fires before its threshold', () => {
    expect(decide(at(0), nothingSpent())).toEqual({ play: null, drop: [] });
    expect(decide(at(7499), nothingSpent())).toEqual({ play: null, drop: [] });
  });
  it('each stage fires at its own threshold', () => {
    expect(decide(at(7500), nothingSpent()).play).toBe('shoulders');
    expect(decide(at(15000), { ...nothingSpent(), shoulders: true }).play).toBe('scrape');
    expect(decide(at(22500), { ...nothingSpent(), shoulders: true, scrape: true }).play).toBe('glance');
  });
  it('plays and drops nothing when the clock is not running', () => {
    for (const t of [0, 7500, 15000, 22500, 29000, 90000]) {
      expect(decide(at(t, { running: false }), nothingSpent())).toEqual({ play: null, drop: [] });
    }
  });
  it('plays nothing while busy', () => {
    expect(decide(at(7500, { busy: true }), nothingSpent()).play).toBeNull();
  });
  it('each stage plays at most once as the caller records results', () => {
    const spent: Spent = nothingSpent();
    const played: Stage[] = [];
    for (let t = 0; t <= TOTAL; t += 16) {
      const d = decide(at(t), spent);
      if (d.play) {
        played.push(d.play);
        spent[d.play] = true;
      }
      for (const s of d.drop) spent[s] = true;
    }
    expect(played).toEqual([...STAGES]);
    expect(new Set(played).size).toBe(played.length);
  });
  it('a hidden tab does not leave a backlog: late stages are dropped, not played', () => {
    const spent: Spent = nothingSpent();
    expect(decide(at(1000), spent)).toEqual({ play: null, drop: [] });
    const d = decide(at(20000), spent);
    expect(d.play).toBeNull();
    expect(d.drop).toContain('shoulders');
    expect(d.drop).toContain('scrape');
    expect(d.drop).not.toContain('glance');
  });
  it('a stage exactly at the end of its window still plays, one ms past is dropped', () => {
    expect(decide(at(7500 + IMPATIENCE.windowMs), nothingSpent()).play).toBe('shoulders');
    const late = decide(at(7500 + IMPATIENCE.windowMs + 1), nothingSpent());
    expect(late.play).toBeNull();
    expect(late.drop).toContain('shoulders');
  });
  it('drops a stage that would not finish with its margin before time runs out', () => {
    // total 10 s: glance wants 7 500, needs 1 500 + 1 500 = 3 000 ms but only 2 500 remain
    const spent: Spent = { ...nothingSpent(), shoulders: true, scrape: true };
    const d = decide({ elapsedMs: 7500, totalMs: 10000, running: true, busy: false, sinceAimMs: 1500 }, spent);
    expect(d.play).toBeNull();
    expect(d.drop).toEqual(['glance']);
  });
  it('plays a stage with exactly runMs + marginMs left, drops it with a hair less', () => {
    const spent: Spent = { ...nothingSpent(), shoulders: true, scrape: true };
    // glance sits at 0.75 of the total, so 0.25 * 12 000 = 3 000 = 1 500 + 1 500 remain
    expect(decide({ elapsedMs: 9000, totalMs: 12000, running: true, busy: false, sinceAimMs: 1500 }, spent).play).toBe(
      'glance',
    );
    const short = decide({ elapsedMs: 9000, totalMs: 11990, running: true, busy: false, sinceAimMs: 1500 }, spent);
    expect(short.play).toBeNull();
    expect(short.drop).toEqual(['glance']);
  });
  it('when two stages are due at once the later plays and the earlier is dropped', () => {
    // custom-free: with a 1 200 ms window, shoulders at 7 500 and scrape at 15 000 never overlap on
    // the default 30 s clock, so use a short countdown where the thresholds are close together
    const total = 4000 * 1.0;
    // thresholds 1000 / 2000 / 3000; use a config with a wide window so both are in it
    const config = { ...IMPATIENCE, windowMs: 5000, marginMs: 0, runMs: { shoulders: 1, scrape: 1, glance: 1 } };
    const d = decide(
      { elapsedMs: 2100, totalMs: total, running: true, busy: false, sinceAimMs: 1500 },
      nothingSpent(),
      config,
    );
    expect(d.play).toBe('scrape');
    expect(d.drop).toEqual(['shoulders']);
  });
  it('never plays two stages from one call', () => {
    const config = { ...IMPATIENCE, windowMs: 99999, marginMs: 0, runMs: { shoulders: 1, scrape: 1, glance: 1 } };
    const d = decide(
      { elapsedMs: 29000, totalMs: TOTAL, running: true, busy: false, sinceAimMs: 1500 },
      nothingSpent(),
      config,
    );
    expect(d.play).toBe('glance');
    expect(d.drop.sort()).toEqual(['scrape', 'shoulders']);
  });
  it('spent stages are ignored', () => {
    const all: Spent = { shoulders: true, scrape: true, glance: true };
    expect(decide(at(25000), all)).toEqual({ play: null, drop: [] });
  });
});

describe('impatience legs', () => {
  it('plant at pitch 0 puts the ankle exactly at the resting ankle y', () => {
    for (const side of sides) {
      const rest = restAnkle(side);
      expect(Math.abs(plant(side, rest.x, 0).ankle.y - rest.y)).toBeLessThan(1e-9);
    }
  });
  it('plant honours the ankle x it is given', () => {
    for (const side of sides) {
      expect(plant(side, 61.25, 7).ankle.x).toBe(61.25);
      expect(plant(side, -3, 0).ankle.x).toBe(-3);
    }
  });
  // Monotonic rise is deliberately NOT the rule. The sole is a rounded curve, so as the hoof tips it
  // rocks like a rocking chair: the contact rolls forward and the ankle height follows the curve's
  // shape about the pivot, which is not a perfect arc. Near 3-5 degrees the ankle dips about 0.005
  // stage units while the sole rolls across its flat. That is correct geometry, not a defect. The
  // real guarantee is that the contact y is constant (pinned below); these two guard the ankle.
  it('the leg never sinks below standing as the hoof tips from 0 to 18 degrees', () => {
    for (const side of sides) {
      for (let p = 0; p <= 18; p += 0.5) {
        expect(plant(side, 50, p).ankle.y).toBeLessThanOrEqual(restAnkle(side).y + 1e-9);
      }
    }
  });
  it('the ankle moves smoothly: no 0.5 degree step jolts it more than 0.25 units', () => {
    for (const side of sides) {
      let prev = plant(side, 50, 0).ankle.y;
      for (let p = 0.5; p <= 18; p += 0.5) {
        const y = plant(side, 50, p).ankle.y;
        expect(Math.abs(y - prev)).toBeLessThanOrEqual(0.25);
        prev = y;
      }
    }
  });
  it('the rest ankle is the calibrated ankle joint the split pieces are placed at', () => {
    for (const side of sides) {
      const { joints, soleHull } = calLegs[side];
      expect(restAnkle(side)).toEqual({ x: joints.ankle[0], y: joints.ankle[1] });
      const deepest = Math.max(...soleHull.map(([, dy]) => dy));
      expect(plant(side, joints.ankle[0], 0).contact.y).toBeCloseTo(joints.ankle[1] + deepest, 9);
    }
  });
  it('the contact point stays on the same ground line at every pitch', () => {
    for (const side of sides) {
      const ground = plant(side, 50, 0).contact.y;
      for (let p = 0; p <= 18; p += 1) {
        expect(plant(side, 50, p).contact.y).toBeCloseTo(ground, 9);
      }
    }
  });
  it('hoofWidth matches the measured full width of the hoof', () => {
    expect(hoofWidth('near')).toBeCloseTo(39.8, 9);
    expect(hoofWidth('far')).toBeCloseTo(39.8, 9);
  });
  it('the first and last frames equal the planted legs', () => {
    const planted = plantedLegs();
    const eps = 1e-6;
    for (const f of [pawFrame(0, 'near', 0), pawFrame(SCRAPE_MS, 'near', SCRAPE_MS - 1)]) {
      for (const leg of ['near', 'far'] as const) {
        expect(Math.abs(f.legs[leg].ankle.x - planted[leg].ankle.x)).toBeLessThan(eps);
        expect(Math.abs(f.legs[leg].ankle.y - planted[leg].ankle.y)).toBeLessThan(eps);
        expect(Math.abs(f.legs[leg].pitch - planted[leg].pitch)).toBeLessThan(eps);
      }
    }
  });
  it('the supporting leg never moves, whichever leg is paw-ing', () => {
    for (const side of sides) {
      const other = side === 'near' ? 'far' : 'near';
      for (let t = 0; t <= SCRAPE_MS; t += 10) {
        const f = pawFrame(t, side, Math.max(0, t - 10));
        expect(f.legs[other].ankle).toEqual(restAnkle(other));
        expect(f.legs[other].pitch).toBe(0);
      }
    }
  });
  it('bite is true on exactly one frame at 16 ms steps', () => {
    let bites = 0;
    let last = 0;
    for (let t = 0; t <= SCRAPE_MS + 16; t += 16) {
      if (pawFrame(t, 'near', last).bite) bites++;
      last = t;
    }
    expect(bites).toBe(1);
  });
  it('bite still lands once at coarse 100 ms steps', () => {
    let bites = 0;
    let last = 0;
    for (let t = 0; t <= SCRAPE_MS + 100; t += 100) {
      if (pawFrame(t, 'near', last).bite) bites++;
      last = t;
    }
    expect(bites).toBe(1);
  });
  it('the near hoof never crosses to the far leg across the cycle', () => {
    const farX = restAnkle('far').x;
    let maxX = Number.NEGATIVE_INFINITY;
    for (let t = 0; t <= SCRAPE_MS; t += 5) {
      const c = pawFrame(t, 'near', Math.max(0, t - 5)).contact;
      if (c) maxX = Math.max(maxX, c.x);
    }
    expect(maxX).toBeLessThan(farX);
  });
  it('contact exists only while the hoof is on the dirt, on the ground line', () => {
    const ground = plant('near', 0, 0).contact.y;
    expect(pawFrame(100, 'near', 90).contact).toBeNull();
    const c = pawFrame(600, 'near', 590).contact;
    expect(c).not.toBeNull();
    expect(c?.y).toBeCloseTo(ground, 9);
  });
});

describe('impatience blending', () => {
  const plainIdle = (): Pose => createPoser(RIG, 1).idle(0, false);
  const scraping = (t: number): Pose => {
    const paw = pawFrame(t, 'near', t - 16);
    return { ...plainIdle(), legs: paw.legs };
  };

  it('walks a bent leg home instead of dropping it where it stood', () => {
    // A guess locked in mid-scrape hands the shot a pose with a hoof in the air. The shot's own
    // opening blend has to carry that hoof down with the rest of him; switching the leg over in one
    // frame would read as a glitch at the exact moment the player is watching.
    // Late in the rake, where the hoof is furthest from where it stands.
    const mid = scraping(800);
    const planted = plainIdle();
    const bent = mid.legs?.near.ankle.x ?? 0;
    const rest = plantedLegs().near.ankle.x;
    expect(Math.abs(bent - rest)).toBeGreaterThan(10);

    let previous = bent;
    for (const u of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      const legs = blend(mid, planted, u).legs;
      expect(legs, `legs at u=${u}`).not.toBeNull();
      const x = legs?.near.ankle.x ?? 0;
      // Each step moves it closer to standing, and never jumps more than a third of the way at once.
      expect(Math.abs(x - rest)).toBeLessThan(Math.abs(previous - rest) + 1e-9);
      expect(Math.abs(x - previous)).toBeLessThan(Math.abs(bent - rest) / 3 + 1e-9);
      previous = x;
    }
    // Once there is nothing left to see in the difference, the planted sprites take over again.
    expect(blend(mid, planted, 1).legs).toBeNull();
  });

  it('leaves a pose with no legs alone', () => {
    const a = plainIdle();
    for (const u of [0, 0.5, 1]) expect(blend(a, plainIdle(), u).legs).toBeNull();
  });
});

describe('what the player is doing moves the thresholds', () => {
  const UNTOUCHED = Number.POSITIVE_INFINITY;

  it('pulls every stage earlier on a question nobody has touched', () => {
    for (const stage of STAGES) {
      const plain = thresholdOf(stage, TOTAL);
      expect(thresholdOf(stage, TOTAL, { sinceAimMs: UNTOUCHED })).toBeCloseTo(plain * EAGER, 6);
    }
    expect(thresholdOf('shoulders', TOTAL, { sinceAimMs: UNTOUCHED })).toBe(5250);
  });

  it('leaves the thresholds alone for someone still working the ruler', () => {
    for (const stage of STAGES) expect(thresholdOf(stage, TOTAL, { sinceAimMs: 1000 })).toBe(thresholdOf(stage, TOTAL));
  });

  it('brings the glance forward once a chosen number has been sat on, but never before the scrape', () => {
    // settled early: pulled forward to just after the scrape's slot, and no further
    const early = thresholdOf('glance', TOTAL, { sinceAimMs: 9000, elapsedMs: 12000 });
    expect(early).toBeLessThan(thresholdOf('glance', TOTAL));
    expect(early).toBeGreaterThan(thresholdOf('scrape', TOTAL) + IMPATIENCE.runMs.scrape);
    // and the other two are untouched by settling
    for (const stage of ['shoulders', 'scrape'] as const)
      expect(thresholdOf(stage, TOTAL, { sinceAimMs: SETTLED_MS, elapsedMs: 12000 })).toBe(thresholdOf(stage, TOTAL));
  });

  it('a late settler still gets the glance, rather than falling between the two moments', () => {
    // They worked the ruler until 17 s, so the pulled-forward slot at ~16.6 s is already gone.
    // The glance has to follow them settling, not a time that has been and went.
    const spent: Spent = { ...nothingSpent(), shoulders: true, scrape: true };
    let played: number | null = null;
    for (let t = 17_000; t <= TOTAL; t += 50) {
      const d = decide(at(t, { sinceAimMs: t - 17_000 }), spent);
      if (d.play === 'glance' && played === null) played = t;
      for (const st of d.drop) spent[st] = true;
    }
    expect(played).not.toBeNull();
    // 2.5 s after they went quiet, give or take a frame
    expect(played as number).toBeGreaterThanOrEqual(19_500);
    expect(played as number).toBeLessThan(19_500 + IMPATIENCE.windowMs);
  });

  it('someone who settles early still waits for the scrape to have had its turn', () => {
    const spent: Spent = { ...nothingSpent(), shoulders: true, scrape: true };
    let played: number | null = null;
    for (let t = 3000; t <= TOTAL; t += 50) {
      const d = decide(at(t, { sinceAimMs: t - 3000 }), spent);
      if (d.play === 'glance' && played === null) played = t;
      for (const st of d.drop) spent[st] = true;
    }
    expect(played).not.toBeNull();
    expect(played as number).toBeGreaterThan(thresholdOf('scrape', TOTAL) + IMPATIENCE.runMs.scrape);
  });

  it('holds a due stage while the ruler is moving, without spending or dropping it', () => {
    const spent = nothingSpent();
    const d = decide(at(7500, { sinceAimMs: AIM_GRACE_MS - 1 }), spent);
    expect(d.play).toBeNull();
    expect(d.drop).toEqual([]);
    // the moment they pause, inside the same window, it plays
    expect(decide(at(7600, { sinceAimMs: AIM_GRACE_MS + 1 }), spent).play).toBe('shoulders');
  });

  it('lets a held stage lapse if the player keeps aiming past its window', () => {
    const late = at(7500 + IMPATIENCE.windowMs + 1, { sinceAimMs: 0 });
    const d = decide(late, nothingSpent());
    expect(d.play).toBeNull();
    expect(d.drop).toContain('shoulders');
  });

  it('a player who never stops aiming never sees a gesture', () => {
    const spent: Spent = nothingSpent();
    let played = 0;
    for (let t = 0; t <= TOTAL; t += 50) {
      const d = decide(at(t, { sinceAimMs: 0 }), spent);
      if (d.play) played++;
      for (const st of d.drop) spent[st] = true;
    }
    expect(played).toBe(0);
  });
});

describe('the bullseye stomp', () => {
  const rest = plantedLegs();

  it('starts and ends exactly where the planted leg stands', () => {
    for (const t of [0, STOMP_MS]) {
      const f = stompFrame(t, 'near', t - 1);
      expect(f.legs.near.ankle.x).toBeCloseTo(rest.near.ankle.x, 6);
      expect(f.legs.near.ankle.y).toBeCloseTo(rest.near.ankle.y, 6);
      expect(f.legs.near.pitch).toBeCloseTo(0, 6);
      expect(f.body.x).toBeCloseTo(0, 6);
      expect(f.body.y).toBeCloseTo(0, 6);
    }
  });

  it('leaves the supporting leg pinned to its own mark throughout', () => {
    for (let t = 0; t <= STOMP_MS; t += 20) {
      const f = stompFrame(t, 'near', t - 20);
      expect(f.legs.far.ankle.x).toBeCloseTo(rest.far.ankle.x, 6);
      expect(f.legs.far.ankle.y).toBeCloseTo(rest.far.ankle.y, 6);
    }
  });

  it('lands exactly twice however coarsely it is sampled', () => {
    for (const step of [4, 16, 33, 50, 120]) {
      let hits = 0;
      let last = -1;
      for (let t = 0; t <= STOMP_MS; t += step) {
        if (stompFrame(t, 'near', last).hit) hits++;
        last = t;
      }
      expect(hits, `at ${step} ms a frame`).toBe(2);
    }
  });

  it('is touching the ground on the frames it reports a landing, and above it at the apex', () => {
    let last = -1;
    const ground: number[] = [];
    for (let t = 0; t <= STOMP_MS; t += 5) {
      const f = stompFrame(t, 'near', last);
      if (f.hit) {
        expect(f.contact).not.toBeNull();
        ground.push((f.contact as { y: number }).y);
      }
      last = t;
    }
    expect(ground).toHaveLength(2);
    // both landings are on one and the same ground line
    expect(ground[0]).toBeCloseTo(ground[1] as number, 6);
    // and at the top of the raise the hoof is clear of it
    const apex = stompFrame(210, 'near', 200);
    expect(apex.contact).toBeNull();
    expect(apex.legs.near.ankle.y).toBeLessThan(rest.near.ankle.y - 15);
  });

  it('puts his weight down hardest on the first landing', () => {
    const first = stompFrame(320, 'near', 310).body.y;
    const second = stompFrame(500, 'near', 490).body.y;
    expect(first).toBeGreaterThan(second);
    expect(second).toBeGreaterThan(0);
    // and he rises before the first strike rather than sinking into it
    expect(stompFrame(210, 'near', 200).body.y).toBeLessThan(0);
  });

  it('works on the far leg too, pinning the near one', () => {
    const f = stompFrame(320, 'far', 310);
    expect(f.hit).toBe(true);
    expect(f.legs.near.ankle.x).toBeCloseTo(rest.near.ankle.x, 6);
    expect(f.legs.far.ankle.y).toBeCloseTo(rest.far.ankle.y, 6);
  });
});

/** The pose the game would have drawn anyway, which every gesture is a change to. */
const idlePose = () => createPoser(RIG, 1).idle(0, false);

describe('the real camera glance', () => {
  const END = cameraGlance.durationMs;

  it('goes out through the intermediate and comes back through it', () => {
    expect(glanceView(0)).toBe('base');
    expect(glanceView(86)).toBe('base');
    expect(glanceView(87)).toBe('turn25');
    expect(glanceView(173)).toBe('turn25');
    expect(glanceView(174)).toBe('front');
    expect(glanceView(1180)).toBe('front');
    expect(glanceView(1286)).toBe('front');
    expect(glanceView(1287)).toBe('turn25');
    expect(glanceView(1393)).toBe('turn25');
    expect(glanceView(1394)).toBe('base');
    expect(glanceView(END)).toBe('base');
  });

  it('shows the intermediate long enough to be seen at both ends', () => {
    const held = (view: string) => {
      let n = 0;
      for (let t = 0; t <= END; t++) if (glanceView(t) === view) n++;
      return n;
    };
    // Too short and the turn reads as a snap; too long and it reads as a third pose.
    expect(held('turn25')).toBeGreaterThanOrEqual(150);
    expect(held('turn25')).toBeLessThan(260);
  });

  it('takes both blinks entirely within the front hold, so no turned blink art is needed', () => {
    const base = idlePose();
    for (const at of [620, 855]) {
      for (const t of [at, at + 24, at + 25, at + 69, at + 70, at + 94]) {
        expect(glanceView(t), `blink frame ${t}`).toBe('front');
        expect(cameraGlance.apply(base, t, 0).face.eye).toMatch(/^front_(half|closed)$/);
      }
    }
  });

  it('opens and shuts the lid rather than switching it', () => {
    const base = idlePose();
    const seen = [];
    for (let t = 610; t <= 725; t++) seen.push(cameraGlance.apply(base, t, 0).face.eye);
    expect(new Set(seen)).toEqual(new Set(['front_open', 'front_half', 'front_closed']));
    // half before closed, and half again on the way back up
    const first = seen.indexOf('front_half');
    const shut = seen.indexOf('front_closed');
    expect(first).toBeLessThan(shut);
    expect(seen.lastIndexOf('front_half')).toBeGreaterThan(seen.lastIndexOf('front_closed'));
  });

  it("hangs each view's face on that view's own sprites, and leaves the baseline alone", () => {
    const base = idlePose();
    for (const t of [0, 40, 86, 1394, 1450, END]) {
      const p = cameraGlance.apply(base, t, 0);
      expect(p.headView, `t=${t}`).toBe('base');
      expect(p.face.eye).toBe(base.face.eye);
    }
    for (const [t, view] of [
      [100, 'turn25'],
      [400, 'front'],
      [1300, 'turn25'],
    ] as const) {
      const p = cameraGlance.apply(base, t, 0);
      expect(p.headView).toBe(view);
      expect(p.face.eye.startsWith(`${view}_`), `eye at ${t}`).toBe(true);
      expect(p.face.brow.startsWith(`${view}_`), `brow at ${t}`).toBe(true);
      expect(p.face.mouth).toBe(`${view}_flat`);
    }
  });

  it('raises the brow only once he has arrived, not while he is turning', () => {
    const base = idlePose();
    expect(cameraGlance.apply(base, 100, 0).face.brow).toBe('turn25_neutral');
    expect(cameraGlance.apply(base, 200, 0).face.brow).toBe('front_neutral');
    expect(cameraGlance.apply(base, 400, 0).face.brow).toBe('front_raised');
    expect(cameraGlance.apply(base, 1200, 0).face.brow).toBe('front_neutral');
  });

  it("leaves the body, bow, feet and the feather's own angle untouched", () => {
    const base = idlePose();
    for (const t of [100, 400, 900, 1300]) {
      const p = cameraGlance.apply(base, t, 0);
      expect(p.body).toEqual(base.body);
      expect(p.bow).toEqual(base.bow);
      expect(p.legs).toEqual(base.legs);
      expect(p.rot.feather).toBe(base.rot.feather);
      expect(p.rot.head).toBe(base.rot.head);
    }
  });

  it('never leaves a turned head behind when a pose is blended away from it', () => {
    const base = idlePose();
    const turned = cameraGlance.apply(base, 400, 0);
    expect(turned.headView).toBe('front');
    // Even at the very start of the blend, the head is the one being blended TO.
    for (const u of [0.01, 0.2, 0.34, 0.35, 0.8]) {
      expect(blend(turned, base, u).headView, `u=${u}`).toBe('base');
    }
  });
});
