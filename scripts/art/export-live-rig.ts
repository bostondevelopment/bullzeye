/**
 * Photographs the live rig and packs the artist reference ZIP.
 *
 * The artist needs to see Bully exactly as the game assembles him, so every composite here is drawn
 * by the production rig on the `#live-export` route rather than mocked up in an editor. The original
 * masters travel as untouched bytes beside those renders, so nothing an artist measures has been
 * through a second encoder. Run it from the repo root:
 *
 *   npx tsx scripts/art/export-live-rig.ts
 *
 * It builds into a scratch folder so the shared dist/ is never touched, and serves that build on its
 * own port so it cannot collide with a dev server somebody else has running.
 */

import { execFileSync, spawn } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { chromium, type Page } from 'playwright';

const ROOT = process.cwd();
const SCRATCH = process.env.EXPORT_SCRATCH ?? '/private/tmp/claude-501/s/372253307547/scratchpad/export';
const SITE = join(SCRATCH, 'site');
const STAGE = join(SCRATCH, 'bully_live_rig_reference');
const ZIP_DIR = join(ROOT, 'docs/live_rig_reference');
const ZIP = join(ZIP_DIR, 'bully_live_rig_reference.zip');
const PORT = 4219;
const BASE = `http://localhost:${PORT}/`;
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const THEME_KEY = 'bullzeye:theme:v1';

const PANELS = [
  'idle_full_character',
  'idle_head_open',
  'idle_head_blink',
  'idle_head_look_toward_viewer',
  'idle_lower_body',
];

const MASTERS = [
  'head',
  'hat',
  'horn_near',
  'horn_far',
  'feather',
  'leg_front',
  'leg_back',
  'hem',
  'torso',
  'tail',
  'quiver',
  'arm_upper',
  'arm_fore',
  'paw_grip',
  'paw_relaxed',
  'bow_riser',
  'bow_limb_upper',
  'bow_limb_lower',
];

/** Written by someone else straight into the staging folder; this script only lists them. */
const DOCS = ['README.md', 'geometry/rig_geometry.md', 'gaps/artist_gap_list.md'];

type PanelBox = {
  name: string;
  canvas: string;
  viewBox: number[];
  pixels: [number, number];
  markers: Record<string, [number, number]>;
  note: string;
};

const DENSITY_NOTE =
  "5 physical pixels per stage unit. That is exactly native for the structural parts drawn at the rig's 0.35 scale: head, hat, both horns, feather, both legs, tail and the mouth_flat/smirk/press overlays. The hem (5.18), torso (5.68) and quiver (5.95) are denser masters and come out downsampled by up to 16%. The eye and brow overlays (3.36 px/unit native) and face_mouth_smile (3.04) are LESS dense than the composite and are upsampled about 1.49x and 1.65x respectively; they look softer in the assembled renders than they are. Every individual master in art/ is supplied as untouched original bytes at its true resolution, so judge overlay sharpness from those, not from the composites.";

/** Rig scale of each source file, so a master's own density can be stated beside it. */
function scaleByFile(): Map<string, number> {
  const rig = JSON.parse(readFileSync(join(ROOT, 'src/client/shot/rig.json'), 'utf8')) as {
    parts: Record<string, { file: string; scale: number }>;
  };
  const out = new Map<string, number>();
  for (const part of Object.values(rig.parts)) if (!out.has(part.file)) out.set(part.file, part.scale);
  return out;
}

/** Native px per stage unit of a master, for files that live under art/ and appear in the rig. */
function nativeDensity(rel: string, scales: Map<string, number>): { nativePxPerUnit?: number } {
  if (!rel.startsWith('art/src/client/shot/art/')) return {};
  const scale = scales.get(rel.split('/').pop() ?? '');
  return scale ? { nativePxPerUnit: Math.round((1.75 / scale) * 1000) / 1000 } : {};
}

type Kind = 'original-master' | 'assembled-render' | 'screenshot' | 'geometry' | 'doc';

const sh = (cmd: string, args: string[], cwd = ROOT) =>
  execFileSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 26 }).trim();

