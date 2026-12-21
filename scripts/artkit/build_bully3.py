"""Stage 2 for the V3 kit: build the 'bully3' set by overlaying accepted V3 parts on the 'bully2' set.

bully3 starts from art/bully2 (manifest.generated.json plus its WebP files) and replaces only the parts listed in ACCEPT.
Everything else stays V2 (or V1 through V2). Rejected V3 candidates and the reasons are in docs/art-v3-integration.md.
Same calibration rules as the other sets: art-src/bully3/calibration.json is merged over the generated manifest, and a
hand-edited manifest.json is never overwritten silently (use --force).

Run order: extract.py, extract2.py, extract3.py, build_bully.py, build_bully.py --v2, build_bully3.py
"""
import hashlib
import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / 'concepts/rig/art/bully2'
SRC = ROOT / 'concepts/rig/art-src/bully3'
OUT = ROOT / 'concepts/rig/art/bully3'
U = 1.75

ALL = ['feather', 'torso', 'hem', 'legs', 'tail', 'quiver', 'riser', 'hole', 'fx']
ONLY = next((a.split('=', 1)[1].split(',') for a in sys.argv if a.startswith('--only=')), ALL)
SKIP = next((a.split('=', 1)[1].split(',') for a in sys.argv if a.startswith('--skip=')), [])
ACCEPT = [a for a in ONLY if a not in SKIP]

man = json.load(open(BASE / 'manifest.generated.json'))
parts = man['parts']
OUT.mkdir(parents=True, exist_ok=True)
for f in OUT.glob('*.webp'):
    f.unlink()
for f in BASE.glob('*.webp'):
    shutil.copy(f, OUT / f.name)


def ld(n):
    return Image.open(SRC / f'v3_{n}.png').convert('RGBA')


def save(fname, im):
    im.save(OUT / fname, 'WEBP', quality=92, alpha_quality=100, method=6)


def put(name, img, pivot, scale, pos=None, **kw):
    """Replace (or add) a part. `scale` is relative to the manifest unit (1.0 = the image at 1.75 px per u)."""
    p = parts.get(name, {})
    fname = f'{name}.webp'
    save(fname, img)
    base = {'name': name, 'container': p.get('container', 'body'), 'z': p.get('z', 1), 'visible': True, 'rot': p.get('rot', 0.0)}
    base.update({k: v for k, v in p.items() if k in ('group', 'role', 'anchor', 'face', 'paw')})
    base.update({'file': fname, 'size': list(img.size), 'pivot': [round(pivot[0], 1), round(pivot[1], 1)], 'scale': round(scale, 4),
                 'pos': [round(v, 2) for v in (pos if pos is not None else p.get('pos', [0, 0]))]})
    base.update(kw)
    parts[name] = base


def height_scale(name, im):
    """Scale that keeps the replaced part's height in rig units."""
    p = parts[name]
    return p['size'][1] * p.get('scale', 1.0) / im.height


