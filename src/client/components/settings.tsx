import { useEffect, useRef, useState } from 'preact/hooks';
import type { UnitSystem } from '../../contracts/banks';
import { setSound, soundOn } from '../sound/player';
import { type Option, Segmented, SYSTEM_OPTIONS } from './chrome';
import { Faq } from './faq';

export type Mode = 'daily' | 'practice';
export type ThemeChoice = 'auto' | 'light' | 'dark';

const MODE_OPTIONS: Option<Mode>[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'practice', label: 'Practice' },
];
const THEME_OPTIONS: Option<ThemeChoice>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Day' },
  { value: 'dark', label: 'Night' },
];

const speaker = (mark: string) => (
  <svg class="speaker" viewBox="0 0 24 24" aria-hidden="true">
    <path class="cone" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
    <path d={mark} />
  </svg>
);
const SOUND_OPTIONS: Option<'on' | 'off'>[] = [
  { value: 'on', label: 'On', icon: speaker('M15 9.2a4 4 0 0 1 0 5.6M17.6 6.6a7.6 7.6 0 0 1 0 10.8') },
  { value: 'off', label: 'Off', icon: speaker('M15.5 9.5l5 5M20.5 9.5l-5 5') },
];

const THEME_KEY = 'bullzeye:theme:v1';

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The saved look: Auto follows the system. */
export function savedTheme(): ThemeChoice {
  const v = storage()?.getItem(THEME_KEY);
  return v === 'light' || v === 'dark' ? v : 'auto';
}

/** Applies a look to the page. tokens.css and the scene both read data-theme on the root. */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'auto') delete root.dataset.theme;
  else root.dataset.theme = choice;
}

function saveTheme(choice: ThemeChoice): void {
  try {
    if (choice === 'auto') storage()?.removeItem(THEME_KEY);
    else storage()?.setItem(THEME_KEY, choice);
  } catch {
    // private browsing: the choice lasts for this visit
  }
  applyTheme(choice);
}

/** The wooden settings button and the panel it opens: game mode, units, day or night, sound, and a link to the FAQ. */
export function Settings(props: {
  mode: Mode;
  system: UnitSystem;
  onMode(mode: Mode): void;
  onSystem(system: UnitSystem): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [faq, setFaq] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>(savedTheme);
  const [sound, setSoundShown] = useState(soundOn);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    if (!open) setFaq(false); // it opens on the settings again
  }, [open]);
  // each page starts at its top, with focus on its first control
  useEffect(() => {
    if (open) body.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
    body.current?.scrollTo?.({ top: 0 });
  }, [faq, open]);

  return (
    <>
      <button
        ref={opener}
        type="button"
        class="iconbtn settings"
        aria-label="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      />
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: a click on the backdrop; Escape closes it from the keyboard */}
      <dialog
        ref={dialog}
        class="sheet"
        aria-labelledby="settings-title"
        onClose={() => {
          setOpen(false);
          opener.current?.focus();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) setOpen(false); // a click on the backdrop
        }}
      >
        <div class="sheet-body" ref={body}>
          {/* not a heading: the page's tests and focus rules look for its one h2 */}
          <p id="settings-title" class="sheet-title">
            {faq ? 'How it works' : 'Settings'}
          </p>
          {faq ? (
            <>
              <Faq />
              <div class="sheet-actions">
                <button type="button" class="btn" data-autofocus onClick={() => setFaq(false)}>
                  Back
                </button>
              </div>
            </>
          ) : (
            <>
              <div class="field">
                <span class="field-k">Game</span>
                <Segmented
                  label="Game mode"
                  options={MODE_OPTIONS}
                  value={props.mode}
                  onChange={(m) => {
                    props.onMode(m);
                    setOpen(false);
                  }}
                />
                <p class="field-note">Practice rounds do not count toward your streak.</p>
              </div>
              <div class="field">
                <span class="field-k">Units</span>
                <Segmented label="Units" options={SYSTEM_OPTIONS} value={props.system} onChange={props.onSystem} />
              </div>
              <div class="field">
                <span class="field-k">Look</span>
                <Segmented
                  label="Day or night"
                  options={THEME_OPTIONS}
                  value={theme}
                  onChange={(t) => {
                    setTheme(t);
                    saveTheme(t);
                  }}
                />
              </div>
              <div class="field">
                <span class="field-k">Sound</span>
                <Segmented
                  label="Sound"
                  options={SOUND_OPTIONS}
                  value={sound ? 'on' : 'off'}
                  onChange={(v) => {
                    setSound(v === 'on');
                    setSoundShown(v === 'on');
                  }}
                />
              </div>
              <div class="field">
                <button type="button" class="linkbtn" onClick={() => setFaq(true)}>
                  How it works: scoring, rings and more
                </button>
              </div>
              <div class="sheet-actions">
                <button type="button" class="btn" onClick={() => setOpen(false)}>
                  Done
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
