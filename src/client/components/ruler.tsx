import type { RulerDTO } from '../../contracts/api';
import { edge, fmt, tickLabel } from '../../domain/format';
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

/** The estimate slider. Position 0 to 1 on the ruler, linear or log. */
export function AskRuler(props: {
  ruler: RulerDTO;
  position: number;
  label: string;
  onChange(position: number): void;
}) {
  const { ruler } = props;
  const kind = ruler.scale === 'log' ? 'log' : 'linear';
  return (
    <div class="ruler">
      <div class="rowA" />
      <Axis ruler={ruler} />
      <div class="rowC">
        <input
          type="range"
          min={0}
          max={1000}
          step={1}
          value={Math.round(props.position * 1000)}
          aria-label={`${props.label}, on a ${kind} scale from ${fmt(ruler.min)} to ${fmt(ruler.max)}`}
          onInput={(e) => props.onChange(Number((e.currentTarget as HTMLInputElement).value) / 1000)}
        />
      </div>
    </div>
  );
}

/** Reveal ruler: crowd band and median, your pin, and the truth pin on one scale. */
export function RevealRuler(props: {
  ruler: RulerDTO;
  truth: number;
  guess: number;
  crowd: { median: number; lo: number; hi: number };
}) {
  const { ruler } = props;
  const pos = (v: number) => Math.max(0, Math.min(1, toPosition(v, ruler)));
  const pT = pos(props.truth);
  const pY = pos(props.guess);
  const pM = pos(props.crowd.median);
  const p1 = pos(props.crowd.lo);
  const p2 = pos(props.crowd.hi);
  return (
    <div class="ruler reveal">
      <div class="rowA" />
      <Axis ruler={ruler} />
      <div class="rowC">
        <div class="band" style={`--p1:${p1};--p2:${p2}`} />
        <div class="med" style={`--p:${pM}`} />
      </div>
      <div class="rowD">
        <span class={`clabel${edge(pM)}`} style={`--p:${pM}`}>
          Crowd {fmt(props.crowd.median)}
        </span>
      </div>
      <div class={`pin truth${edge(pT)}`} style={`--p:${pT}`}>
        <span class="chip">Answer {fmt(props.truth)}</span>
      </div>
      <div class={`pin you${edge(pY)}`} style={`--p:${pY}`}>
        <span class="chip">You {fmt(props.guess)}</span>
        <i class="dot" />
      </div>
    </div>
  );
}
