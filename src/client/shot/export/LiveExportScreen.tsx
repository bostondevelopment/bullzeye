import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { D2R, el } from '../math';
import { createPoser } from '../poses';
import { buildRig, type Pose } from '../rig';
import { RIG, type Theme } from '../rigData';

/**
 * Renders the live rig on its own, as reference art for an artist.
 *
 * Nothing here is a redrawing: every composite is the production `buildRig` posed by the production
 * `createPoser(...).idle()`, with whole layers hidden so one part of him can be photographed alone.
 * `scripts/art/export-live-rig.ts` photographs each panel and packs the ZIP.
 *
 * Density is 5 physical pixels per stage unit, which is exactly native for every part drawn at the
 * rig's 0.35 scale -- head, hat, horns, feather, legs and tail, the pieces an artist has to match.
 * The torso (0.3081) and hem (0.3376) are denser masters and so come out slightly downsampled.
 * Nothing is upsampled.
 */
export const PX_PER_UNIT = 5;
/** Blank margin kept round each composite, in stage units. */
const PAD = 3;

/** Every layer `buildRig` makes, and whether each composite shows it. */
const CHARACTER = ['armFar', 'bowBack', 'body', 'armNear', 'head', 'armNearFront', 'bowFront', 'arrow', 'handNear'];
const HEAD_ONLY = ['head'];
const LOWER_ONLY = ['body'];

export interface Panel {
  name: string;
  layers: string[];
  /** Changes made to the plain idle pose before it is applied. */
  pose?: (p: Pose) => Pose;
  /** Panels sharing a key are drawn on one canvas, so their registration matches exactly. */
  canvas: string;
  note: string;
}

export const PANELS: Panel[] = [
  {
    name: 'idle_full_character',
    layers: CHARACTER,
    canvas: 'character',
    note: 'Whole character in the production idle at t=0: bow, arrow on the string, contact shadow.',
  },
  {
    name: 'idle_head_open',
    layers: HEAD_ONLY,
    canvas: 'head',
    note: 'Assembled head alone: head, hat, feather, both horns, ear, eye and mouth overlays.',
  },
  {
    name: 'idle_head_blink',
    layers: HEAD_ONLY,
    canvas: 'head',
    pose: (p) => ({ ...p, face: { ...p.face, eye: 'blink' } }),
    note: 'Same canvas and anchors, the live blink eye swapped in.',
  },
  {
    name: 'idle_head_look_toward_viewer',
    layers: HEAD_ONLY,
    canvas: 'head',
    pose: (p) => ({ ...p, face: { ...p.face, look: { x: -1.6, y: 0 } } }),
    note: 'Same canvas, the live pupil offset pulled back toward the viewer. The head itself does not turn.',
  },
  {
    name: 'idle_lower_body',
    layers: LOWER_ONLY,
    canvas: 'lower',
    note: 'Tail, both legs, hem, torso, quiver and contact shadow, in the calibrated idle.',
  },
];

/** Where a composite sits in the stage, and where the rig's markers land inside its picture. */
export interface PanelBox {
  name: string;
  canvas: string;
  viewBox: [number, number, number, number];
  pixels: [number, number];
  /** Rig marker positions in the panel's own pixels, so a replacement can be registered. */
  markers: Record<string, [number, number]>;
  note: string;
}

const poser = createPoser(RIG, 1);
const [OX, OY] = RIG.origin;

/** The resting arrow, placed the way `scene.ts` places it while he waits. */
function placeArrow(rig: ReturnType<typeof buildRig>, p: Pose) {
  const tipX = RIG.bow.nockRest + RIG.bow.arrowLen;
  const a = p.bow.rot * D2R;
  rig.arrow.setAttribute(
    'transform',
    `translate(${(p.bow.x + tipX * Math.cos(a)).toFixed(2)},${(p.bow.y + tipX * Math.sin(a)).toFixed(2)}) rotate(${p.bow.rot.toFixed(2)})`,
  );
  rig.arrow.setAttribute('opacity', '1');
}

function drawInto(svg: SVGSVGElement, panel: Panel, theme: Theme): SVGGElement {
  const root = el('g', {}, svg) as SVGGElement;
  const rig = buildRig(root, RIG, theme);
  const pose = poser.idle(0, true);
  rig.apply(panel.pose ? panel.pose(pose) : pose);
  placeArrow(rig, pose);
  rig.setBird(1, 0);
  for (const g of Array.from(root.querySelectorAll('[data-layer]'))) {
    const name = g.getAttribute('data-layer') ?? '';
    if (!panel.layers.includes(name)) g.setAttribute('display', 'none');
  }
  return root;
}

/**
 * One panel per composite, each an <svg> sized so a screenshot of it is the picture itself.
 * `window.__panelBoxes` carries the geometry out to the export script.
 */
export function LiveExportScreen(props: { theme?: Theme }) {
  const theme = props.theme ?? 'day';
  const host = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<PanelBox[]>([]);

  useLayoutEffect(() => {
    const box = host.current;
    if (!box) return;
    box.replaceChildren();

    // First pass: measure every panel, then give the panels that share a canvas one common box.
    const measured = new Map<string, DOMRect>();
    for (const panel of PANELS) {
      const probe = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      probe.setAttribute('width', '1200');
      probe.setAttribute('height', '1200');
      probe.style.position = 'absolute';
      probe.style.opacity = '0';
      probe.style.pointerEvents = 'none';
      document.body.append(probe);
      const g = drawInto(probe, panel, theme);
      const b = g.getBBox();
      const had = measured.get(panel.canvas);
      measured.set(
        panel.canvas,
        had
          ? new DOMRect(
              Math.min(had.x, b.x),
              Math.min(had.y, b.y),
              Math.max(had.right, b.x + b.width) - Math.min(had.x, b.x),
              Math.max(had.bottom, b.y + b.height) - Math.min(had.y, b.y),
            )
          : new DOMRect(b.x, b.y, b.width, b.height),
      );
      probe.remove();
    }

    const out: PanelBox[] = [];
    for (const panel of PANELS) {
      const b = measured.get(panel.canvas) as DOMRect;
      const vb: [number, number, number, number] = [b.x - PAD, b.y - PAD, b.width + PAD * 2, b.height + PAD * 2];
      const w = Math.round(vb[2] * PX_PER_UNIT);
      const h = Math.round(vb[3] * PX_PER_UNIT);
      const wrap = document.createElement('div');
      wrap.dataset.export = panel.name;
      wrap.style.cssText = `width:${w}px;height:${h}px;background:transparent;line-height:0`;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', vb.map((n) => n.toFixed(3)).join(' '));
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));
      wrap.append(svg);
      box.append(wrap);
      drawInto(svg, panel, theme);
      const markers: Record<string, [number, number]> = {};
      for (const [name, [mx, my]] of Object.entries(RIG.markers)) {
        markers[name] = [
          Math.round((mx + OX - vb[0]) * PX_PER_UNIT * 100) / 100,
          Math.round((my + OY - vb[1]) * PX_PER_UNIT * 100) / 100,
        ];
      }
      out.push({ name: panel.name, canvas: panel.canvas, viewBox: vb, pixels: [w, h], markers, note: panel.note });
    }
    setBoxes(out);
    (window as unknown as { __panelBoxes?: PanelBox[] }).__panelBoxes = out;
    (window as unknown as { __exportReady?: boolean }).__exportReady = true;
  }, [theme]);

  return (
    <div style="background:transparent">
      <div ref={host} />
      <pre id="panel-boxes" style="display:none">
        {JSON.stringify(boxes)}
      </pre>
    </div>
  );
}
