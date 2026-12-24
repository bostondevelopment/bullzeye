import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { describeShot, type Shot } from '../../domain/placement';
import { loadShot, type ShotModule, shotIfReady } from '../shot/loader';
import type { Scene, ShotCue } from '../shot/scene';
import { layoutFor, MAX_WIDTH, MIN_WIDTH } from '../shot/sceneLayout';
import { playCue, stopSounds } from '../sound/player';
import { useMedia, useReducedMotion, useTheme } from '../state/useMedia';
import { PlainTarget } from './target';

/** The scene's width in stage units for a stage of this shape, in steps of 20 so small resizes do not rebuild it. */
export function sceneWidthFor(w: number, h: number): number {
  if (!(w > 0 && h > 0)) return MIN_WIDTH;
  const units = (302 * w) / h;
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(units / 20) * 20));
}
/** A resize settles for this long before the scene is rebuilt at its new width. */
const RESIZE_MS = 160;

/** How long a shot waits for art that is still downloading before it uses the plain target instead. */
const PATIENCE_MS = 1200;

const WAITING = 'Bully the bull stands by the target with his bow, waiting for your answer.';

/**
 * Bully and his target, on screen for the whole round. With no shot he waits; given one, he takes it. `turn` numbers the shots.
 * Calls `onLand(turn)` when the arrow arrives, or at once if there is nothing to wait for (reduced motion, or the plain target).
 * A tap or the Skip button jumps to the result. Leaving the screen stops everything.
 */
/**
 * What the scene needs of the answer clock, re-exported from the scene module so screens need not
 * reach into it. Type-only, so importing it here pulls none of the scene's code into the bundle.
 */
import type { SceneClock } from '../shot/scene';

export type { SceneClock };

