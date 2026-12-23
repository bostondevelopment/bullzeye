import type {
  GuessReceipt,
  PresentationDTO,
  PuzzleDTO,
  PuzzleMode,
  QuestionDTO,
  RulerDTO,
  ScoringRulesDTO,
} from '../../contracts/api';
import type { UnitSystem } from '../../contracts/banks';
import { sig3 } from '../../domain/format';
import { fromPosition } from '../../domain/scale';
import { convertBetween } from '../../domain/units';

export type Phase = 'intro' | 'loading' | 'ready' | 'ask' | 'reveal' | 'done' | 'error';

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
  | {
      type: 'loaded';
      puzzle: PuzzleDTO;
      rules: ScoringRulesDTO;
      receipts: GuessReceipt[];
      /** A background resume, not a click: an unfinished round lands on `ready` rather than straight into `ask`. */
      auto: boolean;
    }
  | { type: 'failed'; message: string }
  | { type: 'setSystem'; system: UnitSystem }
  | { type: 'setSlider'; position: number }
  | { type: 'setTyped'; value: number }
  | { type: 'submitting' }
  | { type: 'received'; receipt: GuessReceipt }
  | { type: 'submitFailed'; message: string }
  | { type: 'next' }
  | { type: 'begin' };

export const initialState: GameState = {
  phase: 'intro',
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

const midpointValue = (ruler: RulerDTO) => sig3(fromPosition(0.5, ruler));

/** How far a guess may go past either end of the ruler. Set by the scoring bank. */
const slackOf = (s: GameState) => s.rules?.input.maxGuessOutsideRulerDecades ?? 0;

/**
 * Keeps an estimate within the slack past the ruler's ends. Inside the slack it is kept as typed and
 * scored as typed; past it, it is moved to the limit and the player is told why.
 * `slack` is a number of decades for a log ruler, past either end; for linear it is that many ruler-widths.
 */
function fitEstimate(value: number, ruler: RulerDTO, slack: number): { value: number; notice: string | null } {
  const { min, max } = ruler;
  const [lo, hi] =
    ruler.scale === 'log'
      ? [min / 10 ** slack, max * 10 ** slack]
      : [min - slack * (max - min), max + slack * (max - min)];
  const range = `${min.toLocaleString('en-US')} to ${max.toLocaleString('en-US')}`;
  const fitted = Math.min(hi, Math.max(lo, value));
  if (fitted !== value) {
    return {
      value: Number(fitted.toPrecision(6)),
      notice: `The ruler runs from ${range}, and guesses can go only so far past it, so your guess was moved to ${sig3(fitted).toLocaleString('en-US')}.`,
    };
  }
  const outside = value < min || value > max;
  return {
    value,
    notice: outside ? `The ruler runs from ${range}. Your guess is past it, so it will be scored as typed.` : null,
  };
}

export function gameReducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'loading':
      return { ...initialState, mode: a.mode, system: s.system, rules: s.rules, phase: 'loading' };

    case 'loaded': {
      const n = a.puzzle.questions.length;
      const answered = a.receipts.length;
      // A background resume of an unfinished round waits on `ready`, so its question's clock never
      // starts until the player says so; an explicit start (fresh, answered 0) goes straight to asking.
      const phase = answered >= n ? 'done' : a.auto && answered > 0 ? 'ready' : 'ask';
      const q = phase === 'ask' ? a.puzzle.questions[answered] : undefined;
      const sys = q ? effectiveSystem(q, s.system) : 'metric';
      const ruler = q ? presentationOf(q, sys).ruler : ({ scale: 'linear', min: 0, max: 1 } as const);
      return {
        ...s,
        phase,
        puzzle: a.puzzle,
        rules: a.rules,
        receipts: a.receipts,
        estimate: q ? { value: midpointValue(ruler), system: sys } : null,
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
      const ruler = presentationOf(q, to).ruler;
      const converted = convertBetween(s.estimate.value, s.estimate.system, to, factor);
      const fit = fitEstimate(converted, ruler, slackOf(s));
      return { ...s, system: a.system, estimate: { value: fit.value, system: to }, notice: fit.notice };
    }

    case 'setSlider': {
      const q = currentQuestion(s);
      if (!q || !s.estimate) return s;
      const ruler = presentationOf(q, s.estimate.system).ruler;
      const t = Math.min(1, Math.max(0, a.position));
      const value = sig3(fromPosition(t, ruler));
      return { ...s, estimate: { ...s.estimate, value }, notice: null };
    }

    case 'setTyped': {
      const q = currentQuestion(s);
      if (!q || !s.estimate) return s;
      const ruler = presentationOf(q, s.estimate.system).ruler;
      const fit = fitEstimate(a.value, ruler, slackOf(s));
      return { ...s, estimate: { ...s.estimate, value: fit.value }, notice: fit.notice };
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
      return { ...s, ...askPatch(s) };
    }

    // The resume gate's Continue button: starts the next question's clock, same as `next` once a
    // round is known to be unfinished (checked when `ready` was entered).
    case 'begin':
      return s.phase === 'ready' ? { ...s, ...askPatch(s) } : s;
  }
}

/** The patch that opens the current question for a guess, or nothing if there is none left to ask. */
function askPatch(s: GameState): Pick<GameState, 'phase' | 'estimate' | 'notice'> {
  const q = currentQuestion(s);
  if (!q) return { phase: s.phase, estimate: s.estimate, notice: s.notice };
  const sys = effectiveSystem(q, s.system);
  const ruler = presentationOf(q, sys).ruler;
  return { phase: 'ask', estimate: { value: midpointValue(ruler), system: sys }, notice: null };
}
