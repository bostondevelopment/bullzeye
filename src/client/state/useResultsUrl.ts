import { useEffect, useRef } from 'preact/hooks';
import type { PuzzleMode } from '../../contracts/api';
import type { Phase } from './reducer';

/** Today's daily results. Everything else, practice included, is at the bare address. */
export const RESULTS_HASH = '#results';

export type UrlChange = { how: 'push' | 'replace'; hash: string } | null;

/**
 * What the address needs to become for what is on screen, or null to leave it.
 *
 * The first screen a visit settles on corrects the address in place, so Back still leaves the site. After
 * that, going in or out of the results is a step in the history. A load, or one that failed, changes
 * nothing: where it was heading is still in the address, so a reload tries again.
 */
export function urlChangeFor(phase: Phase, mode: PuzzleMode, hash: string, settled: boolean): UrlChange {
  if (phase === 'loading' || phase === 'error') return null;
  const onResults = phase === 'done' && mode === 'daily';
  if (onResults === (hash === RESULTS_HASH)) return null;
  return { how: settled ? 'push' : 'replace', hash: onResults ? RESULTS_HASH : '' };
}

const go = (change: NonNullable<UrlChange>) => {
  const url = `${location.pathname}${location.search}${change.hash}`;
  if (change.how === 'push') history.pushState(null, '', url);
  else history.replaceState(null, '', url);
};

export interface ResultsUrlOptions {
  phase: Phase;
  mode: PuzzleMode;
  finishedToday(): boolean;
  /** The address now asks for the results, and today's are in. */
  onResults(): void;
  /** Back or Forward left the results for the bare address. */
  onLeave(): void;
}

/** Keeps the address and the results screen in step, both ways. */
export function useResultsUrl(o: ResultsUrlOptions): void {
  const latest = useRef(o);
  latest.current = o;

  const settled = useRef(false);
  useEffect(() => {
    const change = urlChangeFor(o.phase, o.mode, location.hash, settled.current);
    if (o.phase !== 'loading') settled.current = true;
    if (!change) return;
    go(change);
    // A new page starts at its top; the round and its results scroll separately.
    if (change.how === 'push') window.scrollTo(0, 0);
  }, [o.phase, o.mode]);

  // Back, Forward, and an address typed or followed within the page all arrive as popstate.
  useEffect(() => {
    const onPop = () => {
      const { phase, mode, finishedToday, onResults, onLeave } = latest.current;
      const daily = mode === 'daily';
      if (location.hash === RESULTS_HASH) {
        if (phase === 'done' && daily) return;
        if (finishedToday()) onResults();
        else go({ how: 'replace', hash: '' });
      } else if (daily && (phase === 'done' || phase === 'loading')) onLeave();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}
