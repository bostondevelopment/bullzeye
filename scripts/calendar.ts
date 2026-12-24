/**
 * Reports how many days of fresh questions are scheduled, and warns when fewer than 30 are left.
 * With --extend, first schedules every question it can onto the end of data/calendar.json.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { daysLeft, extendCalendar, unscheduled } from '../src/domain/calendar';
import { dayKey } from '../src/domain/dates';
import { loadBank } from '../src/server/bank';

const LOW_DAYS = 30;
const FILE = new URL('../data/calendar.json', import.meta.url);
const bank = loadBank();
const today = dayKey(0);
let calendar = bank.calendar;

if (process.argv.includes('--extend')) {
  const added = extendCalendar(calendar, bank.questions, today, bank.scoring.questionsPerPuzzle);
  calendar = { ...calendar, days: { ...calendar.days, ...added } };
  const file = JSON.parse(readFileSync(FILE, 'utf8'));
  writeFileSync(FILE, `${format({ ...file, days: calendar.days })}\n`);
  console.log(`Added ${Object.keys(added).length} days.`);
}

const left = daysLeft(calendar, today);
const last = Object.keys(calendar.days).sort().at(-1);
const waiting = unscheduled(calendar, bank.questions).length;
console.log(`${left} days of fresh questions after today (${today}). The last is ${last}.`);
console.log(`${waiting} questions are not scheduled yet.`);
if (left < LOW_DAYS) {
  const message = `Only ${left} days of fresh daily questions are left. Add questions, then run npm run calendar:extend.`;
  console.log(process.env.GITHUB_ACTIONS ? `::warning::${message}` : `WARNING: ${message}`);
}

/** One line per day, so a diff shows exactly which days were added. */
function format(file: { schemaVersion: number; alreadyAsked: string[]; days: typeof calendar.days }): string {
  const list = (ids: readonly string[]) => `[${ids.map((id) => JSON.stringify(id)).join(', ')}]`;
  const days = Object.entries(file.days).map(([day, ids]) => `    "${day}": ${list(ids)}`);
  const asked = file.alreadyAsked.map((id) => `    ${JSON.stringify(id)}`);
  return `{\n  "schemaVersion": ${file.schemaVersion},\n  "alreadyAsked": [\n${asked.join(',\n')}\n  ],\n  "days": {\n${days.join(',\n')}\n  }\n}`;
}
