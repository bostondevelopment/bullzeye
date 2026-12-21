import type { Result } from '../types';
import { fmt, verdict } from '../game/format';
import { N } from '../game/pick';
import { revealRulerHTML } from './ruler';
import { revealTargetHTML } from './target';

export function revealView(app: HTMLElement, r: Result, answered: number, status: string, next: () => void): void {
  const q = r.q;
  const crowdLine = r.bonus > 0 ? 'You beat the crowd median.' : r.ce === 0 ? 'The crowd nailed it.' : 'The crowd median was closer.';
  app.innerHTML = status +
    '<section class="card" aria-labelledby="qh">' +
    `<p class="eyebrow">Question ${answered} of ${N} · ${q.short}</p>` +
    `<h2 id="qh">${q.prompt}</h2>` + revealTargetHTML(r) + revealRulerHTML(q, r) +
    '<dl class="trio">' +
    `<div class="t"><dt>Truth</dt><dd>${fmt(q.truth)}</dd></div>` +
    `<div class="y"><dt>You</dt><dd>${fmt(r.guess)}</dd></div>` +
    `<div class="c"><dt>Crowd median</dt><dd>${fmt(r.crowd.median)}</dd></div></dl>` +
    `<p class="verdict">${verdict(r.guess, q.truth)} ${crowdLine}</p>` +
    `<p class="scoreline"><strong>+${r.total}</strong><span>Accuracy ${r.acc} · Crowd bonus ${r.bonus}</span></p>` +
    `<p class="fact">${q.fact}</p>` +
    `<div class="actions"><button id="next" class="btn" type="button">${answered >= N ? 'See results' : 'Next question'}</button></div>` +
    '</section>';
  app.querySelector('#next')!.addEventListener('click', next);
}
