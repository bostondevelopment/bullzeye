import { z } from 'zod';

/** The two unit systems. Metric is the master record; US is an optional variant per question. */
export const UnitSystemSchema = z.enum(['metric', 'us']);
export type UnitSystem = z.infer<typeof UnitSystemSchema>;

/** Ruler spans 10^minExp to 10^maxExp. Whole decades, at most six. */
export const RulerSchema = z
  .object({ minExp: z.number().int(), maxExp: z.number().int() })
  .refine((r) => r.minExp < r.maxExp && r.maxExp - r.minExp <= 6, 'ruler must span 1 to 6 whole decades');

/** How a question reads in one unit system. Holds no answer. */
export const PresentationSchema = z.object({
  prompt: z.string().min(1),
  unit: z.string().min(1),
  ruler: RulerSchema,
  /** Multiply a metric value by this to get the US value. Only on US presentations. */
  fromMetric: z.number().positive().optional(),
});

/** data/questions.json: what players see. */
export const QuestionBankSchema = z.object({
  schemaVersion: z.literal(1),
  questions: z.array(
    z.object({
      id: z.string().regex(/^[a-z0-9]+$/),
      short: z.string().min(1),
      /** Crowd drift and spread factor, 0 to 1. */
      hard: z.number().min(0).max(1),
      presentations: z.object({ metric: PresentationSchema, us: PresentationSchema.optional() }),
    }),
  ),
});
export type QuestionBank = z.infer<typeof QuestionBankSchema>;

const TruthSchema = z.object({ value: z.number().positive().finite(), fact: z.string().min(1) });

/** data/answers.json: the answer key. Never sent to the client before a guess is scored. */
export const AnswerBankSchema = z.object({
  schemaVersion: z.literal(1),
  answers: z.array(
    z.object({
      id: z.string(),
      truths: z.object({ metric: TruthSchema, us: TruthSchema.optional() }),
    }),
  ),
});
export type AnswerBank = z.infer<typeof AnswerBankSchema>;

/** data/scoring.json: the score bank. Rules and the crowd model. */
export const ScoringBankSchema = z.object({
  schemaVersion: z.literal(1),
  questionsPerPuzzle: z.number().int().positive(),
  scoring: z.object({
    halfLifeDecades: z.number().positive(),
    maxAccuracy: z.number().positive(),
    maxBonus: z.number().min(0),
    sliderSignificantFigures: z.number().int().min(1),
    typedMaxSignificantFigures: z.number().int().min(1),
    maxGuessOutsideRulerDecades: z.number().min(0),
  }),
  ratings: z.array(z.object({ minTotal: z.number(), label: z.string().min(1) })).min(1),
  shareSquares: z.array(z.object({ minAccuracy: z.number(), square: z.string().min(1) })).min(1),
  crowdModel: z.object({
    biasBase: z.number().min(0),
    biasPerHard: z.number().min(0),
    spreadBase: z.number().positive(),
    spreadPerHard: z.number().min(0),
  }),
});
export type ScoringBank = z.infer<typeof ScoringBankSchema>;
