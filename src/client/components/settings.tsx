import { useEffect, useRef, useState } from 'preact/hooks';
import type { UnitSystem } from '../../contracts/banks';
import { type Option, Segmented, SYSTEM_OPTIONS } from './chrome';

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

/** The wooden settings button and the panel it opens: game mode, units and day or night. */
export function Settings(props: {
  mode: Mode;
  system: UnitSystem;
  onMode(mode: Mode): void;
  onSystem(system: UnitSystem): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>(savedTheme);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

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
        <div class="sheet-body">
          {/* not a heading: the page's tests and focus rules look for its one h2 */}
          <p id="settings-title" class="sheet-title">
            Settings
          </p>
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
          <div class="sheet-actions">
            <button type="button" class="btn" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
