import type { ComponentChildren } from 'preact';
import { TIERS } from './legend';

/**
 * Questions and answers about how the game works. The figures follow data/scoring.json (accuracy halves every 0.2
 * of the ruler's width; up to 100 accuracy and 50 bonus) and the rings in domain/placement.ts.
 */
const ENTRIES: { q: string; a: ComponentChildren }[] = [
  {
    q: 'How do I play?',
    a: 'Each day there are five questions with a number for an answer. Move the slider or type a number for your best estimate, then lock it in. Bully shoots: the closer your guess, the nearer the bullseye his arrow lands.',
  },
  {
    q: 'Why is the ruler stretched?',
    a: 'Each step along the ruler multiplies the number by ten, so 10 to 100 takes as much room as 1,000 to 10,000. That keeps each question\u2019s full range of plausible answers on the ruler, whatever its size.',
  },
  {
    q: 'How is my accuracy worked out?',
    a: 'Your score depends on how close your guess lands to the correct answer on the ruler, not on the numbers themselves. A perfect guess scores 100. Landing a fifth of the ruler\u2019s width away scores about 50; half the ruler away scores about 18.',
  },
  {
    q: 'What is the bonus?',
    a: 'After each guess you see how a crowd of other players guessed. If you are closer than the crowd’s middle guess, you earn a bonus of up to 50 points: the closer you are, the more you get. For now the crowd is simulated.',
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
        Only a perfect guess hits the bullseye.
      </>
    ),
  },
  {
    q: 'Daily or practice?',
    a: 'The daily game has the same five questions for everyone and counts toward your streak. Practice rounds are for fun and do not count.',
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
