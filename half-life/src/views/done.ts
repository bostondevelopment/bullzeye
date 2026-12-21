import type { Result, Stats } from '../types';
import { fmt, verdict } from '../game/format';
import { doneTargetHTML } from './target';
import { MAX_TOTAL, ratingFor } from '../game/score';

export interface DoneCtx {
  rs: Result[]; total: number; daily: boolean; puzzle: number; stats: Stats; streak: number;
  status: string; shareText: string;
  onPractice(): void; onDaily(): void;
}

export function doneView(app: HTMLElement, c: DoneCtx): void {
  const rows = c.rs.map(r => `<li><span class="n">${r.q.short}</span><span class="p">${r.total}</span>` +
    `<span class="d">Truth ${fmt(r.q.truth)} · You ${fmt(r.guess)} · ${verdict(r.guess, r.q.truth).replace(/\.$/, '')}</span>` +
    `<span class="bar" aria-hidden="true"><i style="width:${Math.min(100, r.total / 1.5)}%"></i></span></li>`).join('');
  app.innerHTML = c.status +
    '<section class="card" aria-labelledby="dh">' +
    `<p class="eyebrow">${c.daily ? 'No. ' + c.puzzle + ' complete' : 'Practice complete'}</p>` +
    `<div class="big"><strong id="dh">${c.total}</strong><span>of ${MAX_TOTAL}</span></div>` +
    `<p class="rating">${ratingFor(c.total)}</p>${doneTargetHTML(c.rs)}<ul class="rows">${rows}</ul>` +
    '<div class="share"><label class="eyebrow" for="sh">Share card</label><textarea id="sh" rows="4" readonly></textarea>' +
    '<div class="actions"><button id="copy" class="btn" type="button">Copy result</button>' +
    (c.daily ? '<button id="prac" class="btn ghost" type="button">Play a practice round</button>'
             : '<button id="again" class="btn ghost" type="button">Another round</button><button id="back" class="btn ghost" type="button">Back to daily</button>') +
    '</div><p class="msg" id="cm" role="status" style="color:var(--crowd-ink)"></p></div>' +
    (c.daily ? `<div class="stats"><div><b>${c.streak}</b>Streak</div><div><b>${c.stats.best}</b>Best</div><div><b>${c.stats.played}</b>Played</div></div><p class="foot">A new puzzle arrives at midnight.</p>` : '') +
    '</section>';
  const ta = app.querySelector<HTMLTextAreaElement>('#sh')!;
  ta.value = c.shareText;
  app.querySelector('#copy')!.addEventListener('click', () => {
    const cm = app.querySelector('#cm')!;
    const fallback = () => { ta.focus(); ta.select(); cm.textContent = 'Press copy on your keyboard to finish.'; };
    try { navigator.clipboard.writeText(c.shareText).then(() => { cm.textContent = 'Copied.'; }, fallback); } catch { fallback(); }
  });
  app.querySelector('#prac')?.addEventListener('click', c.onPractice);
  app.querySelector('#again')?.addEventListener('click', c.onPractice);
  app.querySelector('#back')?.addEventListener('click', c.onDaily);
}