export function ShotScene(props: {
  turn: number;
  shot: Shot | null;
  landed: boolean;
  onLand(turn: number): void;
  /** Read once a frame while he waits, so he can grow restless against it. */
  clock?: (() => SceneClock) | undefined;
}) {
  const { turn, shot, landed } = props;
  const theme = useTheme();
  const reduced = useReducedMotion();
  const narrow = useMedia('(max-width: 560px)');
  const svg = useRef<SVGSVGElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  /** The last turn whose shot was started or skipped. Drawing it again shows the result. */
  const played = useRef(0);
  const [mod, setMod] = useState<ShotModule | null>(() => shotIfReady(theme) ?? null);
  const [plain, setPlain] = useState(false);
  const [settledTurn, setSettledTurn] = useState(0);
  /** Scene width in stage units, measured from the stage; null until measured. */
  const [width, setWidth] = useState<number | null>(null);
  /** The last turn whose landing was heard, so a rebuilt scene or a second route to the result cannot repeat it. */
  const heard = useRef(0);
  const hear = (cue: ShotCue) => {
    if (!shot) return;
    if (cue === 'impact') {
      if (heard.current === turn) return;
      heard.current = turn;
    }
    playCue(cue, shot);
  };
  const onLand = useRef(props.onLand);
  onLand.current = props.onLand;
  // Through a ref: the clock changes every frame, and the scene is built once. Reading it this way
  // keeps the scene from being rebuilt sixty times a second for a number it only glances at.
  const clock = useRef(props.clock);
  clock.current = props.clock;

  const asking = shot === null;
  const settled = !asking && settledTurn === turn;

  // Fetch the art as soon as a question is up, and try again at each new question if that failed.
  useEffect(() => {
    if (mod || !asking) return;
    let open = true;
    loadShot(theme).then(
      (m) => open && setMod(m),
      () => open && setPlain(true),
    );
    return () => {
      open = false;
    };
  }, [mod, theme, asking]);

  // A shot waits only briefly for the art.
  useEffect(() => {
    if (asking || mod || plain) return;
    let open = true;
    const giveUp = () => open && setPlain(true);
    const timer = setTimeout(giveUp, PATIENCE_MS);
    loadShot(theme).then((m) => open && setMod(m), giveUp);
    return () => {
      open = false;
      clearTimeout(timer);
    };
  }, [asking, mod, plain, theme]);

  // Once a shot is on the plain target it stays there. Bully is back for the next question if his art is in by then.
  useEffect(() => {
    if (mod && asking) setPlain(false);
  }, [mod, asking]);
  useEffect(() => {
    if (!plain || asking) return;
    setSettledTurn(turn);
    hear('impact');
    onLand.current(turn);
  }, [plain, asking, turn]);

  // Measure the stage now, and again (after a pause) whenever it changes shape.
  useLayoutEffect(() => {
    const box = stage.current;
    if (!box) return;
    const measure = () => {
      const r = box.getBoundingClientRect();
      setWidth(sceneWidthFor(r.width, r.height));
    };
    measure();
    if (typeof ResizeObserver !== 'function') return;
    let timer = 0;
    const watch = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(measure, RESIZE_MS);
    });
    watch.observe(box);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
    };
  }, []);

  // Build the scene. Crossing the phone breakpoint, or a new width, rebuilds it; a shot in flight then shows its result.
  useLayoutEffect(() => {
    if (!mod || plain || !svg.current || width === null) return;
    const drawable = shotIfReady(theme) ? theme : theme === 'day' ? 'night' : 'day';
    const s = mod.createScene(svg.current, {
      theme: drawable,
      narrow,
      reduced,
      width,
      clock: mod.impatienceEnabled()
        ? () =>
            clock.current?.() ?? {
              elapsedMs: 0,
              totalMs: 0,
              running: false,
              sinceAimMs: Number.POSITIVE_INFINITY,
              swagger: 0,
            }
        : undefined,
    });
    scene.current = s;
    return () => {
      scene.current = null;
      s.destroy();
    };
  }, [mod, narrow, plain, width]);

  // Wait, or shoot. Runs after the build above, so a rebuilt scene picks up where the old one was.
  const latest = useRef<Scene | null>(null);
  useLayoutEffect(() => {
    const s = scene.current;
    if (!s) return;
    const fresh = latest.current !== s;
    latest.current = s;
    if (!shot) {
      if (!fresh) s.wait();
      return;
    }
    const still = reduced || played.current === turn;
    played.current = turn;
    s.shoot({
      shot,
      still,
      onImpact: () => onLand.current(turn),
      onSettled: () => setSettledTurn(turn),
      onCue: hear,
    });
    // Shown at once, with no flight to follow: the landing is the whole shot. Reduced motion is not reduced sound.
    if (still) hear('impact');
  }, [mod, narrow, plain, width, asking, turn]);

  // The next question, or leaving the round, cuts off whatever is still ringing.
  useEffect(() => {
    if (asking) stopSounds('shot');
  }, [asking]);
  useEffect(() => () => stopSounds('shot'), []);

  // After typing on a phone the page may be scrolled past the picture.
  useLayoutEffect(() => {
    stage.current?.scrollIntoView({ block: 'nearest' });
  }, [asking]);

  // Swap day and night once the other background is in. If it cannot load, the current one stays.
  useEffect(() => {
    if (!mod) return;
    let open = true;
    loadShot(theme).then(
      () => open && scene.current?.setTheme(theme),
      () => undefined,
    );
    return () => {
      open = false;
    };
  }, [mod, theme]);

  useEffect(() => scene.current?.setReduced(reduced), [reduced]);

  const skip = () => {
    if (asking || settled) return;
    if (scene.current) scene.current.skip();
    else {
      played.current = turn; // still loading: show the numbers now, and the picture already settled when it comes
      hear('impact');
      onLand.current(turn);
    }
  };

  const state = asking ? 'idle' : plain ? 'plain' : settled ? 'done' : mod ? 'playing' : 'waiting';
  const label = shot ? describeShot(shot) : WAITING;
  return (
    <figure
      class="shot"
      data-shot={state}
      data-art={plain ? 'plain' : mod ? 'ready' : 'loading'}
      data-ring={shot?.ring}
      data-reaction={shot?.reaction}
    >
      <div class="stage" ref={stage}>
        {plain ? (
          <PlainTarget shot={shot} label={label} />
        ) : (
          // biome-ignore lint/a11y/useKeyWithClickEvents: a shortcut for the Skip button beside it
          <svg
            ref={svg}
            class="scene"
            viewBox={`${layoutFor(width ?? MIN_WIDTH).x0.toFixed(2)} 4 ${width ?? MIN_WIDTH} 302`}
            preserveAspectRatio="xMidYMax slice"
            role="img"
            aria-label={label}
            onClick={skip}
          />
        )}
        {(state === 'playing' || state === 'waiting') && !landed && (
          <button type="button" class="skip" onClick={skip}>
            Skip
          </button>
        )}
      </div>
      {shot && (
        <p class={landed ? 'callout on' : 'callout'} aria-hidden="true">
          {shot.caption}
        </p>
      )}
    </figure>
  );
}
