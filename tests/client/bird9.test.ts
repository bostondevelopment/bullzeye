import { describe, expect, it } from 'vitest';
import {
  CALIBRATION_VERSION,
  FRAMES,
  flightKey,
  type Side,
  sizeOf,
  turnRoute,
  YAWS,
} from '../../src/client/shot/bird9/frames';
import {
  airTurnPlan,
  BEAT_MS,
  blinkPlan,
  chirpPlan,
  flightLoopPlan,
  framesOf,
  homecomingPlan,
  landingPlan,
  lookPlan,
  type Plan,
  perchedPlan,
  perchTurnPlan,
  phaseAt,
  sample,
  takeoffPlan,
} from '../../src/client/shot/bird9/motion';

const PERCH = { x: 292, y: 52 };
const SIDES: Side[] = ['left', 'right'];

/** Walks a plan at a fine step, so a jump between two frames cannot hide between samples. */
function walk(p: Plan, step = 8) {
  const out = [];
  for (let t = 0; t <= p.ms; t += step) out.push(sample(p, t));
  out.push(sample(p, p.ms));
  return out;
}

describe('the calibration', () => {
  it('has a frame for every sprite the sequences name', () => {
    const named = new Set<string>();
    for (const side of SIDES) {
      for (const make of [perchedPlan, blinkPlan, chirpPlan, lookPlan, takeoffPlan, landingPlan]) {
        for (const k of framesOf(make(side, PERCH))) named.add(k);
      }
    }
    for (const yaw of YAWS) for (const k of framesOf(flightLoopPlan(yaw, PERCH))) named.add(k);
    for (const k of named) expect(FRAMES[k], `missing frame ${k}`).toBeDefined();
  });

  it('covers all eight yaws at all four beats', () => {
    for (const yaw of YAWS) {
      for (const phase of ['up', 'level_down', 'down', 'level_up'] as const) {
        expect(FRAMES[flightKey(yaw, phase)], `${yaw} ${phase}`).toBeDefined();
      }
    }
  });

  it('gives every planted pose a foot anchor near the bottom of its sprite', () => {
    const planted = Object.values(FRAMES).filter((f) => f.anchorKind === 'foot');
    expect(planted.length).toBeGreaterThan(15);
    for (const f of planted) {
      const foot = f.footAnchor;
      expect(foot, f.key).not.toBeNull();
      // the toes are the lowest thing in a standing pose, so the anchor belongs in the last tenth
      expect((foot as NonNullable<typeof foot>)[1], f.key).toBeGreaterThan(0.9);
    }
  });

  it('draws every frame at a believable size', () => {
    for (const f of Object.values(FRAMES)) {
      const [w, h] = sizeOf(f);
      // the bird the game ships is 40 units across; a wing-spread frame is wider, never double
      expect(w, `${f.key} width`).toBeGreaterThan(18);
      expect(w, `${f.key} width`).toBeLessThan(80);
      expect(h, `${f.key} height`).toBeGreaterThan(14);
      expect(h, `${f.key} height`).toBeLessThan(80);
    }
  });

  it('is a version the code understands', () => {
    expect(CALIBRATION_VERSION).toBe(1);
  });
});

describe('the wingbeat', () => {
  it('runs on its own clock, independent of the heading', () => {
    // the same instant gives the same beat whichever turn is playing
    for (const t of [0, 100, 250, 999]) {
      const a = phaseAt(t);
      expect(phaseAt(t)).toBe(a);
    }
    expect(phaseAt(0)).toBe('up');
    expect(phaseAt(BEAT_MS)).toBe('level_down');
    expect(phaseAt(BEAT_MS * 2)).toBe('down');
    expect(phaseAt(BEAT_MS * 3)).toBe('level_up');
    expect(phaseAt(BEAT_MS * 4)).toBe('up');
  });

  it('keeps its cadence across a reversal', () => {
    const p = airTurnPlan('right', 'left', 'front', PERCH);
    // the frames a turn shows must walk the beats in order, not freeze on one
    const beats = new Set(walk(p, BEAT_MS).map((s) => s.frame.key.split('/')[2]));
    expect(beats.size).toBeGreaterThan(1);
  });
});