def tone(im, k, sat=1.0):
    a = np.array(im).astype(np.float32)
    g = a[..., :3].mean(2, keepdims=True)
    a[..., :3] = (g + (a[..., :3] - g) * sat) * k
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def cut_sleeves(im):
    """The V3 torso carries its own open cream sleeves. The V2 arms bring their own sleeve cuff, so the torso's are removed:
    every cream or tan pixel inside the sleeve band (a box on each side, above the pouch). The green shoulder caps and the collar stay."""
    a = np.array(im).astype(np.float32)
    h, w = a.shape[:2]
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    sleeve = (r >= 150) & (g >= 105) & (b >= 62) & (g >= r - 70) & (r - b < 135)  # cream and tan sleeve; not green vest, brown strap or gold
    yy, xx = np.mgrid[:h, :w]
    left = (xx < 0.32 * w) & (yy > 0.12 * h) & (yy < 0.64 * h)
    right = (xx > 0.78 * w) & (yy > 0.12 * h) & (yy < 0.64 * h)
    kill = ndi.binary_dilation((left | right) & sleeve, iterations=2) & (left | right)
    a[..., 3] = np.where(kill, 0, a[..., 3])
    solid0 = a[..., 3] > 40
    thin = solid0 & ~ndi.binary_opening(solid0, iterations=3)  # stray contour lines left where the sleeve was
    a[..., 3] = np.where(thin & (left | right), 0, a[..., 3])
    solid = a[..., 3] > 40
    lab, n = ndi.label(solid)
    sizes = ndi.sum(solid, lab, range(1, n + 1))
    a[..., 3] *= (lab == (1 + int(np.argmax(sizes)))) | (a[..., 3] == 0)
    out = Image.fromarray(a.astype(np.uint8))
    return out.crop(out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


def bbox_center_top(im):
    return im.width / 2, 0.0


# --------------------------------------------------------------------------------------------- body
if 'torso' in ACCEPT:
    t = cut_sleeves(ld('torso'))
    put('torso', t, (t.width / 2, 0), height_scale('torso', t))
if 'hem' in ACCEPT:
    h = ld('hem')
    put('hem', h, (h.width / 2, 0), parts['hem']['size'][0] * parts['hem']['scale'] / h.width)
if 'legs' in ACCEPT:
    leg = ld('leg_front')
    s = 0.35
    hu = leg.height * s / U
    put('leg_front', leg, (leg.width / 2, 0), s, pos=(52, 248 - hu))
    put('leg_back', tone(leg, 0.86, 0.95), (leg.width / 2, 0), s, pos=(88, 248 - hu))
if 'tail' in ACCEPT:
    t = ld('tail')
    put('tail', t, (t.width * 0.93, t.height * 0.04), 0.35)
if 'quiver' in ACCEPT:
    q = ld('quiver')
    put('quiver', q, (q.width / 2, q.height / 2), height_scale('quiver', q))
if 'feather' in ACCEPT:
    f = ld('feather')
    put('feather', f, (f.width * 0.79, f.height * 0.97), parts['feather']['size'][0] * parts['feather']['scale'] / f.width)

# --------------------------------------------------------------------------------------------- equipment
if 'riser' in ACCEPT:
    r = ld('bow_riser')
    put('bow_riser', r, (r.width / 2, r.height / 2), parts['bow_riser']['size'][1] * parts['bow_riser']['scale'] / r.height)
if 'hole' in ACCEPT:
    h = ld('arrow_hole')
    put('arrow_hole', h, (h.width / 2, h.height / 2), 8 * U / h.width, container='arrow', role='hole', z=3)

# --------------------------------------------------------------------------------------------- effects (face extras)
EXTRA = {  # part: (file, anchor marker, width in u, pivot as fraction of the image)
    'face_sweat_drop': ('fx_sweat_drop', 'sweat', 9, (0.5, 0.1)),
    'face_sweat_splash': ('fx_sweat_splash', 'sweat', 11, (0.5, 0.1)),
    'face_tear': ('fx_tear', 'tear', 8, (0.5, 0.1)),
    'face_anger': ('fx_anger', 'anger', 14, (0.5, 0.5)),
    'face_sparkle': ('fx_sparkle', 'sparkle', 12, (0.5, 0.5)),
    'face_burst': ('fx_exclaim_burst', 'burst', 18, (0.5, 0.9)),
    'face_stars': ('fx_stars_reference', 'halo', 40, (0.5, 0.5)),
}
if 'fx' in ACCEPT:
    for name, (src, anchor, wu, pv) in EXTRA.items():
        im = ld(src)
        put(name, im, (im.width * pv[0], im.height * pv[1]), wu * U / im.width, container='head', group='head', anchor=anchor,
            face='extra', z=13)
    mk = man['markers']
    mk.update({'sweat': [62, 88], 'tear': [80, 106], 'anger': [112, 66], 'sparkle': [116, 70], 'burst': [84, 36], 'halo': [74, 52]})

man['note'] = 'V3 overlay on bully2: ' + ', '.join(ACCEPT) + '. See docs/art-v3-integration.md.'
man['parts'] = parts


def merge(base, over):
    for k, v in over.items():
        if k.startswith('_'):
            continue
        if isinstance(v, dict) and isinstance(base.get(k), dict):
            merge(base[k], v)
        else:
            base[k] = v
    return base


out_json, gen_json, stamp = OUT / 'manifest.json', OUT / 'manifest.generated.json', OUT / '.manifest.sha256'
if out_json.exists() and stamp.exists() and '--force' not in sys.argv:
    if hashlib.sha256(out_json.read_bytes()).hexdigest() != stamp.read_text().strip():
        sys.exit('manifest.json was edited after the last build. Save the edits as art-src/bully3/calibration.json or use --force.')
gen_json.write_text(json.dumps(man, indent=1))
cal_path = SRC / 'calibration.json'
cal = json.loads(cal_path.read_text()) if cal_path.exists() else {}
final = merge(json.loads(json.dumps(man)), cal)
stale = [n for n in cal.get('parts', {}) if n not in parts]
if stale:
    print('warning: calibration.json names parts that no longer exist:', ', '.join(stale))
out_json.write_text(json.dumps(final, indent=1))
stamp.write_text(hashlib.sha256(out_json.read_bytes()).hexdigest())
print('bully3 accepted:', ', '.join(ACCEPT), '| parts', len(parts), '| KB', sum(f.stat().st_size for f in OUT.glob('*')) // 1024)
