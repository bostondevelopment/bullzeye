import { z } from 'zod';
import { UnitSystemSchema } from './banks';

/** Wire format of the API. Version 1, served under /api/v1. */
export const API_VERSION = 'v1';
export const API_BASE = `/api/${API_VERSION}`;

export const PuzzleModeSchema = z.enum(['daily', 'practice']);
export type PuzzleMode = z.infer<typeof PuzzleModeSchema>;

/** Identifies a puzzle. daily: key is YYYY-MM-DD. practice: key is a seed. */
export const PuzzleRefSchema = z.object({ mode: PuzzleModeSchema, key: z.string().min(1) });
export type PuzzleRef = z.infer<typeof PuzzleRefSchema>;

export const RulerDTOSchema = z.object({ minExp: z.number().int(), maxExp: z.number().int() });

export const PresentationDTOSchema = z.object({
  prompt: z.string(),
  unit: z.string(),
  ruler: RulerDTOSchema,
  fromMetric: z.number().positive().optional(),
});
export type PresentationDTO = z.infer<typeof PresentationDTOSchema>;

export const QuestionDTOSchema = z.object({
  id: z.string(),
  short: z.string(),
  presentations: z.object({ metric: PresentationDTOSchema, us: PresentationDTOSchema.optional() }),
});
export type QuestionDTO = z.infer<typeof QuestionDTOSchema>;

/** GET /api/v1/puzzles/{mode}/{key}. Contains no answers. */
export const PuzzleDTOSchema = z.object({
  ref: PuzzleRefSchema,
  /** Puzzle No. for daily puzzles, null for practice. */
  number: z.number().int().nullable(),
  questions: z.array(QuestionDTOSchema),
});
export type PuzzleDTO = z.infer<typeof PuzzleDTOSchema>;

/** POST /api/v1/puzzles/{mode}/{key}/answers, request body. */
export const GuessRequestSchema = z.object({
  questionId: z.string().min(1),
  guess: z.object({ value: z.number().positive().finite(), system: UnitSystemSchema }),
});
export type GuessRequest = z.infer<typeof GuessRequestSchema>;

export const CrowdDTOSchema = z.object({
  median: z.number().positive(),
  lo: z.number().positive(),
  hi: z.number().positive(),
});
export type CrowdDTO = z.infer<typeof CrowdDTOSchema>;

export const ScoreDTOSchema = z.object({
  accuracy: z.number().int().min(0),
  bonus: z.number().int().min(0),
  total: z.number().int().min(0),
  errorDecades: z.number().min(0),
  crowdErrorDecades: z.number().min(0),
});
export type ScoreDTO = z.infer<typeof ScoreDTOSchema>;

/** Response to POST .../answers. The reveal, in every unit system the question has. */
export const GuessReceiptSchema = z.object({
  ref: PuzzleRefSchema,
  questionId: z.string(),
  guess: z.object({ value: z.number().positive(), system: UnitSystemSchema, clamped: z.boolean() }),
  truth: z.object({ metric: z.number().positive(), us: z.number().positive().optional() }),
  fact: z.object({ metric: z.string(), us: z.string().optional() }),
  crowd: z.object({ metric: CrowdDTOSchema, us: CrowdDTOSchema.optional() }),
  score: ScoreDTOSchema,
});
export type GuessReceipt = z.infer<typeof GuessReceiptSchema>;

/** GET /api/v1/scoring. The public part of the score bank. */
export const ScoringRulesDTOSchema = z.object({
  questionsPerPuzzle: z.number().int().positive(),
  halfLifeDecades: z.number().positive(),
  maxAccuracy: z.number().positive(),
  maxBonus: z.number().min(0),
  maxTotal: z.number().positive(),
  ratings: z.array(z.object({ minTotal: z.number(), label: z.string() })),
  shareSquares: z.array(z.object({ minAccuracy: z.number(), square: z.string() })),
  input: z.object({
    sliderSignificantFigures: z.number().int(),
    typedMaxSignificantFigures: z.number().int(),
    maxGuessOutsideRulerDecades: z.number(),
  }),
});
export type ScoringRulesDTO = z.infer<typeof ScoringRulesDTOSchema>;

/** Every error body. */
export const ErrorBodySchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

export type RulerDTO = z.infer<typeof RulerDTOSchema>;