/** Starts the preview server and waits until it answers, so the browser never races it. */
async function startPreview() {
  const child = spawn(
    'npx',
    ['vite', 'preview', '--outDir', SITE, '--port', String(PORT), '--strictPort', '--bypass-lock'],
    {
      cwd: ROOT,
      stdio: 'ignore',
    },
  );
  for (let i = 0; i < 60; i++) {
    if (
      await fetch(BASE).then(
        (r) => r.ok,
        () => false,
      )
    )
      return child;
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error('vite preview never answered');
}

/** Pixel size and alpha of every image, read with PIL so no npm dependency is added for it. */
function probeImages(
  paths: string[],
): Record<string, { width: number; height: number; hasAlpha: boolean; transparent: boolean }> {
  const script = `
import json, sys
from PIL import Image
out = {}
for p in sys.argv[1:]:
    im = Image.open(p)
    w, h = im.size
    alpha = im.mode in ('RGBA', 'LA', 'PA') or 'transparency' in im.info
    transparent = False
    if alpha:
        a = im.convert('RGBA').getchannel('A')
        transparent = a.getextrema()[0] < 255
    out[p] = {'width': w, 'height': h, 'hasAlpha': alpha, 'transparent': transparent}
print(json.dumps(out))`;
  return JSON.parse(sh('python3', ['-I', '-c', script, ...paths]));
}

const sha = (p: string) => sh('shasum', ['-a', '256', p]).split(/\s+/)[0];

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}

async function capturePanels(page: Page, theme: string, shoot: boolean): Promise<PanelBox[]> {
  await page.goto(`${BASE}?theme=${theme}#live-export`);
  await page.waitForFunction(() => (window as unknown as { __exportReady?: boolean }).__exportReady === true, null, {
    timeout: 30000,
  });
  const boxes = await page.evaluate(() => (window as unknown as { __panelBoxes: PanelBox[] }).__panelBoxes);
  if (!shoot) return boxes;
  for (const name of PANELS) {
    await page
      .locator(`[data-export="${name}"]`)
      .screenshot({ path: join(STAGE, 'assembled', `${name}.png`), omitBackground: true });
    console.log(`  assembled/${name}.png`);
  }
  return boxes;
}

/** The real game, with the saved look set before the page loads, exactly as the settings panel stores it. */
async function baseline(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  name: string,
  theme: 'light' | 'dark',
  size: { width: number; height: number },
) {
  const context = await browser.newContext({ viewport: size, colorScheme: theme });
  await context.addInitScript(([k, v]) => localStorage.setItem(k as string, v as string), [THEME_KEY, theme]);
  const page = await context.newPage();
  await page.route(FONTS, (route) => route.abort());
  await page.goto(BASE);
  await page.locator('svg.scene').first().waitFor();
  await page.locator('.shot[data-art="ready"]').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(STAGE, 'screenshots', `${name}.png`) });
  console.log(`  screenshots/${name}.png`);
  await context.close();
}

