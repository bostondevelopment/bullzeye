/**
 * Whether the page has asked for the old V7 bird instead of the one the game ships.
 *
 * The V9 bird is the bird: no flag turns it on. This switch exists only so the two can be put
 * side by side in the same scene -- `?bird=v7` draws the five-picture strip the game shipped
 * before -- and so there is something to fall back to if the new art ever has to be pulled.
 *
 * Its own file, with no imports, so asking the question costs nothing: `birdRig` can check it on
 * every page load without dragging the calibration table and the state machine along with it.
 */

export function v7Requested(): boolean {
  if (typeof location === 'undefined') return false;
  return new URLSearchParams(location.search).get('bird') === 'v7';
}
