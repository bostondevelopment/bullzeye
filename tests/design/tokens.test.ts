import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Design rule: colours live in tokens.css only. Components and other styles use var(--token). */
const STYLES = join(process.cwd(), 'src', 'styles');
const TOKENS = join(STYLES, 'tokens.css');

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? cssFiles(p) : name.endsWith('.css') ? [p] : [];
  });
}

describe('design tokens', () => {
  const files = cssFiles(STYLES).filter((f) => f !== TOKENS);

  it('has no raw hex colours outside tokens.css', () => {
    const offenders: string[] = [];
    for (const f of files) {
      const hex = readFileSync(f, 'utf8').match(/#[0-9a-fA-F]{3,8}\b/g);
      if (hex) offenders.push(`${relative(process.cwd(), f)}: ${hex.join(', ')}`);
    }
    expect(offenders).toEqual([]);
  });

  it('defines the light and dark palettes in tokens.css', () => {
    const css = readFileSync(TOKENS, 'utf8');
    for (const token of ['--paper', '--surface', '--ink', '--muted', '--rule', '--you', '--accent']) {
      expect(css, token).toContain(token);
    }
    expect(css).toMatch(/prefers-color-scheme: dark|data-theme="dark"/);
  });
});
