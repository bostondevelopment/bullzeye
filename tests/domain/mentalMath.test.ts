import { describe, expect, it } from 'vitest';
import { mentalMathProblems, mentalMathReason, REVIEWED } from '../../src/domain/mentalMath';
import { loadBank } from '../../src/server/bank';

const { questions, byId } = loadBank();

describe('mental-arithmetic guard', () => {
  it.each([
    'How many seconds are in one day of 24 hours?',
    'If you got every gift in "The Twelve Days of Christmas" each time it is sung, how many presents would you get?',
    'If 30 kids in a class all shake hands with each other once, how many handshakes is that?',
    'You get 1 cent on day one, then 2, doubling every day. How many dollars do you get on day 30?',
    'How many squares of every size can you find on a chessboard?',
    'A tower is 3 times as tall as a 40 metre tree. How tall is it?',
    'A bus carries 40 people each trip and makes 12 trips. How many people is that in total?',
  ])('flags %s', (prompt) => {
    expect(mentalMathReason(prompt)).toBeDefined();
  });

  it.each([
    'How many teeth does a full set of adult human teeth have?',
    'About how much does a cloud weigh if it is 1 kilometre long, wide and tall, in kilograms?',
    'A heart beats about 80 times a minute. About how many times a minute does it beat in winter?',
    'How many days did it take to build the Empire State Building?',
  ])('passes %s', (prompt) => {
    expect(mentalMathReason(prompt)).toBeUndefined();
  });

  it('finds nothing unreviewed in the shipped bank', () => {
    expect(mentalMathProblems(questions)).toEqual([]);
  });

  it('keeps no review for a question that is gone', () => {
    expect(Object.keys(REVIEWED).filter((id) => !byId.has(id))).toEqual([]);
  });
});
