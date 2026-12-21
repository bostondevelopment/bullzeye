import { rngFor } from '../../domain/rng';

// Target geometry in a 200x200 viewBox. An error of RANGE decades hits the outer ring; farther misses stick in the bale.
const C = 100;
const R = 80;
const RANGE = 0.8;
const MAX = 1.17;
const RINGS: [number, string][] = [
  [1, 'var(--surface)'],
  [0.75, 'var(--rule)'],
  [0.5, 'var(--surface)'],
  [0.3, 'var(--rule)'],
  [0.14, 'var(--ink)'],
];

const radiusFor = (errorDecades: number) => R * Math.min(MAX, errorDecades / RANGE);

export interface Hit {
  x: number;
  y: number;
}

/** Where a guess lands. Too high lands above the bullseye, too low below. The sideways drift is seeded, so it is stable. */
export function hitFor(p: { key: string; guess: number; truth: number; errorDecades: number }): Hit {
  const rad = radiusFor(p.errorDecades);
  const jitter = (rngFor(`aim|${p.key}|${p.guess}`)() - 0.5) * 1.8;
  const up = p.guess >= p.truth ? 1 : -1;
  return { x: C + rad * Math.sin(jitter), y: C - up * rad * Math.cos(jitter) };
}

function Board() {
  return (
    <>
      <circle cx={C} cy={C} r={94} fill="color-mix(in srgb, var(--rule) 55%, var(--surface))" stroke="var(--rule)" />
      {RINGS.map(([f, fill]) => (
        <circle key={f} cx={C} cy={C} r={R * f} fill={fill} stroke="var(--ink)" stroke-width={1.5} />
      ))}
      <path d={`M${C - 5},${C} h10 M${C},${C - 5} v10`} stroke="var(--paper)" stroke-width={1.5} />
    </>
  );
}

