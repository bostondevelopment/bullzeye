import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Shot } from '../../domain/placement';
import { Card, StatusBar } from '../components/chrome';
import { ShotScene } from '../components/ShotScene';

export interface PlayScreenProps {
  answered: number;
  total: number;
  score: number;
  /** The shot being revealed and its points, or null while the player is answering. */
  reveal: { shot: Shot; points: number } | null;
  /** What sits under the picture. `landed` says the arrow has arrived. */
  children(landed: boolean): ComponentChildren;
}

/** A question from start to finish. Bully's picture stays up the whole round; only the part below it changes. */
export function PlayScreen(p: PlayScreenProps) {
  const [landedAt, setLandedAt] = useState(0);
  const landed = p.reveal !== null && landedAt === p.answered;
  return (
    <>
      <StatusBar
        answered={p.answered}
        total={p.total}
        current={p.reveal === null}
        score={p.reveal && !landed ? p.score - p.reveal.points : p.score}
      />
      <Card labelledBy="qh">
        <ShotScene turn={p.answered} shot={p.reveal?.shot ?? null} landed={landed} onLand={setLandedAt} />
        {p.children(landed)}
      </Card>
    </>
  );
}
