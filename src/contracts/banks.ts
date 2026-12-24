import { z } from 'zod';

/** The two unit systems. Metric is the master record; US is an optional variant per question. */
export const UnitSystemSchema = z.enum(['metric', 'us']);
export type UnitSystem = z.infer<typeof UnitSystemSchema>;

/**
 * How a question reads in one unit system. Holds no answer.
 * The ruler itself is not stored: for a log presentation it is placed around the truth for each puzzle
 * (see domain/ruler.ts and `span`, its width in decades). A linear presentation instead gives fixed
 * `min`/`max` bounds directly, since there is no magnitude to hide.
 * `scale` defaults to `log` so every presentation already in the bank parses unchanged.
 */
export const PresentationSchema = z
  .object({
    prompt: z.string().min(1),
    unit: z.string().min(1),
    scale: z.enum(['linear', 'log']).default('log'),
    span: z.number().int().min(1).max(6).optional(),
    min: z.number().finite().optional(),
    max: z.number().finite().optional(),
    /** Multiply a metric value by this to get the US value. Only on US presentations. */
    fromMetric: z.number().positive().optional(),
  })
  .superRefine((p, ctx) => {
    if (p.scale === 'log' && p.span === undefined) {
      ctx.addIssue({ code: 'custom', message: 'a log presentation needs span', path: ['span'] });
    }
    if (p.scale === 'linear') {
      if (p.min === undefined || p.max === undefined) {
        ctx.addIssue({ code: 'custom', message: 'a linear presentation needs min and max', path: ['min'] });
      } else if (p.min >= p.max) {
        ctx.addIssue({ code: 'custom', message: 'min must be less than max', path: ['min'] });
      }
    }
  });

/**
 * What a question is about. One per question. The part before the dot is its family: a puzzle takes at most
 * one question per family (see pickVaried), so "geo.mountain" and "geo.river" never share a day. Ids match the topic `ref`s in data/canon/tag.jsonl where one
 * exists; the rest cover hand-written questions that have no canon row. Not sent to the client.
 */
export const CategorySchema = z.enum([
  'animals',
  'arts.art',
  'arts.books',
  'arts.music',
  'awards.emmy',
  'awards.fame',
  'awards.games',
  'awards.grammy',
  'awards.kidschoice',
  'awards.nobel',
  'awards.oscar',
  'awards.spelling',
  'food',
  'games.toys',
  'games.video',
  'geo.building',
  'geo.island',
  'geo.mountain',
  'geo.population',
  'geo.river',
  'howmany',
  'internet.memes',
  'internet.video',
  'internet.web',
  'money',
  'records',
  'science.body',
  'science.physics-chemistry',
  'science.silly',
  'science.space-earth',
  'screen.anime',
  'screen.film',
  'screen.tv',
  'sport.badminton',
  'sport.baseball',
  'sport.bowling',
  'sport.chess',
  'sport.college-basketball',
  'sport.golf',
  'sport.hockey',
  'sport.nba',
  'sport.nfl',
  'sport.olympics',
  'sport.racing',
  'sport.running',
  'sport.skateboarding',
  'sport.soccer',
  'sport.sumo',
  'sport.surfing',
  'sport.tennis',
  'world.history',
  'world.organizations',
]);
export type Category = z.infer<typeof CategorySchema>;

/** data/questions.json: what players see. */
export const QuestionBankSchema = z.object({
  schemaVersion: z.literal(1),
  questions: z.array(
    z.object({
      id: z.string().regex(/^[a-z0-9]+$/),
      short: z.string().min(1),
      category: CategorySchema.optional(),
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

/**
 * data/calendar.json: which questions run on which day. Only ever add days to the end: changing a day that has
 * started changes a puzzle people are playing. `alreadyAsked` is what ran before the calendar began.
 */
export const CalendarSchema = z.object({
  schemaVersion: z.literal(1),
  alreadyAsked: z.array(z.string()),
  days: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.array(z.string())),
});
export type CalendarBank = z.infer<typeof CalendarSchema>;

/** data/scoring.json: the score bank. */
export const ScoringBankSchema = z.object({
  schemaVersion: z.literal(1),
  questionsPerPuzzle: z.number().int().positive(),
  scoring: z.object({
    scoringVersion: z.string(),
    /** Fraction of the ruler's width (0..1) that halves the score. */
    halfLife: z.number().positive(),
    maxAccuracy: z.number().positive(),
    sliderSignificantFigures: z.number().int().min(1),
    typedMaxSignificantFigures: z.number().int().min(1),
    maxGuessOutsideRulerDecades: z.number().min(0),
    /** The truth lands between these fractions of the ruler's width, at a seeded point per puzzle. */
    truthMinFraction: z.number().min(0),
    truthMaxFraction: z.number().max(1),
  }),
  ratings: z.array(z.object({ minTotal: z.number(), label: z.string().min(1) })).min(1),
  shareSquares: z.array(z.object({ minAccuracy: z.number(), square: z.string().min(1) })).min(1),
});
export type ScoringBank = z.infer<typeof ScoringBankSchema>;
