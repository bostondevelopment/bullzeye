import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ShotCue } from '../../src/client/shot/scene';
import { voicesFor } from '../../src/client/sound/cues';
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
    const asked = new Set(Object.values(SHOTS).flatMap((s) => CUES.flatMap((c) => heard(c, s))));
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
    expect(heard('impact', SHOTS.over)).toContain('whoosh');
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
