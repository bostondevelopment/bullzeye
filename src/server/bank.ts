import answersJson from '../../data/answers.json';
import calendarJson from '../../data/calendar.json';
import sourcesJson from '../../data/question-sources.json';
import questionsJson from '../../data/questions.json';
import scoringJson from '../../data/scoring.json';
import type { ScoringRulesDTO } from '../contracts/api';
import {
  type AnswerBank,
  AnswerBankSchema,
  type CalendarBank,
  CalendarSchema,
  type QuestionBank,
  QuestionBankSchema,
  type ScoringBank,
  ScoringBankSchema,
  type SourceBank,
  SourceBankSchema,
} from '../contracts/banks';

export interface LoadedBank {
  questions: QuestionBank['questions'];
  byId: Map<string, QuestionBank['questions'][number]>;
  answers: Map<string, AnswerBank['answers'][number]>;
  sources: SourceBank['sources'];
  scoring: ScoringBank;
  calendar: CalendarBank;
  rules: ScoringRulesDTO;
}

/** Validates the banks and checks they agree with each other. Throws with every problem listed. */
export function loadBank(
  raw: { questions: unknown; answers: unknown; scoring: unknown; calendar: unknown; sources: unknown } = {
    questions: questionsJson,
    answers: answersJson,
    scoring: scoringJson,
    calendar: calendarJson,
    sources: sourcesJson,
  },
): LoadedBank {
  const questions = QuestionBankSchema.parse(raw.questions);
  const answers = AnswerBankSchema.parse(raw.answers);
  const scoring = ScoringBankSchema.parse(raw.scoring);
  const calendar = CalendarSchema.parse(raw.calendar);
  const { sources } = SourceBankSchema.parse(raw.sources);
  const problems = [
    ...checkConsistency(questions, answers),
    ...checkCalendar(calendar, questions, scoring.questionsPerPuzzle),
    ...checkSources(sources, questions),
  ];
  if (problems.length > 0) throw new Error(`Bank problems:\n${problems.join('\n')}`);

  const byId = new Map(questions.questions.map((q) => [q.id, q]));
  const answerById = new Map(answers.answers.map((a) => [a.id, a]));
  return {
    questions: questions.questions,
    byId,
    answers: answerById,
    sources,
    scoring,
    calendar,
    rules: toRulesDTO(scoring),
  };
}

export function toRulesDTO(s: ScoringBank): ScoringRulesDTO {
  return {
    questionsPerPuzzle: s.questionsPerPuzzle,
    halfLife: s.scoring.halfLife,
    maxAccuracy: s.scoring.maxAccuracy,
    maxTotal: s.questionsPerPuzzle * s.scoring.maxAccuracy,
    scoringVersion: s.scoring.scoringVersion,
    ratings: s.ratings,
    shareSquares: s.shareSquares,
    input: {
      sliderSignificantFigures: s.scoring.sliderSignificantFigures,
      typedMaxSignificantFigures: s.scoring.typedMaxSignificantFigures,
      maxGuessOutsideRulerDecades: s.scoring.maxGuessOutsideRulerDecades,
    },
  };
}

/** Every day needs a full set of questions that exist. */
export function checkCalendar(calendar: CalendarBank, questions: QuestionBank, perPuzzle: number): string[] {
  const known = new Set(questions.questions.map((q) => q.id));
  const errs = calendar.alreadyAsked.filter((id) => !known.has(id)).map((id) => `[calendar] unknown question ${id}`);
  for (const [day, ids] of Object.entries(calendar.days)) {
    if (new Set(ids).size !== perPuzzle || ids.length !== perPuzzle)
      errs.push(`[calendar ${day}] needs ${perPuzzle} different questions`);
    for (const id of ids) if (!known.has(id)) errs.push(`[calendar ${day}] unknown question ${id}`);
  }
  return errs;
}

/** A source for a question that is gone is a typo or a leftover. A question may have no source. */
export function checkSources(sources: SourceBank['sources'], questions: QuestionBank): string[] {
  const known = new Set(questions.questions.map((q) => q.id));
  return Object.keys(sources)
    .filter((id) => !known.has(id))
    .map((id) => `[sources] unknown question ${id}`);
}

/** Cross-bank rules a schema cannot express. */
export function checkConsistency(questions: QuestionBank, answers: AnswerBank): string[] {
  const errs: string[] = [];
  const answerIds = new Set<string>();
  for (const a of answers.answers) {
    if (answerIds.has(a.id)) errs.push(`[${a.id}] duplicate answer`);
    answerIds.add(a.id);
  }
  const questionIds = new Set<string>();
  for (const q of questions.questions) {
    const at = `[${q.id}]`;
    if (questionIds.has(q.id)) errs.push(`${at} duplicate question id`);
    questionIds.add(q.id);

    const answer = answers.answers.find((a) => a.id === q.id);
    if (!answer) {
      errs.push(`${at} has no answer`);
      continue;
    }
    if (!!q.presentations.us !== !!answer.truths.us)
      errs.push(`${at} US presentation and US answer must both exist or both be absent`);
    if (!q.presentations.us && q.presentations.metric.fromMetric !== undefined)
      errs.push(`${at} metric has fromMetric`);
    if (q.presentations.us && q.presentations.us.fromMetric === undefined)
      errs.push(`${at} US presentation needs fromMetric`);

    const us = q.presentations.us;
    const metricTruth = answer.truths.metric.value;
    if (us && answer.truths.us && us.fromMetric !== undefined) {
      const drift = Math.abs(answer.truths.us.value / (metricTruth * us.fromMetric) - 1);
      if (drift > 0.01) errs.push(`${at} US truth differs from metric truth x factor by ${(drift * 100).toFixed(2)}%`);
    }

    for (const [system, pres] of Object.entries(q.presentations)) {
      if (pres?.scale !== 'linear' || pres.min === undefined || pres.max === undefined) continue;
      const truth = answer.truths[system as 'metric' | 'us']?.value;
      if (truth !== undefined && (truth <= pres.min || truth >= pres.max)) {
        errs.push(`${at} ${system} answer ${truth} is not strictly inside its linear ruler [${pres.min}, ${pres.max}]`);
      }
    }
  }
  for (const id of answerIds) if (!questionIds.has(id)) errs.push(`[${id}] answer has no question`);
  return errs;
}
