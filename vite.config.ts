import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { apiDevMiddleware } from './scripts/vite-api-plugin.ts';

// The site is served at the root of its own domain, bullzeye.gg, in every environment; before
// the custom domain it lived under /bullzeye/ on github.io, which is why this used to differ on
// CI. public/CNAME is what tells GitHub Pages to keep serving it there.
export default defineConfig({
  base: '/',
  plugins: [preact(), apiDevMiddleware() as Plugin],
  // Interface art and the bird's sprites stay as files rather than base64 in a chunk, so each
  // theme's backdrop is fetched only when that theme is showing, and the bird's 68 poses are
  // fetched only as it needs them instead of arriving in one lump.
  build: {
    assetsInlineLimit: (file: string) =>
      file.includes('/ui/art/') || file.includes('/art/bird9/') || file.includes('/sound/clips/') ? false : undefined,
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
