import { useEffect } from 'preact/hooks';
import type { Ring } from '../../domain/placement';

/** The legend's art. On a phone the legend is hidden while answering, so its images are fetched ahead of the shot. */
const ART = Object.values(
  import.meta.glob<string>(['../ui/art/ui_medal_*.webp', '../ui/art/ui_tray.webp'], {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);
let warmed = false;
function warm() {
  if (warmed) return;
  warmed = true;
  for (const url of ART) new Image().src = url;
}

/** The accuracy each painted ring needs, highest first. Matches BANDS in domain/placement.ts. */
export const TIERS: { ring: Ring; label: string; name: string }[] = [
  { ring: 'gold', label: '90+', name: 'Gold ring, 90 to 100 accuracy' },
  { ring: 'red', label: '80+', name: 'Red ring, 80 to 89' },
  { ring: 'blue', label: '50+', name: 'Light blue ring, 50 to 79' },
  { ring: 'navy', label: '20+', name: 'Navy ring, 20 to 49' },
  { ring: 'white', label: '10+', name: 'White ring, 10 to 19' },
  { ring: 'off', label: 'Miss', name: 'Off the target, under 10' },
];

/**
 * The wooden accuracy legend. Once the arrow lands, the ring it hit lights up in gold.
 * `hit` is null while the player answers or the arrow is still in the air.
 */
export function Legend(props: { hit: Ring | null; perfect?: boolean }) {
  useEffect(warm, []);
  return (
    <ol class="legend-tray" aria-label="Accuracy rings">
      {TIERS.map((t) => {
        const on = props.hit === t.ring;
        return (
          <li
            key={t.ring}
            class={on ? `tier on${props.perfect ? ' perfect' : ''}` : 'tier'}
            data-ring={t.ring}
            aria-current={on ? 'true' : undefined}
          >
            <i class="medal" aria-hidden="true" />
            <span class="tl-k" aria-hidden="true">
              {t.label}
            </span>
            <span class="vh">
              {t.name}
              {on ? ', your arrow' : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
