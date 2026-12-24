import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import scoring from '../../data/scoring.json' with { type: 'json' };
import type { ShotCue } from '../../src/client/shot/scene';
import { clockMoment, MOMENTS, roundMoment, voicesFor } from '../../src/client/sound/cues';
import candidates from '../../src/client/sound/lab/candidates.json' with { type: 'json' };
import { leadIn, soundOf } from '../../src/client/sound/player';
import { type Shot, shotFor } from '../../src/domain/placement';

const CUES: ShotCue[] = ['draw', 'release', 'bird', 'fall', 'impact', 'stomp'];
const at = (accuracy: number, guess: number | null = 20): Shot => shotFor({ key: 'q', guess, truth: 10, accuracy });
const SHOTS: Record<string, Shot> = {
  bull: at(100),
  gold: at(95),
  red: at(85),
  blue: at(60),
  navy: at(30),
  white: at(15),
  over: at(2, 20),
  under: at(2, 5),
  none: at(0, null),
};
const heard = (cue: ShotCue, shot: Shot | undefined) => voicesFor(cue, shot as Shot).map((v) => v.sound);

describe('what a shot sounds like', () => {
  it('has a recording for every sound it can ask for, and asks for every recording', () => {
    const have = new Set(readdirSync('src/client/sound/clips').map(soundOf));
    const asked = new Set<string>([
      ...Object.values(SHOTS).flatMap((s) => CUES.flatMap((c) => heard(c, s))),
      ...Object.values(MOMENTS).map((v) => v.sound),
    ]);
    expect([...asked].sort()).toEqual([...have].sort());
  });

  it('keeps the win for a bullseye, and leaves the hit alone for a moment first', () => {
    for (const [name, shot] of Object.entries(SHOTS)) {
      expect(heard('impact', shot).includes('win'), name).toBe(name === 'bull');
    }
    const win = voicesFor('impact', SHOTS.bull as Shot).find((v) => v.sound === 'win');
    expect(win?.at).toBeGreaterThanOrEqual(150);
  });

  it('only sounds like a hit when the arrow is in the target', () => {
    for (const [name, shot] of Object.entries(SHOTS)) {
      expect(heard('impact', shot).includes('hit'), name).toBe(shot.ring !== 'off');
    }
    expect(heard('impact', SHOTS.over)).toContain('over');
    expect(heard('impact', SHOTS.under)).toContain('dirt');
    expect(heard('impact', SHOTS.none)).toContain('dirt');
  });

  it('gives every result a reaction from Bully', () => {
    const voices = ['bellow', 'snort', 'grunt', 'groan', 'sigh'];
    for (const [name, shot] of Object.entries(SHOTS)) {
      expect(
        heard('impact', shot).some((s) => voices.includes(s)),
        name,
      ).toBe(true);
    }
  });
});

describe('clips', () => {
  it('reads takes of one sound from the file names', () => {
    expect(soundOf('./clips/hit-2.m4a')).toBe('hit');
    expect(soundOf('./clips/bellow.m4a')).toBe('bellow');
  });

  it('skips the silence in front of a sound, and none of the sound', () => {
    const samples = new Float32Array(1000).fill(0.5, 100);
    expect(leadIn(samples, 1000)).toBeCloseTo(0.098);
    expect(leadIn(new Float32Array(10).fill(0.5), 1000)).toBe(0);
    expect(leadIn(new Float32Array(10), 1000)).toBe(0);
  });
});

describe('the moments outside a shot', () => {
  const run = (seconds: number[]) => seconds.slice(1).map((now, i) => clockMoment(seconds[i] as number, now));

  it('warns once at ten, ticks from five to one, and leaves zero to the end of time', () => {
    const all = run(Array.from({ length: 31 }, (_, i) => 30 - i));
    expect(all.filter((m) => m === 'warn')).toHaveLength(1);
    expect(all.filter((m) => m === 'tick')).toHaveLength(5);
    expect(clockMoment(11, 10)).toBe('warn');
    expect(clockMoment(1, 0)).toBeNull();
  });

  it('never plays the seconds that were missed', () => {
    expect(run([20, 3])).toEqual([null]);
    expect(run([12, 9, 8])).toEqual([null, null]);
    expect(run([30, 0])).toEqual([null]);
    expect(run([4, 30])).toEqual([null]);
    expect(run([5, 5])).toEqual([null]);
  });

  it('closes a round by its rating', () => {
    const tune = (total: number) => roundMoment(total, scoring.ratings);
    expect([500, 325].map(tune)).toEqual(['great', 'great']);
    expect([324, 125].map(tune)).toEqual(['fine', 'fine']);
    expect([124, 0].map(tune)).toEqual(['poor', 'poor']);
  });

  it('plays every chosen recording as loud as it was in the lab, at its own speed', () => {
    const voices = [
      ...Object.values(MOMENTS),
      ...Object.values(SHOTS).flatMap((s) => CUES.flatMap((c) => voicesFor(c, s))),
    ];
    const chosen = candidates.filter((c) => c.status === 'in the game');
    expect(chosen).toHaveLength(21);
    for (const c of chosen) {
      const here = voices.filter((v) => v.slot === c.slot);
      expect(here.length, c.slot).toBeGreaterThan(0);
      for (const v of here) expect([v.gain, v.rate], c.slot).toEqual([c.gain, 1]);
    }
  });
});

describe('the lab candidates', () => {
  it('each have a source, a licence and every file they name', () => {
    expect(new Set(candidates.map((c) => c.id)).size).toBe(candidates.length);
    for (const c of candidates) {
      expect(c.license, c.id).toBe('CC0 1.0');
      expect(c.url, c.id).toMatch(/^https:\/\/(freesound\.org\/s\/\d+\/|kenney\.nl\/)/);
      for (const t of c.takes) {
        expect(existsSync(`src/client/sound/lab/clips/${t.file}`), t.file).toBe(true);
        expect(t.end).toBeLessThanOrEqual(c.sourceSeconds + 0.001);
      }
    }
  });
});
