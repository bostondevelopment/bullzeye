/**
 * Draws a sampled placement into the scene's SVG.
 *
 * One `<image>` is reused for every frame rather than one element per sprite: swapping `href` is
 * what the browser is good at, and it keeps the bird a single node in the layer whatever it is
 * doing. The anchor overlay is built only when the lab asks for it, so the game never carries it.
 */

import { el } from '../math';
import type { BirdPlacement } from './motion';
import { ready, urlOf } from './sprites';

export interface BirdViewOptions {
  /** Draws the toe and chest anchors, the perch point and the grip. The lab turns this on. */
  anchors?: boolean;
}

export interface BirdView {
  /** Shows `at`, or hides the bird if its sprite has not arrived. Returns whether it drew. */
  set(at: BirdPlacement | null): boolean;
  /** Where the toes should land. Only used by the anchor overlay. */
  setPerch(x: number, y: number): void;
  destroy(): void;
}

export function buildBirdView(parent: Element, opts: BirdViewOptions = {}): BirdView {
  const g = el('g', { 'data-bird': 'v9' }, parent);
  const img = el('image', { preserveAspectRatio: 'none' }, g) as SVGImageElement;
  let href = '';
  let shown = true;

  const marks = opts.anchors
    ? {
        box: el('rect', { fill: 'none', stroke: '#1f6feb', 'stroke-width': 0.4, opacity: 0.55 }, g),
        perch: el('path', { stroke: '#e5484d', 'stroke-width': 0.6, fill: 'none' }, g),
        foot: el('circle', { r: 1.1, fill: '#e5484d' }, g),
        torso: el('circle', { r: 1.1, fill: '#1f6feb' }, g),
        link: el('line', { stroke: '#8b8b8b', 'stroke-width': 0.3, 'stroke-dasharray': '1 1' }, g),
      }
    : null;
  let perchAt = { x: 0, y: 0 };

  const show = (on: boolean) => {
    if (on === shown) return;
    g.setAttribute('display', on ? '' : 'none');
    shown = on;
  };

  return {
    set(at) {
      if (!at) {
        show(false);
        return false;
      }
      const sprite = ready(at.frame.key);
      if (!sprite) {
        // not here yet: show nothing rather than a stretched stand-in
        show(false);
        return false;
      }
      show(true);
      const url = urlOf(at.frame);
      if (url !== href) {
        img.setAttribute('href', url);
        href = url;
      }
      img.setAttribute('x', at.x.toFixed(2));
      img.setAttribute('y', at.y.toFixed(2));
      img.setAttribute('width', at.w.toFixed(2));
      img.setAttribute('height', at.h.toFixed(2));
      g.setAttribute('opacity', at.opacity >= 1 ? '1' : at.opacity.toFixed(3));

      if (marks) {
        marks.box.setAttribute('x', at.x.toFixed(2));
        marks.box.setAttribute('y', at.y.toFixed(2));
        marks.box.setAttribute('width', at.w.toFixed(2));
        marks.box.setAttribute('height', at.h.toFixed(2));
        const r = 3;
        marks.perch.setAttribute(
          'd',
          `M${perchAt.x - r},${perchAt.y} H${perchAt.x + r} M${perchAt.x},${perchAt.y - r} V${perchAt.y + r}`,
        );
        const dot = (c: Element, p: { x: number; y: number } | null) => {
          c.setAttribute('opacity', p ? '1' : '0');
          if (p) {
            c.setAttribute('cx', p.x.toFixed(2));
            c.setAttribute('cy', p.y.toFixed(2));
          }
        };
        dot(marks.foot, at.foot);
        dot(marks.torso, at.torso);
        if (at.foot && at.torso) {
          marks.link.setAttribute('x1', at.foot.x.toFixed(2));
          marks.link.setAttribute('y1', at.foot.y.toFixed(2));
          marks.link.setAttribute('x2', at.torso.x.toFixed(2));
          marks.link.setAttribute('y2', at.torso.y.toFixed(2));
          marks.link.setAttribute('opacity', '1');
        } else {
          marks.link.setAttribute('opacity', '0');
        }
      }
      return true;
    },
    setPerch(x, y) {
      perchAt = { x, y };
    },
    destroy() {
      g.remove();
    },
  };
}
