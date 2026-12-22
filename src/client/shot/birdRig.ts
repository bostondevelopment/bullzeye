import { BIRD_REST, type BirdPose } from './bird';
import { v7Requested } from './bird9/flag';
import { clamp, el } from './math';

/*
 * The bird, drawn from its five-picture strip (each 70 px square, shown 40 units wide). The wingbeat pictures are shown
 * whole. The resting picture has its wing cut out, so the wing can rock about its shoulder, and an eyelid to blink.
 * Coordinates below are pixels of the resting picture.
 */

/**
 * The wing, traced round its own outline: there is clear space between it and the head, and its lower edge is the dark
 * line at rows 52 to 53, above the tail. It meets the body only along a short seam by the shoulder.
 */
const WING = 'M0,14 L16,14 L30,22 L33,30 L33.5,37 L38,43 L38.5,50 L34,54 L28,54 L20,54 L16,51 L0,42 Z';
/** The body keeps a little more than the wing gives up at the seam and the lower edge, so the wing always overlaps it. */
const WING_INSET = 'M0,14 L16,14 L30,22 L33,30 L33,37 L36.5,43 L37,50 L33,52.5 L20,52.5 L16,50 L0,42 Z';
const SHOULDER = [36, 47] as const;
/** The eye. */
const EYE = { cx: 47.5, top: 30.8, r: 3.7 };

let birds = 0;

export function buildBird(parent: Element, defs: Element, href: string, [x0, y0]: readonly [number, number]) {
  /*
   * The bird. Painted sequences, one PNG per pose, with its own state machine.
   *
   * It is built here rather than in the rig so that the bird owns its own files: nothing outside
   * this folder knows which bird is drawn. The five-picture strip further down is the bird the
   * game shipped before; it stays in the file so the two can be compared in the same scene with
   * `?bird=v7`, and so there is something to fall back to if the new art has to be pulled.
   */
  if (!v7Requested()) {
    /*
     * Fetched a tick after the scene, not with it. The bird carries a calibration table and a
     * state machine that the first painted frame of the game does not need, so keeping it out of
     * the entry chunk means the target and Bully are on screen sooner. The bird then appears as
     * soon as its first sprite decodes -- which is what the scene already does for any part whose
     * art has not arrived yet.
     */
    let live: { set(t: number): void } | null = null;
    let last = 0;
    void import('./bird9/live').then((m) => {
      live = m.buildLiveBird(parent, m.perchPoint(x0));
      live.set(last);
    });
    return {
      set(t: number, _frame: number, _perch: BirdPose = BIRD_REST) {
        last = t;
        live?.set(t);
      },
    };
  }

  const id = `shotBird${++birds}`;
  const clip = (name: string, d: string, evenodd = false) => {
    const c = el('clipPath', { id: `${id}${name}` }, defs);
    el('path', { d, ...(evenodd ? { 'clip-rule': 'evenodd' } : {}) }, c);
    return `url(#${id}${name})`;
  };
  const sheet = (into: Element, clipPath?: string) =>
    el(
      'image',
      { href, width: 350, height: 70, preserveAspectRatio: 'none', ...(clipPath ? { 'clip-path': clipPath } : {}) },
      into,
    );

  const bird = el('g', {}, parent);

  // the wingbeat: the whole picture, one of five
  const flap = el('svg', { x: -20, y: -28, width: 40, height: 40, viewBox: '0 0 70 70', overflow: 'hidden' }, bird);
  sheet(flap);

  // at rest: in parts, in the picture's pixels
  const rest = el('g', { transform: 'translate(-20 -28) scale(0.571429)' }, bird);
  sheet(rest, clip('Body', `M0,0 H70 V70 H0 Z ${WING_INSET}`, true));
  const wing = el('g', {}, rest);
  sheet(wing, clip('Wing', WING));
  const lid = el('ellipse', { cx: EYE.cx, cy: EYE.top, rx: EYE.r + 0.5, ry: 0, fill: '#5a8acb' }, rest);
  const lidLine = el(
    'path',
    { d: '', stroke: '#264b8c', 'stroke-width': 0.8, fill: 'none', 'stroke-linecap': 'round' },
    rest,
  );

  let mode = -1;
  return {
    /** `t`: 0 perched, 1 gone. While perched, `perch` says what it is up to; in flight, `frame` is the wingbeat. */
    set(t: number, frame: number, perch: BirdPose = BIRD_REST) {
      const p = t > 0 ? BIRD_REST : perch;
      bird.setAttribute(
        'transform',
        t > 0
          ? `translate(${(x0 + 140 * t).toFixed(2)} ${(y0 - 40 * t - 22 * Math.sin(t * Math.PI)).toFixed(2)}) rotate(${(-14 * t).toFixed(2)})`
          : // about its feet, 10 units below the middle of the picture
            `translate(${(x0 + p.x).toFixed(2)} ${(y0 + p.y + 10).toFixed(2)}) rotate(${p.rot.toFixed(2)}) scale(${p.sx.toFixed(3)} ${p.sy.toFixed(3)}) translate(0 -10)`,
      );
      bird.setAttribute('opacity', t >= 1 ? '0' : '1');
      const f = clamp(Math.round(t > 0 ? frame : p.frame), 0, 4);
      const m = f === 0 ? 0 : 1;
      if (m !== mode) {
        flap.setAttribute('display', m ? '' : 'none');
        rest.setAttribute('display', m ? 'none' : '');
        mode = m;
      }
      if (m) {
        flap.setAttribute('viewBox', `${f * 70} 0 70 70`);
        return;
      }
      wing.setAttribute('transform', `rotate(${p.wing.toFixed(2)} ${SHOULDER[0]} ${SHOULDER[1]})`);
      const shut = clamp(p.blink);
      lid.setAttribute('ry', (EYE.r * shut).toFixed(2));
      lid.setAttribute('cy', (EYE.top + EYE.r * shut).toFixed(2));
      lidLine.setAttribute(
        'd',
        shut > 0.05 ? `M${EYE.cx - 3.8},${(EYE.top + 2 * EYE.r * shut).toFixed(2)} q3.8,1.8 7.6,0` : '',
      );
    },
  };
}
