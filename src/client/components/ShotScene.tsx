import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { describeShot, type Shot } from '../../domain/placement';
import { loadShot, type ShotModule, shotIfReady } from '../shot/loader';
import type { Scene } from '../shot/scene';
import { useMedia, useReducedMotion, useTheme } from '../state/useMedia';
import { PlainTarget } from './target';

/** How long the reveal waits for art that is still downloading before it shows the plain target instead. */
const PATIENCE_MS = 1200;

/**
 * Bully takes the shot. Calls `onLand` once, when the arrow arrives, or at once if there is nothing to wait for (reduced motion, or the
 * plain target). A tap or the Skip button jumps to the result. Leaving the screen stops everything.
 */
export function ShotScene(props: { shot: Shot; onLand(): void }) {
  const { shot } = props;
  const theme = useTheme();
  const reduced = useReducedMotion();
  const narrow = useMedia('(max-width: 560px)');
  const svg = useRef<SVGSVGElement>(null);
  const scene = useRef<Scene | null>(null);
  const played = useRef(false);
  const stage = useRef<HTMLDivElement>(null);
  const [mod, setMod] = useState<ShotModule | null>(() => shotIfReady(theme) ?? null);
  const [plain, setPlain] = useState(false);
  const [landed, setLanded] = useState(false);
  const [settled, setSettled] = useState(false);

  const live = useRef(props);
  live.current = props;
  const land = useRef(() => {
    setLanded(true);
    live.current.onLand();
  });

  // After typing on a phone the page may be scrolled past the picture.
  useLayoutEffect(() => {
    stage.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  // Wait briefly for the art. Once the plain target is up it stays, so nothing changes under the player.
  useEffect(() => {
    if (mod || plain) return;
    let open = true;
    const giveUp = () => {
      if (!open) return;
      open = false;
      setPlain(true);
      setSettled(true);
      land.current();
    };
    const timer = setTimeout(giveUp, PATIENCE_MS);
    loadShot(theme).then((m) => {
      if (open) setMod(m);
    }, giveUp);
    return () => {
      open = false;
      clearTimeout(timer);
    };
  }, [mod, plain, theme]);

  // Build the scene. Crossing the phone breakpoint rebuilds it, already settled. Theme and motion
  // changes are handled below, without a rebuild.
  useLayoutEffect(() => {
    if (!mod || !svg.current) return;
    const s = mod.playShot(svg.current, {
      shot,
      theme: shotIfReady(theme) ? theme : theme === 'day' ? 'night' : 'day',
      narrow,
      still: reduced || played.current,
      onImpact: () => land.current(),
      onSettled: () => {
        played.current = true;
        setSettled(true);
      },
    });
    scene.current = s;
    return () => {
      scene.current = null;
      played.current = true;
      s.destroy();
    };
  }, [mod, narrow]);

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

  useEffect(() => {
    if (reduced) scene.current?.skip();
  }, [reduced]);

  const skip = () => {
    if (scene.current) scene.current.skip();
    else if (!plain) {
      played.current = true; // still loading: show the numbers now, and the picture already settled when it comes
      land.current();
    }
  };

  const state = plain ? 'plain' : settled ? 'done' : mod ? 'playing' : 'waiting';
  return (
    <figure class="shot" data-shot={state} data-ring={shot.ring} data-reaction={shot.reaction}>
      <div class="stage" ref={stage}>
        {plain ? (
          <PlainTarget shot={shot} />
        ) : (
          // biome-ignore lint/a11y/useKeyWithClickEvents: a shortcut for the Skip button beside it
          <svg
            ref={svg}
            class="scene"
            viewBox="0 0 400 330"
            role="img"
            aria-label={describeShot(shot)}
            onClick={skip}
          />
        )}
        {(state === 'playing' || state === 'waiting') && !landed && (
          <button type="button" class="skip" onClick={skip}>
            Skip
          </button>
        )}
      </div>
      <p class={landed ? 'callout on' : 'callout'} aria-hidden="true">
        {shot.caption}
      </p>
    </figure>
  );
}
