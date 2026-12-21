import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// SINGLE=1 inlines JS and CSS into one HTML file for sharing as an artifact.
// On GitHub Actions the site is served at /bullzeye/ (project Pages site).
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/bullzeye/' : '/',
  plugins: process.env.SINGLE ? [viteSingleFile()] : [],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
