import type { ComponentChildren } from 'preact';
import { TIERS } from './legend';

/**
 * Questions and answers about how the game works. The figures follow data/scoring.json (accuracy halves every 0.2
 * of the ruler's width; up to 100 per question) and the rings in domain/placement.ts.
 */
const ENTRIES: { q: string; a: ComponentChildren }[] = [
  {
    q: 'How do I play?',
    a: 'Each day there are five questions with a number for an answer. Move the slider or type a number for your best estimate, then lock it in. Bully shoots: the closer your answer, the nearer the bullseye his arrow lands.',
  },
  {
    q: 'Why is the ruler stretched?',
    a: 'Each step along the ruler multiplies the number by ten, so 10 to 100 takes as much room as 1,000 to 10,000. That keeps each question\u2019s full range of plausible answers on the ruler, whatever its size.',
  },
  {
    q: 'How is my accuracy worked out?',
    a: 'Your score depends on how close your answer lands to the correct one on the ruler, not on the numbers themselves. Every answer gets its own score on a smooth scale \u2014 there\u2019s no grouping, so landing closer always earns more. A perfect answer scores 100; a fifth of the ruler\u2019s width away scores about 50; half the ruler away scores about 18.',
  },
  {
    q: 'What do the rings mean?',
    a: (
      <>
        The ring your arrow lands in shows your accuracy:
        <ul class="faq-rings">
          {TIERS.map((t) => (
            <li key={t.ring}>{t.name}</li>
          ))}
        </ul>
        Only a perfect answer hits the bullseye.
      </>
    ),
  },
  {
    q: 'What if the time runs out?',
    a: 'If you have picked a number, Bully shoots with that. If you have not, it is the biggest miss there is and scores nothing.',
  },
  {
    q: 'Daily or practice?',
    a: 'The daily game has the same five questions for everyone and counts toward your streak. Practice rounds reuse questions from past days, are just for fun and do not count.',
  },
  {
    q: 'Where is my streak saved?',
    a: 'In this browser, on this device. Clearing site data or switching browsers or devices starts a new streak.',
  },
];

/** The FAQ, shown in the settings panel in place of the settings. */
export function Faq() {
  return (
    <div class="faq">
      {ENTRIES.map((e) => (
        <section key={e.q} class="faq-item">
          <h3 class="faq-q">{e.q}</h3>
          <div class="faq-a">{e.a}</div>
        </section>
      ))}
    </div>
  );
}
