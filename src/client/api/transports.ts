import { api } from '../../server';
import type { Transport } from './gameApi';

/** Builds fetch options. Keeps the body and its header together, and leaves both out for GET. */
export function requestInit(method: 'GET' | 'POST', body: unknown): RequestInit {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  return init;
}

/** Sends requests to the HTTP API on the same origin. Used by `vite` dev. */
export const httpTransport: Transport = (method, path, body) => fetch(path, requestInit(method, body));

/** Runs the same API handler in the page. Used by the static GitHub Pages build. */
export const localTransport: Transport = (method, path, body) =>
  api(new Request(new URL(path, 'http://localhost'), requestInit(method, body)));
