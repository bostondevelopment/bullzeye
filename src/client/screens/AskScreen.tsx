import { useState } from 'preact/hooks';
import type { PresentationDTO, QuestionDTO } from '../../contracts/api';
import { sig3 } from '../../domain/crowd';
import { fmt, parseNum, rulerPosition, words } from '../../domain/format';
import { Button, Card, StatusBar } from '../components/chrome';
import { AskRuler } from '../components/ruler';

export interface AskScreenProps {
  question: QuestionDTO;
  presentation: PresentationDTO;
  index: number;
  total: number;
  score: number;
  estimate: number;
  notice: string | null;
  submitting: boolean;
  onSlider(position: number): void;
  onTyped(value: number): void;
  onLock(): void;
}

export function AskScreen(p: AskScreenProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { minExp, maxExp } = p.presentation.ruler;
  const position = rulerPosition(p.estimate, minExp, maxExp);

  const commitTyped = (): boolean => {
    if (!text.trim()) return true;
    const n = parseNum(text);
    if (n === null) {
      setError('Enter a number such as 1200, 1.2k or 3.5m.');
      return false;
    }
    setError(null);
    p.onTyped(n);
    return true;
  };

  return (
    <>
      <StatusBar answered={p.index} total={p.total} current score={p.score} />
      <Card labelledBy="qh">
        <p class="eyebrow">
          Question {p.index + 1} of {p.total}
        </p>
        <h2 id="qh" tabIndex={-1}>
          {p.presentation.prompt}
        </h2>
        <div class="readout">
          <output aria-live="polite">{fmt(sig3(p.estimate))}</output>
          <span class="unit">{p.presentation.unit}</span>
        </div>
        <p class="words">{words(p.estimate)}</p>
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
        <div class="entry">
          <label for="typed">Or type a number</label>
          <div class="entryrow">
            <input
              id="typed"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="1200 or 1.2k"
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
              disabled={p.submitting}
              onClick={() => {
                if (commitTyped()) p.onLock();
              }}
            >
              {p.submitting ? 'Locking…' : 'Lock in guess'}
            </Button>
          </div>
          <p class="msg" role="status">
            {error ?? p.notice ?? ''}
          </p>
        </div>
      </Card>
    </>
  );
}
