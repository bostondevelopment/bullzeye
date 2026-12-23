import type { Shot } from '../../domain/placement';
import type { ShotCue } from '../shot/scene';
import { type Sound, voicesFor } from './cues';

/**
 * Plays the game's sounds through the Web Audio API.
 *
 * Browsers allow sound only after a tap or a key press, so nothing is built or downloaded until the
 * first one -- and not even then with the sound off. Every failure here is silence: a sound that is
 * late, missing or refused never holds up the game.
 */

const KEY = 'bullzeye:sound:v1';
const VOLUME = 0.8;
/** How long a sound takes to get out of the way when it is cut off. */
const FADE_S = 0.08;

const files = import.meta.glob<string>('./clips/*.m4a', { eager: true, query: '?url', import: 'default' });

interface Clip {
  buffer: AudioBuffer;
  /** Seconds of silence before the sound itself. */
  lead: number;
}

let on = savedSound();
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let loading = false;
const takes = new Map<string, Clip[]>();
const lastTake = new Map<string, number>();
const playing = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>();

function savedSound(): boolean {
  try {
    return globalThis.localStorage?.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export const soundOn = () => on;

export function setSound(next: boolean): void {
  on = next;
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, 'off');
  } catch {
    // private browsing: the choice lasts for this visit
  }
  if (on) wake();
  else stopSounds();
}

/** `hit-2` is a take of `hit`. */
export const soundOf = (path: string): string => path.replace(/^.*\//, '').replace(/(-\d+)?\.m4a$/, '');

/**
 * Where the sound starts. AAC puts some silence in front, how much depends on who decodes it, and
 * 40 ms of it is enough to hear an arrow land late.
 */
export function leadIn(samples: Float32Array, sampleRate: number): number {
  const first = samples.findIndex((s) => Math.abs(s) > 0.01);
  return first < 0 ? 0 : Math.max(0, first / sampleRate - 0.002);
}

async function load(audio: AudioContext): Promise<void> {
  if (loading) return;
  loading = true;
  const fetched = await Promise.allSettled(
    Object.entries(files).map(async ([path, url]) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} for ${url}`);
      return { path, bytes: await res.arrayBuffer() };
    }),
  );
  const got = fetched.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  // offline, say: use none of it, and try again at the next tap
  if (got.length < fetched.length) {
    loading = false;
    return;
  }
  // A browser that cannot decode one of these never will, so that is not tried again.
  await Promise.allSettled(
    got.map(async ({ path, bytes }) => {
      const buffer = await audio.decodeAudioData(bytes);
      const name = soundOf(path);
      const clip = { buffer, lead: leadIn(buffer.getChannelData(0), buffer.sampleRate) };
      takes.set(name, [...(takes.get(name) ?? []), clip]);
    }),
  );
}

/** Starts the audio, or starts it again after a phone call or a trip to another app. Only works inside a tap or key press. */
function wake(): void {
  if (!on || document.hidden || typeof AudioContext !== 'function') return;
  try {
    if (!ctx) {
      // Mixes with the player's own music instead of stopping it, and keeps to the phone's silent switch.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      ctx = new AudioContext({ latencyHint: 'interactive' });
      master = ctx.createGain();
      master.gain.value = VOLUME;
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => undefined);
    void load(ctx);
  } catch {
    ctx = null;
  }
}

/** Listens for the first tap, and for the page being put away and brought back. */
export function startSound(): void {
  for (const type of ['click', 'touchend', 'keydown']) {
    document.addEventListener(type, wake, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) {
      stopSounds();
      ctx.suspend().catch(() => undefined);
    } else if (on) ctx.resume().catch(() => undefined);
  });
}

function pick(sound: Sound): Clip | undefined {
  const list = takes.get(sound);
  if (!list?.length) return undefined;
  // any take but the last one heard
  const last = lastTake.get(sound) ?? -1;
  let i = Math.floor(Math.random() * list.length);
  if (i === last) i = (i + 1) % list.length;
  lastTake.set(sound, i);
  return list[i];
}

/** Tunes stay in tune; everything else is nudged up or down a little so it never sounds like a recording. */
const TUNES: ReadonlySet<Sound> = new Set<Sound>(['win', 'nice', 'lose']);

export function playCue(cue: ShotCue, shot: Shot): void {
  // Not yet running means not yet allowed: playing now would save it all up and let it go at the next tap.
  if (!on || !ctx || !master || ctx.state !== 'running' || document.hidden) return;
  for (const voice of voicesFor(cue, shot)) {
    const clip = pick(voice.sound);
    if (!clip) continue;
    const source = ctx.createBufferSource();
    source.buffer = clip.buffer;
    source.playbackRate.value = voice.rate * (TUNES.has(voice.sound) ? 1 : 0.96 + Math.random() * 0.08);
    const gain = ctx.createGain();
    gain.gain.value = voice.gain;
    source.connect(gain).connect(master);
    const entry = { source, gain };
    playing.add(entry);
    source.onended = () => {
      playing.delete(entry);
      gain.disconnect();
    };
    source.start(ctx.currentTime + voice.at / 1000, clip.lead);
  }
}

/** Cuts off everything playing or waiting to. */
export function stopSounds(): void {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const { source, gain } of playing) {
    gain.gain.setTargetAtTime(0, now, FADE_S / 4);
    source.stop(now + FADE_S);
  }
  playing.clear();
}
