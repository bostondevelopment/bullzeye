import { useState } from 'preact/hooks';
import { BANDS, OFF_FAR, RIM, type Shot } from '../../domain/placement';
import boardFace from '../shot/art/board_face.webp';

// Target geometry in a 200x200 viewBox. Ring edges are the painted ones, so a landing point means the same thing on every target.
const C = 100;
const R = 78;
/** Half the painted image, which has a thin clear margin outside the rim. */
const PAINTED = (R * 100) / 84;

const at = (s: Shot) => ({ x: Number((C + s.x * R).toFixed(1)), y: Number((C + s.y * R).toFixed(1)) });

/** Drawn in code, so it is there at once and still there if the painted face cannot load. */
function VectorFace() {
  return (
    <>
      <circle cx={C} cy={C} r={R * RIM} fill="var(--ring-rim)" stroke="var(--ring-line)" stroke-width={1.5} />
      {[...BANDS].reverse().map((b) => (
        <circle
          key={b.ring}
          cx={C}
          cy={C}
          r={R * b.outer}
          fill={`var(--ring-${b.ring})`}
          stroke="var(--ring-line)"
          stroke-width={1.2}
        />
      ))}
      <path d={`M${C - 5},${C} h10 M${C},${C - 5} v10`} stroke="var(--ring-line)" stroke-width={1.5} />
    </>
  );
}

/** The target, with room above or below only when an arrow missed on that side. Misses never drift past the sides. */
const viewBox = (shots: Shot[]) => {
  const near = R * RIM + 4;
  const far = R * OFF_FAR + 10;
  const missed = (high: boolean) => shots.some((s) => s.ring === 'off' && s.high === high);
  const up = missed(true) ? far : near;
  const down = missed(false) ? far : near;
  return `${C - near} ${C - up} ${near * 2} ${up + down}`;
};

/** An arrow stuck in the board, angled back toward the centre. */
function Arrow(props: { x: number; y: number }) {
  const { x, y } = props;
  let dx = C - x;
  let dy = C - y;
  const len = Math.hypot(dx, dy);
  if (len < 4) {
    dx = -1;
    dy = -0.7;
  } else {
    dx /= len;
    dy /= len;
  }
  const a = 0.55;
  const ux = dx * Math.cos(a) - dy * Math.sin(a);
  const uy = dx * Math.sin(a) + dy * Math.cos(a);
  const L = 34;
  const vane = (t: number) => {
    const [bx, by] = [ux * L * t, uy * L * t];
    return `M${bx},${by} l${ux * 7 - uy * 5},${uy * 7 + ux * 5} M${bx},${by} l${ux * 7 + uy * 5},${uy * 7 - ux * 5}`;
  };
  return (
    <g transform={`translate(${x},${y})`}>
      <g class="stuck">
        <path d={`M0,0 L${(ux * L).toFixed(1)},${(uy * L).toFixed(1)}`} class="shaft halo" />
        <path d={`M0,0 L${(ux * L).toFixed(1)},${(uy * L).toFixed(1)}`} class="shaft" />
        <path d={`${vane(0.88)} ${vane(0.7)}`} class="shaft vanes" />
        <circle r={4} fill="var(--you)" stroke="var(--surface)" stroke-width={1.5} />
      </g>
    </g>
  );
}

/** The crowd median as a dashed teal ring. An arrow inside it beat the crowd. */
function CrowdRing(props: { radius: number }) {
  const ring = { cx: C, cy: C, r: Math.max(4, props.radius * R), fill: 'none' };
  return (
    <g class="cring">
      <circle {...ring} stroke="var(--ring-white)" stroke-width={4} opacity={0.55} />
      <circle {...ring} stroke="var(--crowd)" stroke-width={2.5} stroke-dasharray="5 4" />
    </g>
  );
}

/** The picture without Bully: used when the artwork cannot load in time. Same rings, same landing point. */
export function PlainTarget(props: { shot: Shot | null; label: string }) {
  const { shot } = props;
  return (
    <svg class="plain" viewBox={viewBox(shot ? [shot] : [])} focusable="false" role="img" aria-label={props.label}>
      <VectorFace />
      {shot && shot.crowdRadius !== null && <CrowdRing radius={shot.crowdRadius} />}
      {shot && <Arrow {...at(shot)} />}
    </svg>
  );
}

/** Done: all five arrows on one target, numbered in question order. */
export function DoneTarget(props: { shots: { key: string; shot: Shot }[]; label: string }) {
  const [painted, setPainted] = useState(true);
  return (
    <figure class="range done">
      <svg
        class="board"
        viewBox={viewBox(props.shots.map((s) => s.shot))}
        focusable="false"
        role="img"
        aria-label={props.label}
      >
        <VectorFace />
        {painted && (
          <image
            href={boardFace}
            x={C - PAINTED}
            y={C - PAINTED}
            width={PAINTED * 2}
            height={PAINTED * 2}
            onError={() => setPainted(false)}
          />
        )}
        {props.shots.map(({ key, shot }, i) => {
          const p = at(shot);
          return (
            <g key={key} data-ring={shot.ring}>
              <circle cx={p.x} cy={p.y} r={8} fill="var(--you)" stroke="var(--surface)" stroke-width={1.5} />
              <text x={p.x} y={p.y + 3.6} class="num">
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption class="legend">
        <span class="lg you">Arrows 1 to 5, in the order you shot them</span>
      </figcaption>
    </figure>
  );
}
