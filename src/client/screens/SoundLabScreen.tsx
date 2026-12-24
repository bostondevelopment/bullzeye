import { useEffect, useRef, useState } from 'preact/hooks';
import { type Shot, shotFor } from '../../domain/placement';
import type { ShotCue } from '../shot/scene';
import { MOMENTS, type Moment, type Slot, type Voice, voicesFor } from '../sound/cues';
import { applyPick, applyPicks, CANDIDATES, loadPicks, type Pick, type Picks, savePicks } from '../sound/lab/mix';
import { play, playCue, playMoment, soundOn, soundReady, startSound, stopSounds } from '../sound/player';

/**
 * The sound lab, at #sound-lab on the dev server. Each sound the game makes is beside the recordings
 * that might replace it. Nothing here changes the game: picks are kept in this browser, are heard in
 * the scenarios below and at `/?mix`, and reach players only once they are built into `clips/`.
 */

const shot = (accuracy: number, guess: number | null = 20): Shot => shotFor({ key: 'lab', guess, truth: 10, accuracy });
const BULL = shot(100);
const OVER = shot(2, 20);
const UNDER = shot(2, 5);
const NONE = shot(0, null);

/** Where each slot is heard in the game, and the voice the game plays there now. */
const from = (cue: ShotCue, s: Shot, slot: Slot): Voice | undefined => voicesFor(cue, s).find((v) => v.slot === slot);
const SLOTS: { slot: Slot; name: string; voice: Voice | undefined }[] = [
  { slot: 'lock', name: 'Locking in an answer', voice: MOMENTS.lock },
  { slot: 'warn', name: '10 seconds left', voice: MOMENTS.warn },
  { slot: 'tick', name: 'Last 5 seconds', voice: MOMENTS.tick },
  { slot: 'timeup', name: 'Time’s up', voice: MOMENTS.timeup },
  { slot: 'whoosh', name: 'Arrow in flight', voice: from('release', BULL, 'whoosh') },
  { slot: 'over', name: 'Arrow flying over the target', voice: from('impact', OVER, 'over') },
  { slot: 'fall', name: 'Arrow falling back down', voice: from('fall', NONE, 'fall') },
  { slot: 'accent', name: 'Weight under a bullseye hit', voice: from('impact', BULL, 'accent') },
  { slot: 'stomp', name: 'Bully’s celebration stomp', voice: from('stomp', BULL, 'stomp') },
  { slot: 'dirt', name: 'Arrow in the dirt', voice: from('impact', UNDER, 'dirt') },
  { slot: 'bellow', name: 'Bully: bullseye', voice: from('impact', BULL, 'bellow') },
  { slot: 'snort', name: 'Bully: close, or a nice shot', voice: from('impact', shot(85), 'snort') },
  { slot: 'grunt', name: 'Bully: on the board', voice: from('impact', shot(60), 'grunt') },
  { slot: 'groan', name: 'Bully: wide', voice: from('impact', shot(30), 'groan') },
  { slot: 'sigh', name: 'Bully: missed', voice: from('impact', UNDER, 'sigh') },
  { slot: 'win', name: 'Tune: bullseye', voice: from('impact', BULL, 'win') },
  { slot: 'nice', name: 'Tune: so close', voice: from('impact', shot(95), 'nice') },
  { slot: 'lose', name: 'Tune: missed', voice: from('impact', UNDER, 'lose') },
  { slot: 'great', name: 'Results: a great round', voice: MOMENTS.great },
  { slot: 'fine', name: 'Results: a fine round', voice: MOMENTS.fine },
  { slot: 'poor', name: 'Results: a poor round', voice: MOMENTS.poor },
];

type Step = [ms: number, run: () => void];
const cue =
  (c: ShotCue, s: Shot): Step[1] =>
  () =>
    playCue(c, s);
const moment =
  (m: Moment): Step[1] =>
  () =>
    playMoment(m);

/** The scene's own timings, for a phone-width shot. */
function shotSteps(s: Shot, at = 0): Step[] {
  const lands = s.noAnswer ? 1980 : s.ring === 'off' && s.high ? 1333 : 1180;
  const steps: Step[] = [
    [at + 240, cue('draw', s)],
    [at + 840, cue('release', s)],
    [at + 990, cue('bird', s)],
    [at + lands, cue('impact', s)],
  ];
  if (s.noAnswer) steps.push([at + 1720, cue('fall', s)]);
  if (s.perfect) steps.push([at + lands + 1420, cue('stomp', s)], [at + lands + 1600, cue('stomp', s)]);
  return steps;
}

const locked = (s: Shot): Step[] => [[0, moment('lock')], ...shotSteps(s, 30)];
const SCENARIOS: { name: string; steps: Step[] }[] = [
  { name: 'Bullseye', steps: locked(BULL) },
  { name: 'So close', steps: locked(shot(95)) },
  { name: 'Nice shot', steps: locked(shot(85)) },
  { name: 'On the board', steps: locked(shot(60)) },
  { name: 'Wide', steps: locked(shot(30)) },
  { name: 'Over the target', steps: locked(OVER) },
  { name: 'Into the dirt', steps: locked(UNDER) },
  {
    name: 'Clock runs out',
    steps: [
      [0, moment('warn')],
      ...[1, 2, 3, 4, 5].map((n): Step => [n * 1000 + 500, moment('tick')]),
      [6500, moment('timeup')],
      ...shotSteps(NONE, 6530),
    ],
  },
  { name: 'Great round', steps: [[0, moment('great')]] },
  { name: 'Fine round', steps: [[0, moment('fine')]] },
  { name: 'Poor round', steps: [[0, moment('poor')]] },
];

