import type { ComponentChildren } from 'preact';
import type { UnitSystem } from '../../contracts/banks';

/** Decorative log-paper background. Pure SVG, no interaction. */
export function PaperGrid() {
  const lines = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => {
    const x = 320 * Math.log10(k) + 0.5;
    return <line key={k} x1={x} x2={x} y1={0} y2={8} style={`stroke:var(--rule);stroke-width:${k === 1 ? 2 : 1}`} />;
  });
  return (
    <svg class="paper" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="logp" width="320" height="8" patternUnits="userSpaceOnUse">
          {lines}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#logp)" />
    </svg>
  );
}

export function Logo() {
  return (
    <h1 class="mark">
      <svg class="logo" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-width="3" />
        <circle cx="20" cy="20" r="10" fill="none" stroke="currentColor" stroke-width="3" />
        <circle cx="20" cy="20" r="4.5" fill="var(--you)" />
      </svg>
      <span>
        <b class="bz">Bullz</b>Eye
      </span>
    </h1>
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
}

/** A row of mutually exclusive buttons. Each button reports its state with aria-pressed. */
export function Segmented<T extends string>(props: {
  label: string;
  options: Option<T>[];
  value: T;
  onChange(value: T): void;
}) {
  return (
    <nav class="modes" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === props.value}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </nav>
  );
}

export const SYSTEM_OPTIONS: Option<UnitSystem>[] = [
  { value: 'us', label: 'US' },
  { value: 'metric', label: 'Metric' },
];

export function Button(props: {
  children: ComponentChildren;
  onClick?(): void;
  variant?: 'primary' | 'ghost';
  disabled?: boolean;
  id?: string;
}) {
  const cls = props.variant === 'ghost' ? 'btn ghost' : 'btn';
  return (
    <button id={props.id} class={cls} type="button" disabled={props.disabled} onClick={props.onClick}>
      {props.children}
    </button>
  );
}

export function Card(props: { labelledBy: string; children: ComponentChildren }) {
  return (
    <section class="card" aria-labelledby={props.labelledBy}>
      {props.children}
    </section>
  );
}

/** Score strip under the header: one square per question, and the running total. */
export function StatusBar(props: { answered: number; total: number; current: boolean; score: number }) {
  const segs = Array.from({ length: props.total }, (_, i) => {
    const cls = i < props.answered ? 'seg done' : i === props.answered && props.current ? 'seg cur' : 'seg';
    return <i key={i} class={cls} />;
  });
  return (
    <div class="status">
      <div class="segs" aria-hidden="true">
        {segs}
      </div>
      <span class="tot">Score {props.score}</span>
    </div>
  );
}
