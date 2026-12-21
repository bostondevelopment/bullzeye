import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// SINGLE=1 inlines JS and CSS into one HTML file for sharing as an artifact.
export default defineConfig({
  plugins: process.env.SINGLE ? [viteSingleFile()] : [],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
