import type { Question } from '../types';
import { fmt, parseNum, words } from '../game/format';
import { posOf } from '../game/score';
import { sig3 } from '../game/crowd';
import { N } from '../game/pick';
import { askRulerHTML } from './ruler';

export interface AskCtx {
  q: Question; index: number; t: number; override: number | null;
  status: string;
  setT(t: number): void; setOverride(v: number | null): void; lock(): void;
}

const valAt = (q: Question, t: number) => sig3(Math.pow(10, q.e0 + t * (q.e1 - q.e0)));

export function askView(app: HTMLElement, c: AskCtx): void {
  const { q } = c;
  app.innerHTML = c.status +
    '<section class="card" aria-labelledby="qh">' +
    `<p class="eyebrow">Question ${c.index + 1} of ${N}</p>` +
    `<h2 id="qh">${q.prompt}</h2>` +
    `<div class="readout"><output id="ro" for="sl"></output><span class="unit">${q.unit}</span></div>` +
    '<p class="words" id="wd"></p>' + askRulerHTML(q, c.t) +
    '<div class="entry"><label for="typed">Or type a number</label><div class="entryrow">' +
    '<input id="typed" type="text" inputmode="decimal" autocomplete="off" placeholder="1200 or 1.2k">' +
    '<button id="lock" class="btn" type="button">Lock in guess</button></div>' +
    '<p class="msg" id="msg" role="status"></p></div></section>';

  const sl = app.querySelector<HTMLInputElement>('#sl')!, ro = app.querySelector('#ro')!, wd = app.querySelector('#wd')!;
  const typed = app.querySelector<HTMLInputElement>('#typed')!, msg = app.querySelector('#msg')!;
  let t = c.t, override = c.override;

  const paint = () => {
    const v = override != null ? override : valAt(q, t);
    ro.textContent = fmt(v);
    wd.textContent = words(v);
    sl.setAttribute('aria-valuetext', `${fmt(v)} ${q.unit}`);
  };
  sl.addEventListener('input', () => {
    t = Number(sl.value) / 1000; override = null; c.setT(t); c.setOverride(null);
    typed.value = ''; msg.textContent = ''; paint();
  });
  function commit(): boolean {
    if (!typed.value.trim()) return true;
    const n = parseNum(typed.value);
    if (n == null) { msg.textContent = 'Enter a number such as 1200, 1.2k or 3.5m.'; return false; }
    const lo = Math.pow(10, q.e0), hi = Math.pow(10, q.e1);
    const clamped = Math.max(lo, Math.min(hi, n));
    msg.textContent = clamped !== n ? `The ruler runs from ${fmt(lo)} to ${fmt(hi)}, so your guess was moved to ${fmt(sig3(clamped))}.` : '';
    override = Number(clamped.toPrecision(6));
    t = posOf(q, override);
    c.setOverride(override); c.setT(t);
    sl.value = String(Math.round(t * 1000));
    paint();
    return true;
  }
  typed.addEventListener('change', commit);
  typed.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); if (commit()) app.querySelector<HTMLButtonElement>('#lock')!.focus(); }
  });
  app.querySelector('#lock')!.addEventListener('click', () => { if (commit()) c.lock(); });
  paint();
}
