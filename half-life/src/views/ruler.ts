import type { Question, Result } from '../types';
import { tickLabel, edge, fmt } from '../game/format';
import { posOf } from '../game/score';

export function axisHTML(q: Question): string {
  let h = '<div class="axis" aria-hidden="true">';
  for (let e = q.e0; e <= q.e1; e++) {
    const p = (e - q.e0) / (q.e1 - q.e0);
    h += `<i class="tk major" style="--p:${p}"></i><b class="tl" style="--p:${p}">${tickLabel(e)}</b>`;
    if (e < q.e1) for (let k = 2; k <= 9; k++) h += `<i class="tk" style="--p:${(e + Math.log10(k) - q.e0) / (q.e1 - q.e0)}"></i>`;
  }
  return h + '</div>';
}

/** Ask mode: axis plus a native range slider. */
export function askRulerHTML(q: Question, t: number): string {
  return '<div class="ruler"><div class="rowA"></div>' + axisHTML(q) +
    `<div class="rowC"><input id="sl" type="range" min="0" max="1000" step="1" value="${Math.round(t * 1000)}" aria-label="Your estimate on a log scale from ${fmt(Math.pow(10, q.e0))} to ${fmt(Math.pow(10, q.e1))}"></div></div>`;
}

/** Reveal mode: truth pin, player pin, crowd band and median on the same ruler. */
export function revealRulerHTML(q: Question, r: Result): string {
  const pT = posOf(q, q.truth), pY = posOf(q, r.guess), pM = posOf(q, r.crowd.median);
  const p1 = posOf(q, r.crowd.lo), p2 = posOf(q, r.crowd.hi);
  return '<div class="ruler reveal"><div class="rowA"></div>' + axisHTML(q) +
    `<div class="rowC"><div class="band" style="--p1:${p1};--p2:${p2}"></div><div class="med" style="--p:${pM}"></div></div>` +
    `<div class="rowD"><span class="clabel${edge(pM)}" style="--p:${pM}">Crowd ${fmt(r.crowd.median)}</span></div>` +
    `<div class="pin truth${edge(pT)}" style="--p:${pT}"><span class="chip">Truth ${fmt(q.truth)}</span></div>` +
    `<div class="pin you${edge(pY)}" style="--p:${pY}"><span class="chip">You ${fmt(r.guess)}</span><i class="dot"></i></div></div>`;
}
