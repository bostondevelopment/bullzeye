import { describe, expect, it } from 'vitest';
import answers from '../../data/answers.json';
import questions from '../../data/questions.json';
import scoring from '../../data/scoring.json';
import { AnswerBankSchema, PresentationSchema, QuestionBankSchema } from '../../src/contracts/banks';
import { checkCalendar, checkConsistency, loadBank } from '../../src/server/bank';

describe('banks', () => {
  it('load and cross-check cleanly', () => {
    const bank = loadBank();
    expect(bank.questions.length).toBeGreaterThanOrEqual(5);
    expect(bank.answers.size).toBe(bank.questions.length);
  });

  it('the shipped data has no consistency problems', () => {
    const q = QuestionBankSchema.parse(questions);
    const a = AnswerBankSchema.parse(answers);
    expect(checkConsistency(q, a)).toEqual([]);
  });

  it('every shipped question has a category', () => {
    const q = QuestionBankSchema.parse(questions);
    expect(q.questions.filter((x) => !x.category).map((x) => x.id)).toEqual([]);
  });

  it('rejects a ruler wider than six decades', () => {
    const bad = structuredClone(questions);
    const first = bad.questions[0];
    if (first) first.presentations.metric.span = 7;
    expect(() => QuestionBankSchema.parse(bad)).toThrow();
  });

  it('catches a US truth that disagrees with the metric truth', () => {
    const q = QuestionBankSchema.parse(questions);
    const a = AnswerBankSchema.parse(answers);
    const bad = structuredClone(a);
    const burj = bad.answers.find((x) => x.id === 'bldgburjkhalifa');
    if (burj?.truths.us) burj.truths.us.value = 5000;
    expect(checkConsistency(q, bad).join('\n')).toMatch(/US truth differs/);
  });

  it('catches an answer with no question, and a question with no answer', () => {
    const q = QuestionBankSchema.parse(questions);
    const a = AnswerBankSchema.parse(answers);
    const orphan = structuredClone(a);
    orphan.answers = orphan.answers.filter((x) => x.id !== 'bones');
    expect(checkConsistency(q, orphan).join('\n')).toMatch(/\[bones\] has no answer/);
    const extra = structuredClone(a);
    extra.answers.push({ id: 'ghost', truths: { metric: { value: 5, fact: 'x' } } });
    expect(checkConsistency(q, extra).join('\n')).toMatch(/\[ghost\] answer has no question/);
  });

  it('catches a calendar day that is short, or names a question that does not exist', () => {
    const q = QuestionBankSchema.parse(questions);
    const days = { '2027-01-01': ['moon', 'ghost', 'bones', 'teeth'] };
    const errs = checkCalendar({ schemaVersion: 1, alreadyAsked: [], days }, q, 5).join('\n');
    expect(errs).toMatch(/2027-01-01\] needs 5 different questions/);
    expect(errs).toMatch(/unknown question ghost/);
  });

  it('defaults a presentation with no scale to log, unchanged from every shipped question', () => {
    const p = PresentationSchema.parse({ prompt: 'x', unit: 'u', span: 3 });
    expect(p.scale).toBe('log');
  });

  it('accepts a linear presentation with min/max, and rejects one missing them or with min >= max', () => {
    expect(PresentationSchema.parse({ prompt: 'x', unit: 'u', scale: 'linear', min: 0, max: 100 }).scale).toBe(
      'linear',
    );
    expect(() => PresentationSchema.parse({ prompt: 'x', unit: 'u', scale: 'linear' })).toThrow();
    expect(() => PresentationSchema.parse({ prompt: 'x', unit: 'u', scale: 'linear', min: 100, max: 0 })).toThrow();
    expect(() => PresentationSchema.parse({ prompt: 'x', unit: 'u', scale: 'log' })).toThrow();
  });

  it('checkConsistency flags a linear answer that is not strictly inside its authored bounds', () => {
    const q = QuestionBankSchema.parse(questions);
    const a = AnswerBankSchema.parse(answers);
    const badQ = structuredClone(q);
    const first = badQ.questions[0];
    if (!first) throw new Error('no questions in the shipped bank');
    first.presentations.metric = {
      prompt: first.presentations.metric.prompt,
      unit: 'u',
      scale: 'linear',
      min: 0,
      max: 1,
    };
    const truth = a.answers.find((x) => x.id === first.id)?.truths.metric.value ?? 0;
    expect(truth).toBeGreaterThan(1); // every shipped answer is well outside [0, 1]
    expect(checkConsistency(badQ, a).join('\n')).toMatch(/not strictly inside its linear ruler/);
  });

  it('scoring bank exposes only the public rules to clients', () => {
    const bank = loadBank();
    expect(bank.rules.maxTotal).toBe(scoring.questionsPerPuzzle * scoring.scoring.maxAccuracy);
  });
});
