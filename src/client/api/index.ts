import { createGameApi, type GameApi } from './gameApi';
import { httpTransport, localTransport } from './transports';

/** VITE_API_MODE=http talks to the API over HTTP (dev). Anything else runs the API in the page (static build). */
export function createAppApi(mode: string | undefined = import.meta.env.VITE_API_MODE): GameApi {
  return createGameApi(mode === 'http' ? httpTransport : localTransport);
}
