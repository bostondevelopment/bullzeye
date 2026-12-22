/**
 * When Bully is allowed to look impatient, with no clock and no DOM in it, so the rules can be read
 * and tested on their own.
 *
 * Three signals escalate across one unanswered question and then stop. None of them touches the
 * countdown, the score, the streak or the shot: they are decoration over an idle that was already
 * running, and every rule here exists to keep them out of the way.
 */

export type Stage = 'shoulders' | 'scrape' | 'glance';

/** The stages in the order they happen, which is also the order of increasing insistence. */
export const STAGES: readonly Stage[] = ['shoulders', 'scrape', 'glance'];

export interface ScheduleConfig {
  /** Where in the countdown each stage would like to begin, as a fraction of its whole length. */
  at: Record<Stage, number>;
  /** When to begin instead if there is no countdown at all, in ms since the question opened. */
  fallbackMs: Record<Stage, number>;
  /** How long each stage takes to play out, dust included, in ms. */
  runMs: Record<Stage, number>;
  /** A stage has to be finished this long before the time runs out, or it does not start. */
  marginMs: number;
  /**
   * How late a stage may begin. Past this it is dropped rather than played.
   *
   * This is what stops a backlog. A hidden tab, a stalled phone or a long frame can leave the clock
   * well past a threshold by the time anything is drawn again; without a window, every stage that
   * had quietly come due would fire at once the moment the tab came back.
   */
  windowMs: number;
}

export const IMPATIENCE: ScheduleConfig = {
  at: { shoulders: 0.25, scrape: 0.5, glance: 0.75 },
  fallbackMs: { shoulders: 6000, scrape: 12000, glance: 18000 },
  runMs: { shoulders: 820, scrape: 1180, glance: 1500 },
  marginMs: 1500,
  windowMs: 1200,
};

/** Which stages have already had their turn on the question being answered. */
export type Spent = Record<Stage, boolean>;

export const nothingSpent = (): Spent => ({ shoulders: false, scrape: false, glance: false });

export interface Now {
  /** How long the question has been open and accepting an answer, in ms. */
  elapsedMs: number;
  /** The whole countdown, in ms; 0 or less means there is no countdown and the fallbacks are used. */
  totalMs: number;
  /** The clock is actually running: a question is open, nothing is being submitted, nothing is modal. */
  running: boolean;
  /** Something is already playing, so nothing else may start. */
  busy: boolean;
  /**
   * How long since the player last moved their guess, in ms, and `Infinity` if they have not
   * touched it at all on this question.
   *
   * This is what turns a stopwatch into a character. He is impatient with *inaction*, not with
   * deliberation: somebody sweeping the ruler back and forth is plainly still thinking, and
   * interrupting them would be the game nagging rather than Bully waiting.
   */
  sinceAimMs: number;
}

export interface Decision {
  /** The stage to begin now, if any. */
  play: Stage | null;
  /** Stages that have missed their chance and should not be reconsidered on this question. */
  drop: Stage[];
}

/**
 * How recently the guess has to have moved for him to hold off. Roughly one unhurried nudge of the
 * ruler: long enough that he does not cut in between two small adjustments.
 */
export const AIM_GRACE_MS = 600;
/**
 * How much sooner he starts when the player has not touched the guess at all. A question nobody has
 * engaged with earns the nudge earlier -- this is the "hello?" case.
 */
export const EAGER = 0.7;
/**
 * How long a player has to sit on a number they have already chosen before he starts giving them
 * the look. Picking a value and then not shooting is the one case worth answering with the glance
 * rather than the shoulders.
 */
export const SETTLED_MS = 2500;

/**
 * Where a stage wants to start, in ms since the question opened.
 *
 * The plain answer is a fraction of the countdown. What moves it is what the player is doing:
 * untouched questions pull every stage earlier, and a guess that has been sitting still pulls the
 * glance forward to just after the scrape, so the escalation still reads in order.
 */
export function thresholdOf(
  stage: Stage,
  totalMs: number,
  now?: Pick<Now, 'sinceAimMs'> & Partial<Pick<Now, 'elapsedMs'>>,
  config: ScheduleConfig = IMPATIENCE,
): number {
  const base = (s: Stage) => (totalMs > 0 ? config.at[s] * totalMs : config.fallbackMs[s]);
  const want = base(stage);
  if (!now) return want;
  if (now.sinceAimMs === Number.POSITIVE_INFINITY) return want * EAGER;
  if (stage === 'glance' && now.sinceAimMs >= SETTLED_MS) {
    // After the scrape, never on top of it: he paws, then looks up at you.
    const earliest = base('scrape') + config.runMs.scrape + 400;
    // And no earlier than the moment they actually went quiet, which is the thing being answered.
    // Anchoring only to a fixed time would strand the gesture: it becomes due solely once they
    // have been still a while, and for a late settler that fixed moment has already lapsed, so
    // the glance would fall between the two and never play at all.
    const wentQuiet = (now.elapsedMs ?? 0) - now.sinceAimMs + SETTLED_MS;
    return Math.min(want, Math.max(earliest, wentQuiet));
  }
  return want;
}

/**
 * What should happen at this instant. Pure: it reads the clock and what has already been spent, and
 * says what to start and what to give up on. The caller records the result.
 *
 * Stages are considered latest first, so when a slow frame leaves two of them due at once he makes
 * the more insistent gesture and quietly forgets the milder one, rather than performing both.
 */
export function decide(now: Now, spent: Spent, config: ScheduleConfig = IMPATIENCE): Decision {
  if (!now.running) return { play: null, drop: [] };
  // Mid-aim he waits. A stage that comes due now is held, not dropped, so a brief pause in the
  // middle of aiming still gets its gesture; but it is held only inside its ordinary window, so a
  // player who works the ruler the whole way through simply never sees him fidget, which is right.
  const aiming = now.sinceAimMs < AIM_GRACE_MS;
  const drop: Stage[] = [];
  let play: Stage | null = null;
  for (const stage of [...STAGES].reverse()) {
    if (spent[stage]) continue;
    const want = thresholdOf(stage, now.totalMs, now, config);
    if (now.elapsedMs < want) continue;
    // Too late to be the gesture it was meant to be.
    if (now.elapsedMs > want + config.windowMs) {
      drop.push(stage);
      continue;
    }
    // Not enough question left to finish in, so it never starts. A half-played gesture cut off by
    // the timer reads as a glitch, not as impatience.
    const left = now.totalMs > 0 ? now.totalMs - now.elapsedMs : Number.POSITIVE_INFINITY;
    if (left < config.runMs[stage] + config.marginMs) {
      drop.push(stage);
      continue;
    }
    // Still inside its window, but the player is mid-adjustment: hold it and look again next
    // frame. If they keep going the window above expires and the stage lapses on its own.
    if (aiming) continue;
    if (play === null && !now.busy) play = stage;
    else drop.push(stage);
  }
  return { play, drop };
}