/** An arrow stuck in the board, angled back toward the centre. */
function Arrow(props: { at: Hit }) {
  const { x, y } = props.at;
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
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ux = dx * ca - dy * sa;
  const uy = dx * sa + dy * ca;
  const L = 34;
  const tx = ux * L;
  const ty = uy * L;
  const px = -uy;
  const py = ux;
  const vane = (t: number) => {
    const bx = ux * L * t;
    const by = uy * L * t;
    return `M${bx},${by} l${ux * 7 + px * 5},${uy * 7 + py * 5} M${bx},${by} l${ux * 7 - px * 5},${uy * 7 - py * 5}`;
  };
  return (
    <g transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`}>
      <g class="stuck">
        <line
          x1={0}
          y1={0}
          x2={tx.toFixed(1)}
          y2={ty.toFixed(1)}
          stroke="var(--you)"
          stroke-width={2.6}
          stroke-linecap="round"
        />
        <path
          d={`${vane(0.88)} ${vane(0.7)}`}
          stroke="var(--you)"
          stroke-width={2}
          stroke-linecap="round"
          fill="none"
        />
        <circle r={4} fill="var(--you)" stroke="var(--surface)" stroke-width={1.5} />
      </g>
    </g>
  );
}

/** The crowd median as a dashed teal ring. An arrow inside it beat the crowd. */
function CrowdRing(props: { errorDecades: number }) {
  const cr = radiusFor(props.errorDecades);
  if (cr < 2) {
    return <circle cx={C} cy={C} r={4} fill="none" stroke="var(--crowd)" stroke-width={2.5} class="cring" />;
  }
  return (
    <circle
      cx={C}
      cy={C}
      r={Number(cr.toFixed(1))}
      fill="none"
      stroke="var(--crowd)"
      stroke-width={2.5}
      stroke-dasharray="5 4"
      class="cring"
    />
  );
}

/** Bow drawn back, released, and the arrow flies to the target. With reduced motion the bow stays at rest. */
function BowScene(props: { animate: boolean }) {
  const rest = 'M46,8 L46,55 L46,102';
  const drawn = 'M46,8 L22,55 L46,102';
  return (
    <svg class="bowscene" viewBox="0 0 360 110" aria-hidden="true" focusable="false">
      <path d="M46,8 Q86,55 46,102" fill="none" stroke="var(--ink)" stroke-width={5} stroke-linecap="round" />
      {props.animate ? (
        <path class="bstring" fill="none" stroke="var(--ink)" stroke-width={1.6} d={rest}>
          <animate
            attributeName="d"
            dur="2.1s"
            fill="freeze"
            keyTimes="0;0.45;0.46;0.52;1"
            values={`${rest};${drawn};${drawn};${rest};${rest}`}
          />
        </path>
      ) : (
        <path fill="none" stroke="var(--ink)" stroke-width={1.6} d={rest} />
      )}
      {props.animate && (
        <g class="flyer">
          <line x1={22} y1={55} x2={112} y2={55} stroke="var(--you)" stroke-width={3} stroke-linecap="round" />
          <path d="M104,55 l8,0 l-8,-5 M104,55 l8,0 l-8,5" fill="var(--you)" stroke="var(--you)" stroke-width={1.5} />
          <path
            d="M22,55 l-8,-5 M22,55 l-8,5 M30,55 l-8,-5 M30,55 l-8,5"
            stroke="var(--you)"
            stroke-width={2}
            stroke-linecap="round"
          />
        </g>
      )}
      <rect x={52} y={48} width={9} height={14} rx={2} fill="var(--ink)" />
      <ellipse cx={338} cy={55} rx={6} ry={46} fill="var(--ink)" />
      <ellipse cx={338} cy={55} rx={2} ry={15} fill="var(--you)" />
    </svg>
  );
}

export interface RevealTargetProps {
  aimKey: string;
  guess: number;
  truth: number;
  errorDecades: number;
  crowdErrorDecades: number;
  accuracy: number;
  beatCrowd: boolean;
  animate: boolean;
}

/** Reveal: the shot, then the landing. */
export function RevealTarget(p: RevealTargetProps) {
  const near =
    p.accuracy >= 80
      ? 'Close to the bullseye.'
      : p.accuracy >= 50
        ? 'On the board, off the centre.'
        : p.accuracy >= 20
          ? 'Outer rings.'
          : 'Missed the board.';
  return (
    <figure class="range" aria-label={`Archery view of your guess. The bullseye is the true answer. ${near}`}>
      <BowScene animate={p.animate} />
      <svg class="board" viewBox="0 0 200 200" focusable="false" role="img" aria-label={near}>
        <Board />
        <CrowdRing errorDecades={p.crowdErrorDecades} />
        <Arrow at={hitFor({ key: p.aimKey, guess: p.guess, truth: p.truth, errorDecades: p.errorDecades })} />
      </svg>
      <figcaption class="legend">
        <span class="lg you">Your arrow</span>
        <span class="lg crowd">Crowd median{p.beatCrowd ? ': you landed inside it' : ''}</span>
      </figcaption>
    </figure>
  );
}

export interface DoneShot {
  key: string;
  guess: number;
  truth: number;
  errorDecades: number;
}

/** Done: all five arrows on one board, numbered in question order. */
export function DoneTarget(props: { shots: DoneShot[] }) {
  return (
    <figure class="range done">
      <svg class="board" viewBox="0 0 200 200" focusable="false" role="img" aria-label="All five arrows on the target">
        <Board />
        {props.shots.map((s, i) => {
          const p = hitFor(s);
          return (
            <g key={s.key}>
              <circle
                cx={Number(p.x.toFixed(1))}
                cy={Number(p.y.toFixed(1))}
                r={8}
                fill="var(--you)"
                stroke="var(--surface)"
                stroke-width={1.5}
              />
              <text
                x={Number(p.x.toFixed(1))}
                y={Number((p.y + 3.6).toFixed(1))}
                text-anchor="middle"
                font-family="var(--font-mono)"
                font-size={10}
                font-weight={700}
                fill="var(--on-you)"
              >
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
