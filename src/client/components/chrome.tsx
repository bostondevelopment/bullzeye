import type { ComponentChildren } from 'preact';
import type { UnitSystem } from '../../contracts/banks';

/** The painted BullzEye sign. The name stays as text for screen readers and search. */
export function Logo() {
  return (
    <h1 class="brand">
      <span class="vh">BullzEye</span>
    </h1>
  );
}

/**
 * The wooden Score and Streak signs, with the countdown emblem standing between them. Values are live
 * text over painted, stretchable frames. The score sign keeps the `status` / `tot` names the rest of
 * the app and its tests know it by.
 *
 * On phones the two signs share a column so the emblem can stand beside them and the header stays one
 * row; `.sign-stack` is `display: contents` everywhere else, so the wider layouts are unchanged.
 */
export function Signs(props: { score: number; streak: number; timer?: ComponentChildren }) {
  const days = props.streak === 1 ? 'day' : 'days';
  return (
    <div class="status signs">
      <div class="sign-stack">
        <p class="sign score tot">
          <span class="k">Score</span> <b>{props.score}</b>
        </p>
        <p class="sign streak">
          <span class="k">Streak</span> <b>{props.streak}</b> <span class="u">{days}</span>
        </p>
      </div>
      {props.timer}
    </div>
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
  /** A small picture before the label. Decoration: the label says it all. */
  icon?: ComponentChildren;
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
          {o.icon}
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

export function Card(props: { labelledBy: string; children: ComponentChildren; class?: string }) {
  return (
    <section class={props.class ? `card ${props.class}` : 'card'} aria-labelledby={props.labelledBy}>
      {props.children}
    </section>
  );
}

/** One pip per question: done, current, or still to come. */
export function Progress(props: { answered: number; total: number; current: boolean }) {
  const segs = Array.from({ length: props.total }, (_, i) => {
    const cls = i < props.answered ? 'seg done' : i === props.answered && props.current ? 'seg cur' : 'seg';
    return <i key={i} class={cls} />;
  });
  return (
    <div class="progress segs" aria-hidden="true">
      {segs}
    </div>
  );
}
