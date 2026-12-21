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
}
export interface CrowdResult { median: number; lo: number; hi: number; n?: number }
export interface Result {
  q: Question; guess: number; crowd: CrowdResult;
  e: number; ce: number; acc: number; bonus: number; total: number;
}
export interface Stats { streak: number; best: number; played: number; last: string }
export interface DayRecord { guesses: number[]; done?: boolean }
export interface Store { stats: Stats; days: Record<string, DayRecord> }
