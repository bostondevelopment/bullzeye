"""Shared build transaction for the art sets: guard first, stage everything, then swap.

    build = ArtBuild('bully4')      # 1. guard: exits here if manifest.json was edited by hand. Nothing has been touched yet.
    build.out / 'x.webp'            # 2. every file is written to a staging folder beside the live set
    build.commit(manifest)          # 3. merge calibration.json, validate, then swap the staging folder in

If the script fails anywhere before commit() the live set is left exactly as it was. The staging folder is removed on exit.
Calibration (art-src/<set>/calibration.json) is only ever read here.
"""
import atexit
import hashlib
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def merge(base, over):
    for k, v in over.items():
        if k.startswith('_'):
            continue
        if isinstance(v, dict) and isinstance(base.get(k), dict):
            merge(base[k], v)
        else:
            base[k] = v
    return base


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class ArtBuild:
    def __init__(self, name, force=None):
        self.name = name
        self.live = ROOT / f'concepts/rig/art/{name}'
        self.src = ROOT / f'concepts/rig/art-src/{name}'
        self.out = self.live.with_name(f'.{name}.staging')
        self.old = self.live.with_name(f'.{name}.previous')
        self.force = '--force' in sys.argv if force is None else force
        if self.old.exists() and not self.live.exists():  # a swap was interrupted: put the last good set back
            self.old.rename(self.live)
        self.guard()
        shutil.rmtree(self.out, ignore_errors=True)
        self.out.mkdir(parents=True)
        atexit.register(shutil.rmtree, self.out, ignore_errors=True)

    def guard(self):
        man, stamp = self.live / 'manifest.json', self.live / '.manifest.sha256'
        if self.force or not man.exists():
            return
        if not stamp.exists() or digest(man) != stamp.read_text().strip():
            sys.exit(f'{self.name}: manifest.json was edited after the last build; nothing was changed. Save the edits as '
                     f'concepts/rig/art-src/{self.name}/calibration.json (pivot tool: "Download calibration.json"), or rerun '
                     'with --force to discard them.')

    def commit(self, manifest):
        cal_path = self.src / 'calibration.json'
        cal = json.loads(cal_path.read_text()) if cal_path.exists() else {}
        final = merge(json.loads(json.dumps(manifest)), cal)
        stale = [n for n in cal.get('parts', {}) if n not in manifest['parts']]
        if stale:
            print('warning: calibration.json names parts that no longer exist:', ', '.join(stale))
        missing = sorted({p['file'] for p in final['parts'].values() if not (self.out / p['file']).exists()})
        if missing:
            sys.exit(f'{self.name}: build aborted, live set unchanged. Missing files: ' + ', '.join(missing))
        (self.out / 'manifest.generated.json').write_text(json.dumps(manifest, indent=1))
        (self.out / 'manifest.json').write_text(json.dumps(final, indent=1))
        (self.out / '.manifest.sha256').write_text(digest(self.out / 'manifest.json'))
        self.guard()  # again: an edit may have been saved while the build ran
        shutil.rmtree(self.old, ignore_errors=True)
        if self.live.exists():
            self.live.rename(self.old)
        self.out.rename(self.live)
        shutil.rmtree(self.old, ignore_errors=True)
        n = sum(1 for k in cal if not k.startswith('_'))
        print(f'{self.name}: {len(manifest["parts"])} parts, {len(list(self.live.glob("*.webp")))} images, '
              f'{sum(f.stat().st_size for f in self.live.glob("*.webp")) // 1024} KB webp, '
              + (f'calibration: {n} groups, {len(cal.get("parts", {}))} parts' if n else 'no calibration overrides'))
