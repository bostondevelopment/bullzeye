import type { ComponentChildren } from 'preact';
import type { Shot } from '../../domain/placement';
import { Progress } from '../components/chrome';
import { Legend } from '../components/legend';
import { type SceneClock, ShotScene } from '../components/ShotScene';

export interface PlayScreenProps {
  answered: number;
  total: number;
  /** The shot being revealed, or null while the player is answering. */
  shot: Shot | null;
  /** The arrow for this question has arrived. Kept by App, so the header score can wait for it too. */
  landed: boolean;
  onLand(turn: number): void;
  /** What goes in the panel under the scene. `landed` says the arrow has arrived. */
  children(landed: boolean): ComponentChildren;
  /** The answer clock, read fresh each frame, for Bully to grow restless against. Omitted, he just idles. */
  clock?: (() => SceneClock) | undefined;
}

/**
 * A question from start to finish: the world (Bully, his target and the legend) above, and one panel below that holds the
 * question and then its result. The world stays up the whole round and keeps its size; only the panel's content changes.
 */
export function PlayScreen(p: PlayScreenProps) {
  const { landed } = p;
  return (
    <section class={p.shot ? 'play revealing' : 'play asking'} aria-labelledby="qh">
      <div class="arena">
        <ShotScene turn={p.answered} shot={p.shot} landed={landed} onLand={p.onLand} clock={p.clock} />
        <Legend hit={landed && p.shot ? p.shot.ring : null} perfect={p.shot?.perfect === true} />
      </div>
      <div class="panel-zone">
        <div class="panel card">
          {p.total > 0 && <Progress answered={p.answered} total={p.total} current={p.shot === null} />}
          {p.children(landed)}
        </div>
      </div>
    </section>
  );
}
