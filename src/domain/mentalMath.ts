/**
 * Spots prompts a player can work out instead of estimating: a calculation or a count, using only what the prompt
 * says. These are patterns over the wording, so a pass is not proof. Re-read every new prompt too.
 */
const UNIT =
  'seconds?|minutes?|hours?|days?|weeks?|months?|years?|inch(?:es)?|feet|foot|yards?|miles?|ounces?|pounds?|grams?|kilograms?|millimet(?:re|er)s?|centimet(?:re|er)s?|met(?:re|er)s?|kilomet(?:re|er)s?';

const PATTERNS: ReadonlyArray<readonly [reason: string, pattern: RegExp]> = [
  ['converts units', new RegExp(`\\bhow many\\s+(?:${UNIT})\\b[\\s\\S]*\\b(?:in|per)\\b[\\s\\S]*\\d`, 'i')],
  ['doubles or halves', /\b(?:doubl|tripl|quadrupl|halv)(?:e[sd]?|ing)\b/i],
  ['multiplies by a stated factor', /\d\s+times\s+(?:as\s+\w+|bigger|larger|taller|longer|heavier|more)\b/i],
  ['asks "if" with a number given', /\bif\b[^.?]*\d[^?]*\bhow (?:many|much)\b/i],
  ['counts pairs', /\b(?:shakes?|shook)\s+hands\b|\beach other\b/i],
  ['counts shapes of every size', /\bof (?:every|all) sizes?\b/i],
  ['adds up a repeated pattern', /\b(?:each|every) time\b|\bevery gift\b/i],
  [
    'totals a stated rate',
    /\d[^.?]*\b(?:each|every|per)\b[\s\S]*\bhow (?:many|much)\b[\s\S]*\b(?:total|altogether|in all)\b/i,
  ],
];

/** Prompts a pattern flags that a person has read and kept, with why. */
export const REVIEWED: Readonly<Record<string, string>> = {
  drivemoon: 'the distance to the Moon is not given, so it has to be estimated',
  drivesun: 'the distance to the Sun is not given, so it has to be estimated',
  dominotower: 'neither height is given, and compounding 1.5 is not a head sum',
};

/** Why a prompt looks workable, or undefined if no pattern flags it. */
export const mentalMathReason = (prompt: string): string | undefined =>
  PATTERNS.find(([, pattern]) => pattern.test(prompt))?.[0];

interface Asked {
  id: string;
  presentations: { metric: { prompt: string }; us?: { prompt: string } | undefined };
}

/** Every flagged question that has not been reviewed, one line each. */
export function mentalMathProblems(questions: readonly Asked[]): string[] {
  return questions.flatMap(({ id, presentations: { metric, us } }) => {
    if (REVIEWED[id]) return [];
    const reason = mentalMathReason(metric.prompt) ?? (us && mentalMathReason(us.prompt));
    return reason ? [`${id} ${reason}: "${metric.prompt}"`] : [];
  });
}