async function main() {
  console.log('building');
  sh('npx', ['vite', 'build', '--outDir', SITE, '--emptyOutDir']);
  // Only what this script writes is cleared: the hand-written documents share this folder and must survive a re-run.
  for (const d of ['art', 'assembled', 'screenshots']) rmSync(join(STAGE, d), { recursive: true, force: true });
  for (const d of ['art', 'assembled', 'screenshots', 'geometry', 'gaps'])
    mkdirSync(join(STAGE, d), { recursive: true });

  const preview = await startPreview();
  let boxes: PanelBox[] = [];
  try {
    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1400, height: 1400 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    // Night is the same art under a colour wash, so only the day panels are photographed; night is
    // loaded once to prove the route still comes up in that theme.
    for (const theme of ['day', 'night']) {
      console.log(`panels (${theme})`);
      const got = await capturePanels(page, theme, theme === 'day');
      if (theme === 'day') boxes = got;
    }
    await context.close();
    console.log('baselines');
    const desktop = { width: 1280, height: 900 };
    const phone = { width: 375, height: 812 };
    await baseline(browser, 'baseline_day_desktop', 'light', desktop);
    await baseline(browser, 'baseline_night_desktop', 'dark', desktop);
    await baseline(browser, 'baseline_day_phone', 'light', phone);
    await baseline(browser, 'baseline_night_phone', 'dark', phone);
    await browser.close();
  } finally {
    preview.kill();
  }

  writeFileSync(join(STAGE, 'geometry/panel_boxes.json'), `${JSON.stringify(boxes, null, 2)}\n`);

  // Masters are copied byte for byte under their repo path, so the artist's folder mirrors ours.
  const artDir = 'src/client/shot/art';
  const faces = readdirSync(join(ROOT, artDir)).filter((f) => f.startsWith('face_') && f.endsWith('.webp'));
  const copied = [...faces, ...MASTERS.map((m) => `${m}.webp`)].map((f) => `${artDir}/${f}`);
  for (const rel of copied) {
    const dest = join(STAGE, 'art', rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(ROOT, rel), dest);
  }
  copyFileSync(join(ROOT, 'src/client/shot/rig.json'), join(STAGE, 'geometry/rig.json'));

  const dirty = sh('git', ['status', '--porcelain', '--', ...copied, 'src/client/shot/rig.json']);
  const sourceCommit = sh('git', ['rev-parse', 'HEAD']);
  const sourceCommitSubject = sh('git', ['log', '-1', '--format=%s']);

  const omitted: { path: string; why: string }[] = [];
  for (const d of DOCS) {
    if (!existsSync(join(STAGE, d)))
      omitted.push({ path: d, why: 'documentation is written separately and was not present when the export ran' });
  }

  const all = walk(STAGE).filter((p) => p !== join(STAGE, 'export_manifest.json'));
  const images = all.filter((p) => /\.(png|webp)$/.test(p));
  const info = probeImages(images);

  // An assembled panel must be the size the export route promised and must really be see-through.
  for (const b of boxes) {
    const i = info[join(STAGE, 'assembled', `${b.name}.png`)];
    if (!i || i.width !== b.pixels[0] || i.height !== b.pixels[1])
      throw new Error(`${b.name}: size ${i?.width}x${i?.height} != ${b.pixels}`);
    if (!i.transparent) throw new Error(`${b.name}: no transparent pixels`);
  }

  const kindOf = (rel: string): Kind =>
    rel.startsWith('art/')
      ? 'original-master'
      : rel.startsWith('assembled/')
        ? 'assembled-render'
        : rel.startsWith('screenshots/')
          ? 'screenshot'
          : rel.startsWith('geometry/') && rel.endsWith('.json')
            ? 'geometry'
            : 'doc';
  const scales = scaleByFile();
  const files = all.sort().map((p) => {
    const rel = relative(STAGE, p);
    const i = info[p];
    return {
      path: rel,
      bytes: statSync(p).size,
      sha256: sha(p),
      width: i?.width ?? null,
      height: i?.height ?? null,
      hasAlpha: i?.hasAlpha ?? null,
      kind: kindOf(rel),
      ...nativeDensity(rel, scales),
    };
  });

  const manifest = {
    generatedAt: new Date().toISOString(),
    sourceCommit,
    sourceCommitSubject,
    workingTreeDirty: true,
    baselineNote:
      'The working tree carries uncommitted laurel-timer and bird work, so the baseline screenshots show the game as it stood in that tree, not a clean checkout of sourceCommit. ' +
      (dirty === ''
        ? 'git status reports every exported art file and rig.json clean at sourceCommit.'
        : `git status reports these exported files as modified or untracked:\n${dirty}`) +
      ' Assembled renders are day only: night is a colour wash over the same art, so it adds nothing for an artist.',
    pxPerUnit: 5,
    densityNote: DENSITY_NOTE,
    exportedArtFilesClean: dirty === '',
    panels: boxes,
    files,
    omitted,
  };
  writeFileSync(join(STAGE, 'export_manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  mkdirSync(ZIP_DIR, { recursive: true });
  rmSync(ZIP, { force: true });
  execFileSync('zip', ['-r', '-q', ZIP, 'bully_live_rig_reference'], { cwd: SCRATCH });
  console.log(`zip: ${ZIP}`);
  if (omitted.length) console.log('omitted:', omitted.map((o) => o.path).join(', '));
}

await main();
