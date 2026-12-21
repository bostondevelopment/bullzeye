/** Display system. Metric is the master record; US is an optional variant per question. */
export type Sys = 'metric' | 'us';

/** A US-customary version of a question. Missing `fact` falls back to the metric fact. */
export interface Variant {
  prompt: string; unit: string; truth: number; e0: number; e1: number; fact?: string;
}

export interface Question {
  id: string;
  short: string;
  prompt: string;
  unit: string;
  truth: number;
  e0: number;
  e1: number;
  hard: number;
  fact: string;
  us?: Variant;
}
export interface CrowdResult { median: number; lo: number; hi: number; n?: number }
export interface Result {
  q: Question;        // the question as expressed in `sys`
  base: Question;     // the metric master record
  index: number;      // position in the day's five
  sys: Sys;           // the system the guess was made in
  guess: number;      // in `sys` units
  crowd: CrowdResult;
  e: number; ce: number; acc: number; bonus: number; total: number;
}
export interface Stats { streak: number; best: number; played: number; last: string }
export interface DayRecord { guesses: number[]; sys?: Sys[]; done?: boolean }
export interface Store { stats: Stats; days: Record<string, DayRecord> }
