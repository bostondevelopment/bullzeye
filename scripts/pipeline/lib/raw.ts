import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parseCsv, toCsv } from './files.ts';

export interface RawFileRecord {
  id: string;
  sourceId: string;
  url: string;
  retrievedAt: string;
  sha256: string;
  bytes: number;
  httpStatus: number;
  path: string;
}

const MANIFEST_HEADER = ['id', 'sourceId', 'url', 'retrievedAt', 'sha256', 'bytes', 'httpStatus', 'path'] as const;

/** Appends one row to raw/manifest.csv. Never rewrites history: re-fetching adds a new row and a new dated file. */
export async function appendManifest(rawDir: string, rec: RawFileRecord): Promise<void> {
  const manifestPath = join(rawDir, 'manifest.csv');
  const existing = await readFile(manifestPath, 'utf8').catch(() => '');
  const rows = existing ? parseCsv(existing) : [];
  rows.push({
    id: rec.id,
    sourceId: rec.sourceId,
    url: rec.url,
    retrievedAt: rec.retrievedAt,
    sha256: rec.sha256,
    bytes: String(rec.bytes),
    httpStatus: String(rec.httpStatus),
    path: rec.path,
  });
  await mkdir(rawDir, { recursive: true });
  await writeFile(manifestPath, toCsv([...MANIFEST_HEADER], rows), 'utf8');
}

/**
 * Fetches a URL and saves the raw body under raw/<source>/<YYYY-MM-DD>/<name>.<ext>, recording it in the
 * manifest. Returns the path and the parsed body is left to the caller (this module never interprets content).
 */
export async function fetchRaw(opts: {
  rawDir: string;
  sourceId: string;
  url: string;
  name: string;
  ext: string;
  userAgent: string;
  headers?: Record<string, string>;
}): Promise<{ path: string; text: string; status: number }> {
  const res = await fetch(opts.url, {
    headers: { 'User-Agent': opts.userAgent, ...(opts.headers ?? {}) },
  });
  const text = await res.text();
  const today = new Date().toISOString().slice(0, 10);
  const relPath = join(opts.sourceId, today, `${opts.name}.${opts.ext}`);
  const fullPath = join(opts.rawDir, relPath);
  await mkdir(dirname(fullPath), { recursive: true });
  await writeFile(fullPath, text, 'utf8');
  const sha256 = createHash('sha256').update(text).digest('hex');
  await appendManifest(opts.rawDir, {
    id: `${opts.sourceId}-${opts.name}-${today}`,
    sourceId: opts.sourceId,
    url: opts.url,
    retrievedAt: today,
    sha256,
    bytes: Buffer.byteLength(text, 'utf8'),
    httpStatus: res.status,
    path: relPath,
  });
  return { path: relPath, text, status: res.status };
}
