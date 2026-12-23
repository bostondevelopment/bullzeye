/** The Google tag's queue, if the snippet in index.html has loaded. */
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Fires a GA4 event. A no-op without the Google tag -- an ad blocker, a dev build run offline, or
 * a test under jsdom -- so nothing here needs its own try/catch at the call site.
 */
export function track(name: string, params: Record<string, string | number | boolean> = {}): void {
  window.gtag?.('event', name, params);
}