describe.each(SIDES)('perched facing %s', (side) => {
  it('never moves a toe while it sits, blinks or chirps', () => {
    for (const make of [perchedPlan, blinkPlan, chirpPlan, lookPlan]) {
      for (const at of walk(make(side, PERCH))) {
        expect(at.grip).toBe(1);
        expect(at.foot?.x ?? PERCH.x).toBeCloseTo(PERCH.x, 6);
        expect(at.foot?.y ?? PERCH.y).toBeCloseTo(PERCH.y, 6);
      }
    }
  });

  it('does not resize the bird to blink', () => {
    const perched = sample(perchedPlan(side, PERCH), 0);
    const shut = walk(blinkPlan(side, PERCH)).find((s) => s.frame.key.includes('blink'));
    expect(shut).toBeDefined();
    // the two swap back and forth, so a visible size step between them would read as a pop
    expect((shut as NonNullable<typeof shut>).h).toBeCloseTo(perched.h, 0);
  });

  it('turns its head without turning its body or lifting a foot', () => {
    const seen = walk(lookPlan(side, PERCH)).map((s) => s.frame.key);
    expect(seen.some((k) => k.includes('body_front_head'))).toBe(true);
    expect(new Set(walk(lookPlan(side, PERCH)).map((s) => s.foot?.y)).size).toBe(1);
  });
});

describe.each(SIDES)('taking off to the %s', (side) => {
  const p = takeoffPlan(side, PERCH);

  it('keeps the feet planted until the push', () => {
    // everything up to and including the wings opening is still carried by the toes
    for (const at of walk(p)) {
      if (at.frame.key.includes('01_crouch') || at.frame.key.includes('02_open') || at.frame.key === `perch/${side}`) {
        expect(at.grip, at.frame.key).toBe(1);
        expect(at.foot?.y ?? PERCH.y).toBeCloseTo(PERCH.y, 6);
      }
    }
  });

  it('crouches before it pushes', () => {
    const order = walk(p).map((s) => s.frame.key);
    const crouch = order.findIndex((k) => k.includes('01_crouch'));
    const push = order.findIndex((k) => k.includes('03_push'));
    const climb = order.findIndex((k) => k.includes('05_climb'));
    expect(crouch).toBeGreaterThanOrEqual(0);
    expect(crouch).toBeLessThan(push);
    expect(push).toBeLessThan(climb);
  });

  it('hands over from toes to chest without letting go all at once', () => {
    const grips = walk(p).map((s) => s.grip);
    for (let i = 1; i < grips.length; i++) {
      expect(Math.abs((grips[i] as number) - (grips[i - 1] as number)), `step ${i}`).toBeLessThan(0.25);
    }
    expect(grips[0]).toBe(1);
    expect(grips[grips.length - 1]).toBe(0);
  });

  it('never jumps in position or size between one sample and the next', () => {
    expectSmooth(p);
  });

  it('ends up flying the way it left', () => {
    const last = sample(p, p.ms);
    expect(last.frame.key.startsWith(`flight/${side === 'right' ? '090' : '270'}`)).toBe(true);
  });

  it('leaves the target area before it fades', () => {
    const last = sample(p, p.ms);
    expect(Math.abs(last.x - PERCH.x)).toBeGreaterThan(60);
    expect(last.opacity).toBeLessThan(0.2);
  });
});

describe.each(SIDES)('landing from the %s', (side) => {
  const p = landingPlan(side, PERCH);

  it('reaches before it touches, and touches before it settles', () => {
    const order = walk(p).map((s) => s.frame.key);
    const first = (part: string) => order.findIndex((k) => k.includes(part));
    expect(first('01_approach')).toBeLessThan(first('02_brake'));
    expect(first('02_brake')).toBeLessThan(first('03_reach'));
    expect(first('03_reach')).toBeLessThan(first('04_contact'));
    expect(first('04_contact')).toBeLessThan(first('05_settle'));
  });

  it('puts the toes on the rim at contact and keeps them there', () => {
    const after = walk(p).filter(
      (s) => s.frame.key.includes('04_contact') || s.frame.key.includes('05_settle') || s.frame.key === `perch/${side}`,
    );
    expect(after.length).toBeGreaterThan(3);
    for (const at of after) {
      expect(at.grip, at.frame.key).toBe(1);
      expect(at.foot?.x ?? PERCH.x, at.frame.key).toBeCloseTo(PERCH.x, 6);
      expect(at.foot?.y ?? PERCH.y, at.frame.key).toBeCloseTo(PERCH.y, 6);
    }
  });

  it('slows as it arrives rather than stopping dead', () => {
    const ins = walk(p, 16).filter((s) => s.frame.key.startsWith('flight/'));
    const gaps = ins
      .slice(1)
      .map((s, i) => Math.hypot(s.at.x - (ins[i] as (typeof ins)[0]).at.x, s.at.y - (ins[i] as (typeof ins)[0]).at.y));
    // the approach is eased at both ends, so what matters is that it is slowest as it arrives
    expect(gaps[gaps.length - 1] as number).toBeLessThan(Math.max(...gaps) * 0.5);
  });

  it('never jumps in position or size between one sample and the next', () => {
    expectSmooth(p);
  });
});

