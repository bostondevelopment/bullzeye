import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shotFor } from '../../src/domain/placement';

/** Just enough of Web Audio to see what is started and what is stopped. */
interface Played {
  url: string;
  rate: number;
  gain: number;
  stopped: boolean;
}
let played: Played[];
let page: { hidden: boolean; addEventListener(type: string, go: () => void): void };
let tap: () => void;

class FakeContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  createGain() {
    const gain = { value: 1, setTargetAtTime: () => undefined };
    return { gain, connect: (to: unknown) => to, disconnect: () => undefined };
  }
  createDynamicsCompressor() {
    return { connect: (to: unknown) => to };
  }
  createBufferSource() {
    const entry: Played = { url: '', rate: 1, gain: 0, stopped: false };
    const source = {
      buffer: null as unknown as { url: string },
      playbackRate: { value: 1 },
      connect(to: { gain: { value: number } }) {
        entry.gain = to.gain.value;
        return to;
      },
      start() {
        Object.assign(entry, { url: source.buffer.url, rate: source.playbackRate.value });
        played.push(entry);
      },
      stop() {
        entry.stopped = true;
      },
    };
    return source;
  }
  async decodeAudioData(url: string) {
    return { url, sampleRate: 44100, getChannelData: () => new Float32Array([0.5]) };
  }
  resume = async () => undefined;
  suspend = async () => undefined;
}

async function player() {
  const mod = await import('../../src/client/sound/player');
  mod.startSound();
  tap();
  await mod.soundReady();
  return mod;
}
const names = () => played.map((p) => p.url.replace(/^.*\//, '').replace(/(-\d+)?\.m4a.*$/, ''));
const bull = shotFor({ key: 'q', guess: 10, truth: 10, accuracy: 100 });
const edge = shotFor({ key: 'q', guess: 20, truth: 10, accuracy: 30 });
const miss = shotFor({ key: 'q', guess: 5, truth: 10, accuracy: 2 });

beforeEach(() => {
  vi.resetModules();
  played = [];
  page = {
    hidden: false,
    addEventListener: (type, go) => {
      if (type === 'click') tap = go;
    },
  };
  vi.stubGlobal('document', page);
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal('fetch', async (url: string) => ({ ok: true, arrayBuffer: async () => url }));
});
afterEach(() => vi.unstubAllGlobals());

describe('the player', () => {
  it('plays the moments outside a shot, one sound each', async () => {
    const p = await player();
    for (const m of ['lock', 'warn', 'tick', 'timeup', 'great', 'fine', 'poor'] as const) p.playMoment(m);
    expect(names()).toEqual(['lock', 'warn', 'tick', 'timeup', 'great', 'fine', 'lose']);
  });

  it('fills one slot without moving another that shares its recording', async () => {
    const p = await player();
    await p.setSwap('poor', { urls: ['/lab/other.m4a'], gain: 0.4 });
    p.playMoment('poor');
    expect(names()).toEqual(['other']);
    expect(played[0]?.gain).toBe(0.4);
    p.playCue('impact', miss);
    expect(names()).toContain('lose');
    await p.setSwap('poor', null);
    played = [];
    p.playMoment('poor');
    expect(names()).toEqual(['lose']);
  });

  it('plays a replacement at its own speed, not the speed that bent the old one to fit', async () => {
    const p = await player();
    await p.setSwap('hit', { urls: ['/lab/hit.m4a'], gain: 0.5 });
    p.playCue('impact', edge); // the game slows its own hit to 0.88 this far out
    expect(Math.abs((played[0]?.rate ?? 0) - 1)).toBeLessThanOrEqual(0.04);
  });

  it('alternates two takes', async () => {
    const p = await player();
    await p.setSwap('tick', { urls: ['/lab/one.m4a', '/lab/two.m4a'], gain: 0.3 });
    for (let i = 0; i < 6; i++) p.playMoment('tick');
    const heard = names();
    expect(heard).toHaveLength(6);
    for (let i = 1; i < heard.length; i++) expect(heard[i]).not.toBe(heard[i - 1]);
  });

  it('stops the shot without cutting off the closing tune, and the clock without the lock', async () => {
    const p = await player();
    for (const m of ['great', 'warn', 'lock'] as const) {
      await p.setSwap(m, { urls: [`/lab/${m}.m4a`], gain: 0.5 });
      p.playMoment(m);
    }
    p.playCue('draw', bull);
    const stopped = () => names().filter((_, i) => played[i]?.stopped);
    p.stopSounds('shot');
    expect(stopped()).toEqual(['creak']);
    p.stopSounds('clock');
    expect(stopped().sort()).toEqual(['creak', 'warn']);
    p.stopSounds();
    expect(stopped()).toHaveLength(4);
  });

  it('is silent on a hidden page and when turned off', async () => {
    const p = await player();
    p.playCue('draw', bull);
    expect(names()).toEqual(['creak']);
    played = [];
    page.hidden = true;
    p.playCue('draw', bull);
    page.hidden = false;
    p.setSound(false);
    p.playCue('draw', bull);
    expect(played).toEqual([]);
  });
});
