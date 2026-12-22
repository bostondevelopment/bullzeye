import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { apiDevMiddleware } from './scripts/vite-api-plugin.ts';

// On GitHub Actions the site is served at /bullzeye/ (project Pages site).
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/bullzeye/' : '/',
  plugins: [preact(), apiDevMiddleware() as Plugin],
  // Interface art and the bird's sprites stay as files rather than base64 in a chunk, so each
  // theme's backdrop is fetched only when that theme is showing, and the bird's 68 poses are
  // fetched only as it needs them instead of arriving in one lump.
  build: {
    assetsInlineLimit: (file: string) =>
      file.includes('/ui/art/') || file.includes('/art/bird9/') ? false : undefined,
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