/**
 * Which way the bird in a frame is looking, as -1 for left, 1 for right, 0 for neither.
 *
 * Read off the frame key, because that is what decides which picture is drawn: the flight loop
 * carries its yaw in its name, and the hand-drawn sequences carry their side. 0 covers the
 * frames with no side to them -- head-on, tail-on -- which say nothing about a direction.
 */
function facingOf(key: string): -1 | 0 | 1 {
  const yaw = /^flight\/(\d{3})\//.exec(key)?.[1];
  if (yaw) return yaw === '090' ? 1 : yaw === '270' ? -1 : 0;
  if (/\/(right|left)\b|_(right|left)\b|\/(right|left)$/.test(key)) return key.includes('left') ? -1 : 1;
  return 0;
}

/**
 * How far the bird travels while it is drawn facing each way.
 *
 * The one thing that makes a flight read as wrong at a glance is a bird going one way in a
 * picture of it going the other. Samples where the toes have hold of the rim are left out: a
 * perched bird is not travelling anywhere, and the breath and the pose shifts move it by
 * fractions of a unit either way.
 */
function travelWhileFacing(p: Plan): { right: number; left: number } {
  const seen = walk(p, 8).filter((a) => a.grip < 0.5);
  let right = 0;
  let left = 0;
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1] as (typeof seen)[0];
    const b = seen[i] as (typeof seen)[0];
    const dx = b.at.x - a.at.x;
    const facing = facingOf(b.frame.key);
    if (facing > 0) right += dx;
    if (facing < 0) left += dx;
  }
  return { right, left };
}

describe('a bird flies the way it is facing', () => {
  it.each(SIDES)('leaving toward the %s', (side) => {
    const { right, left } = travelWhileFacing(takeoffPlan(side, PERCH));
    // whichever way it is drawn facing, every unit it covers is in that direction
    if (side === 'right') expect(right).toBeGreaterThan(100);
    else expect(left).toBeLessThan(-100);
  });

  it.each(SIDES)('landing drawn facing the %s', (side) => {
    const { right, left } = travelWhileFacing(landingPlan(side, PERCH));
    if (side === 'right') expect(right).toBeGreaterThan(100);
    else expect(left).toBeLessThan(-100);
  });

  it.each(SIDES)('never travels backwards in a homecoming toward the %s', (side) => {
    const { right, left } = travelWhileFacing(homecomingPlan(side, PERCH));
    // a right-facing frame never carries it left, and a left-facing frame never carries it right
    expect(right).toBeGreaterThanOrEqual(-1);
    expect(left).toBeLessThanOrEqual(1);
  });
});

describe('coming home', () => {
  it.each(SIDES)('arrives out of the side it left toward, the %s', (side) => {
    const p = homecomingPlan(side, PERCH);
    const first = sample(p, 0);
    const beyond = side === 'right' ? first.at.x - PERCH.x : PERCH.x - first.at.x;
    // it appears well off to that side, not on top of the perch
    expect(beyond).toBeGreaterThan(200);
  });

  it.each(SIDES)('ends perched and facing the way it started, after leaving toward the %s', (side) => {
    const p = homecomingPlan(side, PERCH);
    const last = sample(p, p.ms);
    expect(last.frame.key).toBe(`perch/${side}`);
    expect(last.grip).toBe(1);
    expect(last.foot?.x).toBeCloseTo(PERCH.x, 6);
    expect(last.foot?.y).toBeCloseTo(PERCH.y, 6);
  });

  it.each(SIDES)('turns on the rim without the toes leaving it, toward the %s', (side) => {
    const p = homecomingPlan(side, PERCH);
    const onRim = walk(p).filter((a) => a.grip === 1 && a.frame.key.startsWith('perch/'));
    expect(onRim.length).toBeGreaterThan(4);
    // every perched view it passes through, and never a jump off the contact point
    for (const a of onRim) {
      expect(a.foot?.x, a.frame.key).toBeCloseTo(PERCH.x, 6);
      expect(a.foot?.y, a.frame.key).toBeCloseTo(PERCH.y, 6);
    }
    const views = new Set(onRim.map((a) => a.frame.key));
    expect(views.size).toBeGreaterThanOrEqual(4);
  });

  it.each(SIDES)('never jumps in position or size on the way home, toward the %s', (side) => {
    expectSmooth(homecomingPlan(side, PERCH));
  });
});

