import type {
  GuessReceipt,
  PresentationDTO,
  PuzzleDTO,
  PuzzleMode,
  QuestionDTO,
  ScoringRulesDTO,
} from '../../contracts/api';
import type { UnitSystem } from '../../contracts/banks';
import { sig3 } from '../../domain/crowd';
import { convertBetween } from '../../domain/units';

export type Phase = 'loading' | 'ask' | 'reveal' | 'done' | 'error';

/** The player's current estimate, always in the unit system it is shown in. */
export interface Estimate {
  value: number;
  system: UnitSystem;
}

export interface GameState {
  phase: Phase;
  mode: PuzzleMode;
  /** The unit system the player chose. A question without a US version still shows metric. */
  system: UnitSystem;
  rules: ScoringRulesDTO | null;
  puzzle: PuzzleDTO | null;
  /** One receipt per answered question, in puzzle order. */
  receipts: GuessReceipt[];
  estimate: Estimate | null;
  submitting: boolean;
  notice: string | null;
  error: string | null;
}

export type Action =
  | { type: 'loading'; mode: PuzzleMode }
  | { type: 'loaded'; puzzle: PuzzleDTO; rules: ScoringRulesDTO; receipts: GuessReceipt[] }
  | { type: 'failed'; message: string }
  | { type: 'setSystem'; system: UnitSystem }
  | { type: 'setSlider'; position: number }
  | { type: 'setTyped'; value: number }
  | { type: 'submitting' }
  | { type: 'received'; receipt: GuessReceipt }
  | { type: 'submitFailed'; message: string }
  | { type: 'next' };

export const initialState: GameState = {
  phase: 'loading',
  mode: 'daily',
  system: 'us',
  rules: null,
  puzzle: null,
  receipts: [],
  estimate: null,
  submitting: false,
  notice: null,
  error: null,
};

/* ---- derived ---- */

export const currentIndex = (s: GameState) => s.receipts.length;
export const currentQuestion = (s: GameState): QuestionDTO | undefined => s.puzzle?.questions[currentIndex(s)];

/** The system a question is shown in: the chosen one if it has a presentation, else metric. */
export function effectiveSystem(q: QuestionDTO, chosen: UnitSystem): UnitSystem {
  return chosen === 'us' && q.presentations.us ? 'us' : 'metric';
}

export const presentationOf = (q: QuestionDTO, system: UnitSystem): PresentationDTO =>
  (system === 'us' && q.presentations.us) || q.presentations.metric;

/** The ruler for the question as shown now. */
export function rulerFor(q: QuestionDTO, system: UnitSystem) {
  return presentationOf(q, effectiveSystem(q, system)).ruler;
}

export const totalOf = (receipts: GuessReceipt[]) => receipts.reduce((sum, r) => sum + r.score.total, 0);

/* ---- reducer ---- */

const midpointValue = (minExp: number, maxExp: number) => sig3(10 ** (minExp + (maxExp - minExp) / 2));

/** Puts the estimate on the question's ruler, clamped, in the system it is shown in. */
function clampTo(value: number, minExp: number, maxExp: number): number {
  return Math.min(10 ** maxExp, Math.max(10 ** minExp, value));
}

export function gameReducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'loading':
      return { ...initialState, mode: a.mode, system: s.system, rules: s.rules, phase: 'loading' };

    case 'loaded': {
      const n = a.puzzle.questions.length;
      const answered = a.receipts.length;
      const q = a.puzzle.questions[answered];
      const sys = q ? effectiveSystem(q, s.system) : 'metric';
      const { minExp, maxExp } = q ? presentationOf(q, sys).ruler : { minExp: 0, maxExp: 1 };
      return {
        ...s,
        phase: answered >= n ? 'done' : 'ask',
        puzzle: a.puzzle,
        rules: a.rules,
        receipts: a.receipts,
        estimate: q ? { value: midpointValue(minExp, maxExp), system: sys } : null,
        submitting: false,
        notice: null,
        error: null,
      };
    }

    case 'failed':
      return { ...s, phase: 'error', error: a.message };

    case 'setSystem': {
      const q = currentQuestion(s);
      if (!q || !s.estimate) return { ...s, system: a.system, notice: null };
      const to = effectiveSystem(q, a.system);
      const factor = q.presentations.us?.fromMetric ?? 1;
      const { minExp, maxExp } = presentationOf(q, to).ruler;
      const converted = convertBetween(s.estimate.value, s.estimate.system, to, factor);
      return {
        ...s,
        system: a.system,
        estimate: { value: clampTo(converted, minExp, maxExp), system: to },
        notice: null,
      };
    }

    case 'setSlider': {
      const q = currentQuestion(s);
      if (!q || !s.estimate) return s;
      const { minExp, maxExp } = presentationOf(q, s.estimate.system).ruler;
      const t = Math.min(1, Math.max(0, a.position));
      const value = sig3(10 ** (minExp + t * (maxExp - minExp)));
      return { ...s, estimate: { ...s.estimate, value }, notice: null };
    }

    case 'setTyped': {
      const q = currentQuestion(s);
      if (!q || !s.estimate) return s;
      const { minExp, maxExp } = presentationOf(q, s.estimate.system).ruler;
      const clamped = clampTo(a.value, minExp, maxExp);
      const notice =
        clamped !== a.value
          ? `The ruler runs from ${(10 ** minExp).toLocaleString('en-US')} to ${(10 ** maxExp).toLocaleString('en-US')}, so your guess was moved to ${sig3(clamped).toLocaleString('en-US')}.`
          : null;
      return { ...s, estimate: { ...s.estimate, value: Number(clamped.toPrecision(6)) }, notice };
    }

    case 'submitting':
      return { ...s, submitting: true, error: null };

    case 'received': {
      const receipts = [...s.receipts, a.receipt];
      return { ...s, receipts, phase: 'reveal', submitting: false };
    }

    case 'submitFailed':
      return { ...s, submitting: false, notice: a.message };

    case 'next': {
      const n = s.puzzle?.questions.length ?? 0;
      if (s.receipts.length >= n) return { ...s, phase: 'done', estimate: null };
      const q = s.puzzle?.questions[s.receipts.length];
      if (!q) return s;
      const sys = effectiveSystem(q, s.system);
      const { minExp, maxExp } = presentationOf(q, sys).ruler;
      return { ...s, phase: 'ask', estimate: { value: midpointValue(minExp, maxExp), system: sys }, notice: null };
    }
  }
}
