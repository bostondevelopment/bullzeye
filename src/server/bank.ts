import answersJson from '../../data/answers.json';
import questionsJson from '../../data/questions.json';
import scoringJson from '../../data/scoring.json';
import type { ScoringRulesDTO } from '../contracts/api';
import {
  type AnswerBank,
  AnswerBankSchema,
  type QuestionBank,
  QuestionBankSchema,
  type ScoringBank,
  ScoringBankSchema,
  type UnitSystem,
} from '../contracts/banks';

export interface LoadedBank {
  questions: QuestionBank['questions'];
  byId: Map<string, QuestionBank['questions'][number]>;
  answers: Map<string, AnswerBank['answers'][number]>;
  scoring: ScoringBank;
  rules: ScoringRulesDTO;
}

/** Validates the three banks and checks they agree with each other. Throws with every problem listed. */
export function loadBank(
  raw: { questions: unknown; answers: unknown; scoring: unknown } = {
    questions: questionsJson,
    answers: answersJson,
    scoring: scoringJson,
  },
): LoadedBank {
  const questions = QuestionBankSchema.parse(raw.questions);
  const answers = AnswerBankSchema.parse(raw.answers);
  const scoring = ScoringBankSchema.parse(raw.scoring);
  const problems = checkConsistency(questions, answers);
  if (problems.length > 0) throw new Error(`Bank problems:\n${problems.join('\n')}`);

  const byId = new Map(questions.questions.map((q) => [q.id, q]));
  const answerById = new Map(answers.answers.map((a) => [a.id, a]));
  return {
    questions: questions.questions,
    byId,
    answers: answerById,
    scoring,
    rules: toRulesDTO(scoring),
  };
}

export function toRulesDTO(s: ScoringBank): ScoringRulesDTO {
  return {
    questionsPerPuzzle: s.questionsPerPuzzle,
    halfLifeDecades: s.scoring.halfLifeDecades,
    maxAccuracy: s.scoring.maxAccuracy,
    maxBonus: s.scoring.maxBonus,
    maxTotal: s.questionsPerPuzzle * (s.scoring.maxAccuracy + s.scoring.maxBonus),
    ratings: s.ratings,
    shareSquares: s.shareSquares,
    input: {
      sliderSignificantFigures: s.scoring.sliderSignificantFigures,
      typedMaxSignificantFigures: s.scoring.typedMaxSignificantFigures,
      maxGuessOutsideRulerDecades: s.scoring.maxGuessOutsideRulerDecades,
    },
  };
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

    for (const sys of ['metric', 'us'] as UnitSystem[]) {
      const pres = q.presentations[sys];
      const truth = answer.truths[sys];
      if (!pres || !truth) continue;
      const { minExp, maxExp } = pres.ruler;
      if (truth.value < 10 ** minExp || truth.value > 10 ** maxExp) errs.push(`${at}/${sys} truth outside ruler`);
      const pos = (Math.log10(truth.value) - minExp) / (maxExp - minExp);
      if (pos < 0.15 || pos > 0.85) errs.push(`${at}/${sys} truth at ${(pos * 100).toFixed(0)}% of ruler, want 15-85%`);
    }

    const us = q.presentations.us;
    const metricTruth = answer.truths.metric.value;
    if (us && answer.truths.us && us.fromMetric !== undefined) {
      const drift = Math.abs(answer.truths.us.value / (metricTruth * us.fromMetric) - 1);
      if (drift > 0.01) errs.push(`${at} US truth differs from metric truth x factor by ${(drift * 100).toFixed(2)}%`);
    }
  }
  for (const id of answerIds) if (!questionIds.has(id)) errs.push(`[${id}] answer has no question`);
  return errs;
}