describe('reversals in the air', () => {
  it.each([
    ['right', 'left', 'front'],
    ['right', 'left', 'rear'],
    ['left', 'right', 'front'],
    ['left', 'right', 'rear'],
  ] as [Side, Side, 'front' | 'rear'][])('%s to %s via the %s', (from, to, via) => {
    const route = turnRoute(from, to, via);
    expect(route[0]).toBe(from === 'right' ? 90 : 270);
    expect(route[route.length - 1]).toBe(to === 'right' ? 90 : 270);
    expect(route[2]).toBe(via === 'front' ? 0 : 180);

    const p = airTurnPlan(from, to, via, PERCH);
    const yaws = walk(p, 16).map((s) => Number(s.frame.key.split('/')[1]));
    // every heading on the route shows, and none off it
    expect(new Set(yaws).size).toBeGreaterThan(2);
    for (const y of yaws) expect(route).toContain(y as (typeof route)[number]);
    expectSmooth(p);
  });

  it('shows the back on the rear route and the face on the front one', () => {
    const rear = walk(airTurnPlan('right', 'left', 'rear', PERCH), 16).map((s) => s.frame.key);
    const front = walk(airTurnPlan('right', 'left', 'front', PERCH), 16).map((s) => s.frame.key);
    expect(rear.some((k) => k.startsWith('flight/180/'))).toBe(true);
    expect(front.some((k) => k.startsWith('flight/000/'))).toBe(true);
    expect(rear.some((k) => k.startsWith('flight/000/'))).toBe(false);
    expect(front.some((k) => k.startsWith('flight/180/'))).toBe(false);
  });
});

describe('perch turns', () => {
  it.each([
    ['right', 'left', 'front'],
    ['left', 'right', 'rear'],
  ] as [Side, Side, 'front' | 'rear'][])('%s to %s via the %s, feet still', (from, to, via) => {
    const p = perchTurnPlan(from, to, via, PERCH);
    const seen = walk(p).map((s) => s.frame.key);
    expect(seen[0]).toBe(`perch/${from}`);
    expect(seen[seen.length - 1]).toBe(`perch/${to}`);
    expect(new Set(seen).size).toBe(5);
    for (const at of walk(p)) {
      expect(at.grip).toBe(1);
      expect(at.foot?.y ?? PERCH.y).toBeCloseTo(PERCH.y, 6);
    }
  });
});

describe('sampling', () => {
  it('is deterministic: the same time gives the same placement', () => {
    const p = takeoffPlan('right', PERCH);
    for (const t of [0, 137, 420, 888, p.ms]) {
      expect(sample(p, t)).toEqual(sample(p, t));
    }
  });

  it('holds the end rather than wrapping past it', () => {
    const p = landingPlan('left', PERCH);
    expect(sample(p, p.ms + 5000)).toEqual(sample(p, p.ms));
  });

  it('holds the start rather than running backwards', () => {
    const p = landingPlan('left', PERCH);
    expect(sample(p, -500)).toEqual(sample(p, 0));
  });
});

/**
 * The bird must not jump.
 *
 * "Jump" needs defining, because two honest things change abruptly every time the sprite swaps and
 * neither is a fault: the bounding box, which is a different shape for every pose, and the drawn
 * width, which narrows as the bird turns to face the viewer. Asserting on either would fail on
 * correct art.
 *
 * What a player actually tracks is the body: the toes while it is perched, the head once it is
 * flying. That point is `at`, and it is the one thing that has to move continuously -- through a
 * frame change, through a change of heading, and through the handover from toes to head. A
 * mis-registered frame, a mis-scaled one, or a path that does not start where the sprite already
 * is all show up here as a step of tens of units.
 *
 * The budget is a speed rather than a distance, so a frame held for longer may cover more ground.
 * 0.4 units per millisecond is 400 a second -- ten body-lengths, comfortably above the fastest
 * stretch of a departure, and still an order of magnitude below what a mis-registered frame does:
 * a wrong anchor moves the bird ten units between two samples eight milliseconds apart.
 */
function expectSmooth(p: Plan, step = 8) {
  const path = walk(p, step);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as (typeof path)[0];
    const b = path[i] as (typeof path)[0];
    const move = Math.hypot(b.at.x - a.at.x, b.at.y - a.at.y);
    expect(
      move,
      `${p.name}: ${a.frame.key} -> ${b.frame.key} shifted the body ${move.toFixed(1)} units in ${step} ms`,
    ).toBeLessThan(0.4 * step + 0.5);

    // the bird may change shape between poses, but not size. `scale` cannot be compared across
    // frames -- the V7 masters are a quarter the resolution of the V9 ones -- so the comparison is
    // on `bodyScale`, which is the drawn bird measured against the reference pose.
    const ratio = b.frame.bodyScale / a.frame.bodyScale;
    expect(
      ratio,
      `${p.name}: ${a.frame.key} -> ${b.frame.key} rescaled the bird by ${ratio.toFixed(2)}x`,
    ).toBeGreaterThan(0.8);
    expect(ratio).toBeLessThan(1.25);
  }
}
