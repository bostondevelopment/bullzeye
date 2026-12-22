/**
 * Whether the game lets him fidget.
 *
 * On by default. `?impatience=0` (or `off`) turns the gestures off for one look, and
 * `localStorage['bullzeye.impatience'] = 'off'` turns them off for good on that device, which is
 * what the lab and the e2e tests use to get a character who stands perfectly still.
 *
 * The lab at `#bully-lab` ignores this entirely, because it drives the controller by hand.
 */
export function impatienceEnabled(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('impatience');
    if (q !== null) return q !== '0' && q !== 'off';
    return window.localStorage.getItem('bullzeye.impatience') !== 'off';
  } catch {
    // A browser with storage walled off still gets the gestures; they need no storage.
    return true;
  }
}

/**
 * Whether the glance is the real head turn rather than the pupil slide.
 *
 * On by default now that the turned-head art is approved. `?glance=pupil` (or
 * `localStorage['bullzeye.glance'] = 'pupil'`) goes back to the pupil slide, which is also what
 * he falls back to on his own if the head art never loads.
 */
export function realGlanceEnabled(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('glance');
    if (q !== null) return q !== 'pupil';
    return window.localStorage.getItem('bullzeye.glance') !== 'pupil';
  } catch {
    // The turn needs no storage, so a browser with storage walled off still gets it.
    return true;
  }
}
