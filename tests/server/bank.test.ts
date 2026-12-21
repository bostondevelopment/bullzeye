import { describe, expect, it } from 'vitest';
import answers from '../../data/answers.json';
import questions from '../../data/questions.json';
import scoring from '../../data/scoring.json';
import { AnswerBankSchema, QuestionBankSchema } from '../../src/contracts/banks';
import { checkConsistency, loadBank } from '../../src/server/bank';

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

  it('catches a truth outside the ruler', () => {
    const q = QuestionBankSchema.parse(questions);
    const a = AnswerBankSchema.parse(answers);
    const bad = structuredClone(a);
    const burj = bad.answers.find((x) => x.id === 'burj');
    if (burj) burj.truths.metric.value = 1e9;
    expect(checkConsistency(q, bad).join('\n')).toMatch(/truth outside ruler/);
  });

  it('catches a US truth that disagrees with the metric truth', () => {
    const q = QuestionBankSchema.parse(questions);
    const a = AnswerBankSchema.parse(answers);
    const bad = structuredClone(a);
    const burj = bad.answers.find((x) => x.id === 'burj');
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

  it('scoring bank exposes only the public rules to clients', () => {
    const bank = loadBank();
    expect(Object.keys(bank.rules)).not.toContain('crowdModel');
    expect(bank.rules.maxTotal).toBe(
      scoring.questionsPerPuzzle * (scoring.scoring.maxAccuracy + scoring.scoring.maxBonus),
    );
  });
});
