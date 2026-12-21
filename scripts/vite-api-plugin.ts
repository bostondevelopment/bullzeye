import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';

type ApiModule = { api: (request: Request) => Promise<Response> };

/**
 * Serves /api in `vite` dev from src/server. The server module is loaded through Vite on every
 * request, so edits to server code and to data/*.json apply on the next call. No restart needed.
 */
export function apiDevMiddleware(): Plugin {
  return {
    name: 'bullzeye:api-dev',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api', async (req: IncomingMessage, res: ServerResponse, next) => {
        try {
          const mod = (await server.ssrLoadModule('/src/server/index.ts')) as ApiModule;
          const response = await mod.api(await toRequest(req));
          await sendResponse(res, response);
        } catch (err) {
          server.config.logger.error(`[api] ${String(err)}`);
          if (res.headersSent) return next(err);
          const body = JSON.stringify({ error: { code: 'dev_server_error', message: String(err) } });
          res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
          res.end(body);
        }
      });
    },
  };
}

async function toRequest(req: IncomingMessage): Promise<Request> {
  const url = new URL(
    (req as IncomingMessage & { originalUrl?: string }).originalUrl ?? req.url ?? '/',
    'http://localhost',
  );
  const method = req.method ?? 'GET';
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  const init: RequestInit = { method, headers };
  if (method !== 'GET' && method !== 'HEAD') init.body = new Uint8Array(await readBody(req));
  return new Request(url, init);
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function sendResponse(res: ServerResponse, response: Response): Promise<void> {
  const headers: Record<string, string> = {};
  response.headers.forEach((v, k) => {
    headers[k] = v;
  });
  res.writeHead(response.status, headers);
  res.end(Buffer.from(await response.arrayBuffer()));
}
