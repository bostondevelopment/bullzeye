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

/**
 * A ruler's presented bounds, in real units (not exponents), plus how it maps a value to a position.
 * `log` means `min` and `max` are themselves the real endpoints, e.g. 10 to 100,000 for a five-decade ruler.
 */
export const RulerDTOSchema = z
  .object({ scale: z.enum(['linear', 'log']), min: z.number().finite(), max: z.number().finite() })
  .refine((r) => r.min < r.max, 'ruler min must be less than max')
  .refine((r) => r.scale !== 'log' || r.min > 0, 'a log ruler needs a positive min')
  // A small tolerance: placed log ends are rounded to six decimals, so a six-decade span can come out a hair over.
  .refine((r) => r.scale !== 'log' || Math.log10(r.max / r.min) <= 6 + 1e-6, 'a log ruler must span up to 6 decades');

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
  /** Normalized position error, 0 at the answer's own spot on the ruler. Absent on pre-`normalized-v2` receipts. */
  distance: z.number().min(0).optional(),
  crowdDistance: z.number().min(0).optional(),
  /** Unrounded accuracy, so re-rendering a stored receipt never disagrees with its own rounded score. */
  exactAccuracy: z.number().optional(),
  exactCrowdAccuracy: z.number().optional(),
  scoringVersion: z.string().optional(),
  /** Pre-`normalized-v2` error in log10 decades. Kept only so old stored receipts still parse. */
  errorDecades: z.number().min(0).optional(),
  crowdErrorDecades: z.number().min(0).optional(),
});
export type ScoreDTO = z.infer<typeof ScoreDTOSchema>;

/** Response to POST .../answers. The reveal, in every unit system the question has. */
export const GuessReceiptSchema = z.object({
  ref: PuzzleRefSchema,
  questionId: z.string(),
  /** `outsideRuler`: the guess lies past an end of the ruler. It is scored as typed, not moved onto the ruler. */
  guess: z.object({ value: z.number().positive(), system: UnitSystemSchema, outsideRuler: z.boolean() }),
  truth: z.object({ metric: z.number().positive(), us: z.number().positive().optional() }),
  fact: z.object({ metric: z.string(), us: z.string().optional() }),
  crowd: z.object({ metric: CrowdDTOSchema, us: CrowdDTOSchema.optional() }),
  score: ScoreDTOSchema,
});
export type GuessReceipt = z.infer<typeof GuessReceiptSchema>;

/** GET /api/v1/scoring. The public part of the score bank. */
export const ScoringRulesDTOSchema = z.object({
  questionsPerPuzzle: z.number().int().positive(),
  /** Fraction of the ruler's width (0..1) that halves the score. Not decades: scale-independent. */
  halfLife: z.number().positive(),
  maxAccuracy: z.number().positive(),
  maxBonus: z.number().min(0),
  maxTotal: z.number().positive(),
  scoringVersion: z.string(),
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
