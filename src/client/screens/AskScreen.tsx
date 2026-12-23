import { useEffect, useRef, useState } from 'preact/hooks';
import type { PresentationDTO, QuestionDTO } from '../../contracts/api';
import { fmt, parseNum, sig3, words } from '../../domain/format';
import { toPosition } from '../../domain/scale';
import { Button } from '../components/chrome';
import { AskRuler } from '../components/ruler';

export interface AskScreenProps {
  question: QuestionDTO;
  presentation: PresentationDTO;
  index: number;
  total: number;
  /** `null` until the player picks a number. */
  estimate: number | null;
  notice: string | null;
  submitting: boolean;
  /** The countdown has run out. Whatever is on screen goes in as it stands, even if that is no answer. */
  expired: boolean;
  onSlider(position: number): void;
  onTyped(value: number): void;
  onLock(): void;
  onTimeUp(): void;
}

/** The question and its controls, under the picture. */
export function AskScreen(p: AskScreenProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const position = p.estimate === null ? null : Math.max(0, Math.min(1, toPosition(p.estimate, p.presentation.ruler)));

  const commitTyped = (): boolean => {
    if (!text.trim()) return true;
    const n = parseNum(text, p.presentation.unit);
    if (n === null) {
      setError('Enter a number such as 1200, 1.2k or 3.5 million.');
      return false;
    }
    setError(null);
    p.onTyped(n);
    return true;
  };

  /**
   * Out of time: Bully looses the arrow on whatever the player has. A number half typed into the box
   * counts if it reads as a number, and is ignored if it does not, which leaves the last guess the
   * player actually made -- the slider's, or the last one they committed -- or no answer, which scores
   * nothing, if they never made one. Locking is guarded against
   * being asked twice, so a click that lands on the same moment as the deadline still fires one shot.
   */
  const shotTaken = useRef(false);
  useEffect(() => {
    if (!p.expired || shotTaken.current) return;
    shotTaken.current = true;
    commitTyped();
    p.onTimeUp();
  });

  return (
    <div class="ask-grid">
      <div class="q">
        <p class="eyebrow">
          Question {p.index + 1} of {p.total}
        </p>
        <h2 id="qh" tabIndex={-1}>
          {p.presentation.prompt}
        </h2>
      </div>
      <div class="guess">
        <div class="readout">
          <output aria-live="polite" class={p.estimate === null ? 'unset' : undefined}>
            {p.estimate === null ? '\u2014' : fmt(sig3(p.estimate))}
          </output>
          <span class="unit">{p.presentation.unit}</span>
        </div>
        <p class="words">{p.estimate === null ? 'Drag the handle or type a number' : words(p.estimate)}</p>
      </div>
      <div class="rulerbox">
        <AskRuler
          ruler={p.presentation.ruler}
          position={position}
          label={`Your estimate in ${p.presentation.unit}`}
          onChange={(position) => {
            setText('');
            setError(null);
            p.onSlider(position);
          }}
        />
      </div>
      <div class="entry">
        <label for="typed">Or type a number</label>
        <div class="entryrow">
          <input
            id="typed"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="e.g. 1,200"
            value={text}
            onInput={(e) => setText((e.currentTarget as HTMLInputElement).value)}
            onChange={commitTyped}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (commitTyped()) p.onLock();
              }
            }}
          />
          <Button
            id="lock"
            disabled={p.submitting || (p.estimate === null && !text.trim())}
            onClick={() => {
              if (commitTyped()) p.onLock();
            }}
          >
            {p.submitting ? 'Locking…' : 'Lock in answer'}
          </Button>
        </div>
        <p class="msg" role="status">
          {error ?? p.notice ?? ''}
        </p>
      </div>
    </div>
  );
}
