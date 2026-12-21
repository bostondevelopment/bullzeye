"""Copy the approved bully5 art into the game: only the parts the game draws, plus one rig.json.

Usage: python3 -I scripts/artkit/export_production.py
Never edit src/client/shot/art or rig.json by hand; change the bully5 set and run this again.
"""
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'concepts/rig/art/bully5'
OUT = ROOT / 'src/client/shot'
# drawn by no reaction in src/client/shot/poses.ts
UNUSED = {'paw_fist', 'paw_point', 'face_sweat_splash', 'face_anger', 'face_eye_angry', 'face_mouth_tongue', 'face_mouth_gritted', 'face_mouth_wail'}
KEEP = ('container', 'file', 'size', 'pivot', 'pos', 'scale', 'rot', 'z', 'group', 'face', 'anchor', 'paw', 'role', 'theme')

m = json.loads((SRC / 'manifest.json').read_text())
parts = {n: {k: p[k] for k in KEEP if k in p} for n, p in m['parts'].items() if n not in UNUSED}
rig = {k: m[k] for k in ('unit', 'origin', 'layers', 'markers', 'bones', 'bow', 'board', 'poses', 'nightWash', 'shadow')}
rig['mobile'] = {'breakpoint': m['layout']['mobile']['breakpoint'], 'charScale': m['layout']['mobile']['charScale']}
rig['parts'] = parts
(OUT / 'rig.json').write_text(json.dumps(rig, indent=2) + '\n')

art = OUT / 'art'
art.mkdir(parents=True, exist_ok=True)
want = {p['file'] for p in parts.values()}
for old in art.glob('*.webp'):
    if old.name not in want:
        old.unlink()
for f in sorted(want):
    shutil.copyfile(SRC / f, art / f)
print(f'{len(parts)} parts, {len(want)} files, {sum((art / f).stat().st_size for f in want) // 1024} KB')
