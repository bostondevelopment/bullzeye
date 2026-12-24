import { useRef, useState } from 'preact/hooks';
import type { RulerDTO } from '../../contracts/api';
import { edge, fmt, sig3, tickLabel } from '../../domain/format';
import { fromPosition, toPosition } from '../../domain/scale';

/**
 * Major ticks, labelled.
 * Log: one at each whole decade (the ruler's ends can fall between decades, so only ticks inside it are drawn),
 * with minor ticks at 2 to 9 inside each, like log paper. Linear: exactly six, at the five equal sections.
 */
export function Axis(props: { ruler: RulerDTO }) {
  const { ruler } = props;
  const parts: preact.JSX.Element[] = [];
  if (ruler.scale === 'log') {
    const minExp = Math.log10(ruler.min);
    const maxExp = Math.log10(ruler.max);
    const at = (e: number) => (e - minExp) / (maxExp - minExp);
    for (let d = Math.floor(minExp); d < maxExp; d++) {
      for (let k = 2; k <= 9; k++) {
        const e = d + Math.log10(k);
        if (e > minExp && e < maxExp) parts.push(<i key={`m${d}-${k}`} class="tk" style={`--p:${at(e)}`} />);
      }
    }
    for (let e = Math.ceil(minExp); e <= maxExp; e++) {
      const p = at(e);
      parts.push(<i key={`M${e}`} class="tk major" style={`--p:${p}`} />);
      parts.push(
        <b key={`L${e}`} class="tl" style={`--p:${p}`}>
          {tickLabel(e)}
        </b>,
      );
    }
  } else {
    for (let i = 0; i <= 5; i++) {
      const p = i / 5;
      parts.push(<i key={`M${i}`} class="tk major" style={`--p:${p}`} />);
      parts.push(
        <b key={`L${i}`} class="tl" style={`--p:${p}`}>
          {fmt(fromPosition(p, ruler))}
        </b>,
      );
    }
  }
  return (
    <div class="axis" aria-hidden="true">
      {parts}
    </div>
  );
}

/** Half the handle's width in px: the ends of its travel, and the ruler's `--pad`. */
const PAD = 14;
/** How far a press may stray, in px, before it is a drag. Keeps an unsteady tap, or the start of a scroll, from aiming. */
const SLACK = 4;

/** A press the ruler is following itself, rather than leaving to the browser's slider. */
interface Press {
  /** Where it started. */
  x: number;
  /** How far from the middle of the handle it took hold, so the handle does not jump to the pointer. */
  grab: number;
  /** It took hold of the handle, so letting go again without a drag changes nothing. */
  onHandle: boolean;
  dragging: boolean;
}

/**
 * The estimate slider. Position 0 to 1 on the ruler, linear or log, or `null` before the player has picked one.
 *
 * Until there is an answer the handle waits, hollow, at the left end: plainly there to be dragged, and never on the
 * answer, which is always placed further in. Only a drag, or a press elsewhere on the ruler, picks a number.
 *
 * The range input carries the keyboard, screen readers, and dragging the handle once it is set. Every other press is
 * followed here, because the input is only as tall as its handle while the whole ruler looks pressable, and because
 * iOS ignores a press on a range input that is not on the handle.
 */
export function AskRuler(props: {
  ruler: RulerDTO;
  position: number | null;
  label: string;
  onChange(position: number): void;
}) {
  const { ruler } = props;
  // The answer is rounded, and on a short ruler one step of the slider is smaller than the rounding. Placed by the
  // answer alone, the handle would snap back and the arrow keys would stick. So it stays where it was moved to, for as
  // long as that is still the answer.
  const [moved, setMoved] = useState<number | null>(null);
  const roundedPosition = (p: number) => Math.max(0, Math.min(1, toPosition(sig3(fromPosition(p, ruler)), ruler)));
  const stillThere =
    moved !== null && props.position !== null && Math.abs(roundedPosition(moved) - props.position) < 1e-9;
  const position = stillThere ? moved : props.position;
  const move = (p: number) => {
    setMoved(p);
    props.onChange(p);
  };
  const kind = ruler.scale === 'log' ? 'log' : 'linear';
  const unset = position === null;
  const input = useRef<HTMLInputElement>(null);
  const press = useRef<Press | null>(null);

  const pick = (clientX: number) => {
    const box = input.current?.getBoundingClientRect();
    if (!box) return;
    const p = (clientX - box.left - PAD) / (box.width - 2 * PAD);
    move(Math.round(Math.max(0, Math.min(1, p)) * 1000) / 1000);
  };

  const onDown = (e: PointerEvent) => {
    const box = input.current?.getBoundingClientRect();
    if (!box || !e.isPrimary || e.button !== 0) return;
    const grab = e.clientX - (box.left + PAD + (position ?? 0) * (box.width - 2 * PAD));
    const onHandle = Math.abs(grab) <= PAD && e.clientY >= box.top && e.clientY <= box.bottom;
    if (onHandle && !unset) return; // the browser's own slider does this well
    press.current = { x: e.clientX, grab: onHandle ? grab : 0, onHandle, dragging: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    // Without this, iOS follows a tap with a mouse click moved onto the nearest control -- the slider -- and the
    // slider then answers with that place instead of the one that was pressed.
    e.preventDefault();
    // The arrow keys can take it from here. Focused now, not on release, so a number still being typed is committed
    // before this press replaces it and not after.
    input.current?.focus({ preventScroll: true });
  };
  const onMove = (e: PointerEvent) => {
    const now = press.current;
    if (!now) return;
    if (Math.abs(e.clientX - now.x) > SLACK) now.dragging = true;
    if (now.dragging) pick(e.clientX - now.grab);
  };
  const onUp = (e: PointerEvent) => {
    const now = press.current;
    press.current = null;
    if (!now) return;
    if (!now.dragging && !now.onHandle) pick(e.clientX);
  };

  return (
    <div
      class="ruler ask"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => {
        press.current = null;
      }}
    >
      <Axis ruler={ruler} />
      <input
        ref={input}
        type="range"
        min={0}
        max={1000}
        step={1}
        class={unset ? 'unset' : undefined}
        value={Math.round((position ?? 0) * 1000)}
        aria-valuetext={unset ? 'No answer yet' : undefined}
        aria-label={`${props.label}, on a ${kind} scale from ${fmt(ruler.min)} to ${fmt(ruler.max)}`}
        onInput={(e) => {
          const el = e.currentTarget as HTMLInputElement;
          // Some browsers move the handle for a press being followed above. That press has the say.
          if (press.current) el.value = String(Math.round((position ?? 0) * 1000));
          else move(Number(el.value) / 1000);
        }}
      />
    </div>
  );
}

/** Reveal ruler: your pin and the truth pin on one scale, or the truth alone if there was no answer. */
export function RevealRuler(props: { ruler: RulerDTO; truth: number; guess: number | null }) {
  const { ruler } = props;
  const pos = (v: number) => Math.max(0, Math.min(1, toPosition(v, ruler)));
  const pT = pos(props.truth);
  return (
    <div class="ruler reveal">
      <div class="rowA" />
      <Axis ruler={ruler} />
      <div class="rowC" />
      <div class={`pin truth${edge(pT)}`} style={`--p:${pT}`}>
        <span class="chip">Answer {fmt(props.truth)}</span>
      </div>
      {props.guess !== null && (
        <div class={`pin you${edge(pos(props.guess))}`} style={`--p:${pos(props.guess)}`}>
          <span class="chip">You {fmt(props.guess)}</span>
          <i class="dot" />
        </div>
      )}
    </div>
  );
}
