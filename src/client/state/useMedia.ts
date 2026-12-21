import { useEffect, useState } from 'preact/hooks';
import type { Theme } from '../shot/rigData';

const query = (q: string) => (typeof matchMedia === 'function' ? matchMedia(q) : null);

/** Follows a media query. */
export function useMedia(q: string): boolean {
  const [on, setOn] = useState(() => query(q)?.matches ?? false);
  useEffect(() => {
    const m = query(q);
    if (!m) return;
    const update = () => setOn(m.matches);
    update();
    m.addEventListener('change', update);
    return () => m.removeEventListener('change', update);
  }, [q]);
  return on;
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');

/** Day or night, by the same rule as tokens.css: data-theme on the root wins, then the system setting. */
export function useTheme(): Theme {
  const systemDark = useMedia('(prefers-color-scheme: dark)');
  const [forced, setForced] = useState(() => document.documentElement.dataset.theme);
  useEffect(() => {
    const root = document.documentElement;
    const watch = new MutationObserver(() => setForced(root.dataset.theme));
    watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => watch.disconnect();
  }, []);
  const dark = forced ? forced === 'dark' : systemDark;
  return dark ? 'night' : 'day';
}