export function SoundLabScreen() {
  const [picks, setPicks] = useState<Picks>(loadPicks);
  /** The latest picks, for two choices made before the page has drawn the first. */
  const latest = useRef(picks);
  latest.current = picks;
  const timers = useRef<number[]>([]);

  useEffect(() => {
    startSound();
    void applyPicks(picks);
    return () => stop();
  }, []);

  const stop = () => {
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
    stopSounds();
  };
  const run = async (steps: Step[]) => {
    stop();
    await soundReady();
    stop();
    timers.current = steps.map(([ms, go]) => window.setTimeout(go, ms));
  };
  const choose = (slot: Slot, pick: Pick) => {
    const next = { ...latest.current, [slot]: pick };
    latest.current = next;
    setPicks(next);
    savePicks(next);
    return applyPick(slot, pick);
  };
  /** Plays one choice alone, whatever is picked, then puts the pick back. */
  const hear = async (slot: Slot, voice: Voice, pick: Pick) => {
    stop();
    await soundReady();
    await applyPick(slot, pick);
    play([{ ...voice, at: 0 }], 'round');
    await applyPick(slot, latest.current[slot]);
  };
  const reset = () => {
    stop();
    for (const { slot } of SLOTS) void applyPick(slot, undefined);
    setPicks({});
    savePicks({});
  };

  return (
    <main class="sound-lab">
      <header>
        <h1>Sound lab</h1>
        <p>
          Play each choice, then pick one. Picks stay in this browser and change nothing for players. To hear them in
          the real game, open <a href="/?mix">the game with your picks</a>.
        </p>
        {!soundOn() && <p role="alert">Sound is off in the game’s Settings on this browser. Turn it on there first.</p>}
      </header>

      <section aria-labelledby="lab-scenes">
        <h2 id="lab-scenes">Whole moments, with your picks</h2>
        <div class="lab-buttons">
          {SCENARIOS.map((s) => (
            <button key={s.name} type="button" onClick={() => void run(s.steps)}>
              {s.name}
            </button>
          ))}
          <button type="button" class="stop" onClick={stop}>
            Stop
          </button>
        </div>
      </section>

      <section aria-labelledby="lab-slots">
        <h2 id="lab-slots">Sound by sound</h2>
        {SLOTS.map(({ slot, name, voice }) => {
          if (!voice) return null;
          const picked = picks[slot]?.choice ?? 'current';
          const options = CANDIDATES.filter((c) => c.slot === slot);
          const chosen = options.find((c) => c.id === picked);
          const gain = picks[slot]?.gain ?? chosen?.gain ?? voice.gain;
          const row = (choice: string, title: string, detail: preact.ComponentChildren, playable = true) => (
            <li key={choice}>
              <label>
                <input
                  type="radio"
                  name={slot}
                  checked={picked === choice}
                  onChange={() => void choose(slot, { choice })}
                />
                <b>{title}</b>
              </label>
              {playable && (
                <button
                  type="button"
                  aria-label={`Play ${title} for ${name}`}
                  onClick={() => void hear(slot, voice, picked === choice ? { choice, gain } : { choice })}
                >
                  Play
                </button>
              )}
              <small>{detail}</small>
            </li>
          );
          return (
            <fieldset key={slot} data-slot={slot}>
              <legend>{name}</legend>
              <ul>
                {row('current', 'Current', `Volume ${voice.gain}, speed ${voice.rate}`)}
                {options.map((c, i) =>
                  row(
                    c.id,
                    `${'ABC'[i]}: ${c.title}${c.status === 'in the game' ? ' (in the game)' : ''}`,
                    <>
                      <a href={c.url} target="_blank" rel="noreferrer">
                        {c.author}
                      </a>
                      {`, ${c.license}. Cut ${c.takes.map((t) => `${t.start}–${t.end} s`).join(' and ')}. ${c.takes.map((t) => `${t.seconds} s`).join(', ')}.`}
                      {c.note && <strong> {c.note}.</strong>}
                    </>,
                  ),
                )}
                {row('off', 'No sound', 'Leave this moment silent', false)}
              </ul>
              {chosen && (
                <label class="gain">
                  Volume {gain.toFixed(2)}
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={gain}
                    onInput={(e) => void choose(slot, { choice: picked, gain: Number(e.currentTarget.value) })}
                  />
                </label>
              )}
            </fieldset>
          );
        })}
      </section>

      <section aria-labelledby="lab-picks">
        <h2 id="lab-picks">Your picks</h2>
        <p>Copy this and send it back to have the picks built into the game.</p>
        <textarea readOnly rows={8} aria-labelledby="lab-picks" value={JSON.stringify(picks, null, 1)} />
        <button type="button" onClick={reset}>
          Clear all picks
        </button>
      </section>
    </main>
  );
}
