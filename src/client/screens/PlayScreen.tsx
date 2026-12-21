import type { ComponentChildren } from 'preact';
import type { Shot } from '../../domain/placement';
import { Card, Progress } from '../components/chrome';
import { Legend } from '../components/legend';
import { ShotScene } from '../components/ShotScene';

export interface PlayScreenProps {
  answered: number;
  total: number;
  /** The shot being revealed, or null while the player is answering. */
  shot: Shot | null;
  /** The arrow for this question has arrived. Kept by App, so the header score can wait for it too. */
  landed: boolean;
  onLand(turn: number): void;
  /** What sits under the picture. `landed` says the arrow has arrived. */
  children(landed: boolean): ComponentChildren;
}

/** A question from start to finish. Bully's picture stays up the whole round; only the part below it changes. */
export function PlayScreen(p: PlayScreenProps) {
  const { landed } = p;
  return (
    <>
      <Progress answered={p.answered} total={p.total} current={p.shot === null} />
      <Card labelledBy="qh" class={p.shot ? 'play revealing' : 'play asking'}>
        <ShotScene turn={p.answered} shot={p.shot} landed={landed} onLand={p.onLand} />
        <Legend hit={landed && p.shot ? p.shot.ring : null} perfect={p.shot?.perfect === true} />
        {p.children(landed)}
      </Card>
    </>
  );
}
