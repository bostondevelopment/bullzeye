import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { apiDevMiddleware } from './scripts/vite-api-plugin.ts';

// On GitHub Actions the site is served at /bullzeye/ (project Pages site).
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/bullzeye/' : '/',
  plugins: [preact(), apiDevMiddleware() as Plugin],
  // Interface art stays as files, so each theme's backdrop is fetched only when that theme is showing.
  build: { assetsInlineLimit: (file: string) => (file.includes('/ui/art/') ? false : undefined) },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
