import './styles/main.css';
import bank from './data/questions.json';
import type { CrowdResult, Question, Result, Store } from './types';
import { validateBank } from './data/validate';
import { N, pickQuestions } from './game/pick';
import { SimulatedCrowd, type CrowdSource } from './game/crowd';
import { score } from './game/score';
import { dayKey, niceDate, puzzleNo } from './game/dates';
import { liveStreak, recordDaily } from './game/state';
import { loadStore, saveStore } from './storage';
import { shareText } from './share';
import { sig3 } from './game/crowd';
import { askView } from './views/ask';
import { revealView } from './views/reveal';
import { doneView } from './views/done';

const BANK = bank as Question[];
const problems = validateBank(BANK);
if (problems.length) console.error('Question bank problems:\n' + problems.join('\n'));

const crowdSource: CrowdSource = SimulatedCrowd;
const store: Store = loadStore();
const app = document.getElementById('app')!;
const meta = document.getElementById('meta')!;
const $ = (id: string) => document.getElementById(id)!;

interface Game {
  mode: 'daily' | 'practice'; seed: string; qs: Question[]; crowds: CrowdResult[];
  guesses: number[]; t: number; override: number | null; last: Result | null;
  phase: 'ask' | 'reveal' | 'done';
}
let G!: Game;

const evaluate = (i: number, guess: number): Result => {
  const q = G.qs[i], crowd = G.crowds[i];
  return { q, guess, crowd, ...score(q.truth, guess, crowd.median) };
};
const results = () => G.guesses.map((g, i) => evaluate(i, g));
const totalOf = (rs: Result[]) => rs.reduce((s, r) => s + r.total, 0);

async function begin(mode: Game['mode'], seed: string, guesses: number[] = []) {
  const qs = pickQuestions(BANK, seed);
  const crowds = await Promise.all(qs.map(q => crowdSource.get(q, seed)));
  G = { mode, seed, qs, crowds, guesses, t: 0.5, override: null, last: null, phase: guesses.length >= N ? 'done' : 'ask' };
  $('mDaily').setAttribute('aria-pressed', String(mode === 'daily'));
  $('mPractice').setAttribute('aria-pressed', String(mode === 'practice'));
  render();
}
const beginDaily = () => { const k = dayKey(0); return begin('daily', k, store.days[k]?.guesses.slice() ?? []); };
const beginPractice = () => begin('practice', 'p' + Math.random().toString(36).slice(2));

function lock() {
  const i = G.guesses.length, q = G.qs[i];
  const guess = G.override != null ? G.override : sig3(Math.pow(10, q.e0 + G.t * (q.e1 - q.e0)));
  G.guesses.push(guess);
  G.last = evaluate(i, guess);
  G.override = null; G.t = 0.5;
  if (G.mode === 'daily') { recordDaily(store, G.seed, G.guesses, totalOf(results()), N); saveStore(store); }
  G.phase = 'reveal';
  render();
}
const next = () => { G.phase = G.guesses.length >= N ? 'done' : 'ask'; G.last = null; render(); };

function statusHTML(cur: boolean): string {
  const answered = G.guesses.length;
  let segs = '';
  for (let i = 0; i < N; i++) segs += `<i class="seg${i < answered ? ' done' : i === answered && cur ? ' cur' : ''}"></i>`;
  return `<div class="status"><div class="segs" aria-hidden="true">${segs}</div><span class="tot">Score ${totalOf(results())}</span></div>`;
}

function render() {
  const today = dayKey(0);
  meta.textContent = G.mode === 'daily'
    ? `No. ${puzzleNo(G.seed)} · ${niceDate(G.seed)} · Streak ${liveStreak(store, today)}`
    : 'Practice round · not counted toward your streak';
  if (G.phase === 'ask') {
    const i = G.guesses.length;
    askView(app, { q: G.qs[i], index: i, t: G.t, override: G.override, status: statusHTML(true),
      setT: t => { G.t = t; }, setOverride: v => { G.override = v; }, lock });
  } else if (G.phase === 'reveal') {
    revealView(app, G.last!, G.guesses.length, statusHTML(false), next);
  } else {
    const rs = results(), total = totalOf(rs), daily = G.mode === 'daily';
    const streak = liveStreak(store, today);
    doneView(app, { rs, total, daily, puzzle: puzzleNo(G.seed), stats: store.stats, streak, status: statusHTML(false),
      shareText: shareText(rs, total, daily ? 'BullzEye No. ' + puzzleNo(G.seed) : 'BullzEye practice', daily ? streak : null),
      onPractice: beginPractice, onDaily: beginDaily });
  }
  const h = app.querySelector<HTMLElement>('h2, .rating');
  if (h) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch { /* ignore */ } }
}

(function paperGrid() {
  const g = $('logg'), ns = 'http://www.w3.org/2000/svg';
  for (let k = 1; k <= 9; k++) {
    const l = document.createElementNS(ns, 'line'), x = 320 * Math.log10(k) + 0.5;
    l.setAttribute('x1', String(x)); l.setAttribute('x2', String(x)); l.setAttribute('y1', '0'); l.setAttribute('y2', '8');
    l.setAttribute('style', 'stroke:var(--rule);stroke-width:' + (k === 1 ? 2 : 1));
    g.appendChild(l);
  }
})();
$('mDaily').addEventListener('click', beginDaily);
$('mPractice').addEventListener('click', beginPractice);
beginDaily();
