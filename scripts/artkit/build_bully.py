"""Stage 2: assemble the rig-ready 'bully' art set from the PNG masters made by extract.py.

Writes concepts/rig/art/bully/*.webp, manifest.generated.json and manifest.json.

Three kinds of data are kept apart (see concepts/rig/ART-PIPELINE.md):
  source art      docs/bullzeye_art_kit/ and later batches. Never edited here.
  generated       art-src/bully/*.png (extract.py) and art/bully/*.webp + manifest.generated.json (this script).
  calibration     art-src/bully/calibration.json. Hand-tuned pivots, positions and layout, saved from the pivot tool
                  as a sparse diff. It is merged over the generated manifest to make manifest.json, so rebuilding
                  never discards it.

The numbers below are first-guess defaults. Tune them in the pivot tool and save calibration.json instead of editing here.
If manifest.json was changed by hand since the last build this script stops, so manual work is never overwritten.
"""
import hashlib
import sys
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
V2 = '--v2' in sys.argv  # build the 'bully2' set: V1 parts plus the V2 kit's Batch 1 replacements
SET = 'bully2' if V2 else 'bully'
SRC = ROOT / f'concepts/rig/art-src/{SET}'
OUT = ROOT / f'concepts/rig/art/{SET}'
U = 1.75  # source pixels per rig unit
parts = {}


def ld(n):
    f = SRC / f'{n}.png'
    if not f.exists():  # the V2 set only holds its replacements; everything else comes from the V1 masters
        f = ROOT / 'concepts/rig/art-src/bully' / f'{n}.png'
    return Image.open(f).convert('RGBA')


def save(fname, im):
    OUT.mkdir(parents=True, exist_ok=True)
    im.save(OUT / fname, 'WEBP', quality=92, alpha_quality=100, method=6)


def add(name, container, img, pivot, pos, z, file=None, scale=1.0, rot=0.0, **kw):
    fname = file or f'{name}.webp'
    if file is None:
        save(fname, img)
    parts[name] = {'name': name, 'container': container, 'file': fname, 'size': list(img.size), 'pivot': [round(p, 1) for p in pivot],
                   'pos': [round(p, 2) for p in pos], 'scale': scale, 'rot': rot, 'z': z, 'visible': True, **kw}


def px(im, fx, fy):
    return im.width * fx, im.height * fy


# ---------------------------------------------------------------------------------------------- character (char space, u)
NECK = (70.0, 122.0)
LEG_Y = 248.0
head = ld('head')
HEAD_PIV = (88.0, 108.0)  # chin / neck join in head pixels


def at_head(hx, hy):  # head pixel -> char-space u
    return (NECK[0] + (hx - HEAD_PIV[0]) / U, NECK[1] + (hy - HEAD_PIV[1]) / U)


add('tail', 'body', ld('tail'), (136, 10), (42, 186), 1, group='tail')
add('quiver', 'body', ld('quiver'), (41, 67), (30, 130), 3, rot=-28)
add('leg_back', 'body', ld('leg_b'), (42, 0), (88, LEG_Y - 128 / U), 2)
add('leg_front', 'body', ld('leg_a'), (43, 0), (52, LEG_Y - 130 / U), 3)
add('hem', 'body', ld('hem'), (52, 0), (70, 170), 4)
add('torso', 'body', ld('torso_strap'), (66, 0), (70, 112), 5)

add('head', 'head', head, HEAD_PIV, NECK, 4, group='head')
# face layers: the head is painted with a blank muzzle and no eyes. Overlays are anchored to markers.
EYE_MAP = {'open': 'r0c0', 'focus': 'r1c0', 'wide': 'r1c2', 'happy': 'r1c1', 'sad': 'r2c1', 'blink': 'r2c1', 'squeeze': 'r1c1',
           'angry': 'r2c0', 'dizzy': 'r2c2', 'star': 'r0c2'}
BROW_MAP = {'neutral': 'r1c1', 'focus': 'r1c0', 'happy': 'r0c0', 'sad': 'r2c1', 'smug': 'r2c0', 'wide': 'r0c1'}
MOUTH_MAP = {'flat': 1, 'press': 0, 'smile': 7, 'smirk': 4, 'cheer': 2, 'grin': 9, 'gritted': 5, 'o': 6, 'frown': 10, 'wobble': 8,
             'tongue': 2}
EYE_S, BROW_S, MOUTH_S = 0.8, 0.8, 0.85
M_EYE, M_BROW, M_MOUTH = at_head(95, 62), at_head(95, 38), at_head(133, 88)
def eye_pair(left, right, ref):
    """Compose two separate closed-eye images into one pair canvas matching the V1 eye pair (centres from the reference pair)."""
    al = np.array(ref)[..., 3] > 40
    cols = np.where(al.any(0))[0]
    gap = np.where(np.diff(cols) > 3)[0]
    split = cols[gap[0]] + 1 if len(gap) else ref.width // 2
    cl, cr = (cols[0] + split) / 2, (split + cols[-1]) / 2
    k = 0.62
    canvas = Image.new('RGBA', ref.size, (0, 0, 0, 0))
    for im, cx in ((left, cl), (right, cr)):
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        canvas.alpha_composite(im, (round(cx - im.width / 2), round(ref.height / 2 - im.height / 2)))
    return canvas


V2EYES = ('closed', 'happyclosed')
if V2:
    ref = ld('eyes_r0c0')
    save('eyes_closed.webp', eye_pair(ld('v2_eyes_closed_l'), ld('v2_eyes_closed_r'), ref))
    save('eyes_happyclosed.webp', eye_pair(ld('v2_eyes_blink_l'), ld('v2_eyes_blink_r'), ref))
    EYE_MAP.update({'blink': 'closed', 'closed': 'closed', 'happyclosed': 'happyclosed', 'squeeze': 'closed'})
for k, v in EYE_MAP.items():
    im = Image.open(OUT / f'eyes_{v}.webp').convert('RGBA') if (V2 and v in V2EYES) else ld(f'eyes_{v}')
    add(f'face_eye_{k}', 'head', im, (im.width / 2, im.height / 2), M_EYE, 6, scale=EYE_S, group='head', anchor='eye', face='eye',
        file=f'eyes_{v}.webp' if (OUT / f'eyes_{v}.webp').exists() or (V2 and v in V2EYES) else None)
for k, v in BROW_MAP.items():
    im = ld(f'brows_{v}')
    add(f'face_brow_{k}', 'head', im, (im.width / 2, im.height / 2), M_BROW, 7, scale=BROW_S, group='head', anchor='brow', face='brow',
        file=f'brows_{v}.webp' if (OUT / f'brows_{v}.webp').exists() else None)
for k, v in MOUTH_MAP.items():
    im = ld(f'mouth_{v}')
    add(f'face_mouth_{k}', 'head', im, (im.width / 2, im.height / 2), M_MOUTH, 5, scale=MOUTH_S, group='head', anchor='mouth', face='mouth',
        file=f'mouth_{v}.webp' if (OUT / f'mouth_{v}.webp').exists() else None)

hat = ld('hat')
add('hat', 'head', hat, (hat.width / 2, hat.height / 2), at_head(86, -8), 8, rot=-6, group='head')
fea = ld('feather')
add('feather', 'head', fea, (86, 78), at_head(60, -14), 9, group='head/feather')

if V2:
    # V2 kit: genuinely straight arm segments and hand poses, so no cut is needed. Sprites lie along +x.
    # One scale for both segments so each bone keeps its 28 u length.
    AU, AF = ld('v2_arm_upper'), ld('v2_arm_fore')
    SH_X, EL_X = 35.0, 34.0  # joint x in the sprites (shoulder; elbow)
    UP_END = AU.width - 22.0  # elbow joint inside the upper sprite so the forearm's round end covers its cut end
    ARM2_S = 28.0 * U / (UP_END - SH_X)
    for who, zb in (('draw', 1), ('bow', 3)):
        add(f'arm_{who}_upper', 'arms', AU, (SH_X, AU.height / 2), (0, 0), zb, scale=round(ARM2_S, 3), rot=0, file='arm_upper.webp')
        add(f'arm_{who}_fore', 'arms', AF, (EL_X, AF.height / 2), (0, 0), zb + 1, scale=round(ARM2_S, 3), rot=0, file='arm_fore.webp')
    save('arm_upper.webp', AU)
    save('arm_fore.webp', AF)

    # paws: the hand point is the glove centre (so a fist wraps the riser); the cuff trails back along the forearm
    PAW_MAP = {'grip': 'v2_paw_grip', 'hook': 'v2_paw_hook', 'relaxed': 'v2_paw_relax', 'fist': 'v2_paw_grip', 'open': 'v2_paw_open',
               'flat': 'v2_paw_flat', 'point': 'v2_paw_point'}
    PAW_NUDGE = {'hook': (8, 0)}
    for k, v in PAW_MAP.items():
        im = ld(v)
        a = np.array(im)
        ys, xs = np.nonzero((a[..., 3] > 128) & (a[..., 0] < 150))
        dx, dy = PAW_NUDGE.get(k, (0, 0))
        add(f'paw_{k}', 'paws', im, (xs.mean() + dx, ys.mean() + dy), (0, 0), 1, scale=round(ARM2_S, 3), paw=k, follow=True)
else:
    # ---------------------------------------------------------------------------------------------- arms: cut the bent arm in two
    arm = ld('arm_b')
    S, E, W = np.array([45.0, 14.0]), np.array([50.0, 52.0]), np.array([38.0, 90.0])
    d_up = (E - S) / np.linalg.norm(E - S)
    d_fo = (W - E) / np.linalg.norm(W - E)
    d_mid = (W - S) / np.linalg.norm(W - S)
    RAMP = 5.0


    def cut(img, keep_fn):
        a = np.array(img).astype(np.float32)
        yy, xx = np.mgrid[: a.shape[0], : a.shape[1]]
        a[..., 3] *= np.clip(keep_fn(xx + 0.5, yy + 0.5), 0, 1)
        out = Image.fromarray(a.astype(np.uint8))
        bb = out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        return out.crop(bb), bb


    def side(xx, yy, p, d):  # signed distance along d from point p
        return (xx - p[0]) * d[0] + (yy - p[1]) * d[1]


    upper, bbu = cut(arm, lambda x, y: 1 - (side(x, y, E, d_mid) + RAMP) / (2 * RAMP))
    fore, bbf = cut(arm, lambda x, y: np.minimum((side(x, y, E, d_mid) + RAMP) / (2 * RAMP), 1 - (side(x, y, W, d_fo) + 1) / 3))
    ARM_S = 28.0 / (np.linalg.norm(E - S) / U)  # arm sprite scale so the upper bone is 28 u
    for who, zb in (('draw', 1), ('bow', 3)):
        ang_u = math.degrees(math.atan2(*(E - S)[::-1]))
        ang_f = math.degrees(math.atan2(*(W - E)[::-1]))
        add(f'arm_{who}_upper', 'arms', upper, (S[0] - bbu[0], S[1] - bbu[1]), (0, 0), zb, scale=round(ARM_S, 3), rot=round(-ang_u, 2),
            file='arm_upper.webp' if who == 'bow' else 'arm_upper.webp')
        add(f'arm_{who}_fore', 'arms', fore, (E[0] - bbf[0], E[1] - bbf[1]), (0, 0), zb + 1, scale=round(ARM_S, 3), rot=round(-ang_f, 2),
            file='arm_fore.webp')
    save('arm_upper.webp', upper)
    save('arm_fore.webp', fore)

    # paws: all authored as fists / mitts, no open hand or flat hand exists in the kit
    PAW_MAP = {'grip': 'paw_f', 'hook': 'paw_a', 'relaxed': 'paw_b', 'fist': 'paw_c', 'open': 'paw_d', 'flat': 'paw_e'}
    for k, v in PAW_MAP.items():
        im = ld(v)
        add(f'paw_{k}', 'paws', im, (im.width * 0.38, im.height * 0.5), (0, 0), 1, scale=0.95, paw=k)


# ---------------------------------------------------------------------------------------------- bow, arrows
bow = ld('bow')
JOINT_Y = 118
BS = 1.19
top = bow.crop((0, 0, bow.width, JOINT_Y + 7))
bot = bow.crop((0, JOINT_Y - 7, bow.width, bow.height))
add('bow_limb_upper', 'bow', top, (53, JOINT_Y), (0, 0), 1, scale=BS, role='limbUpper')
add('bow_limb_lower', 'bow', bot, (53, 7), (0, 0), 2, scale=BS, role='limbLower')
gw = ld('grip_wrap')
add('bow_riser', 'bow', gw, (gw.width / 2, gw.height / 2), (0, 0), 3, scale=BS, role='riser')

if V2:
    fl = ld('v2_arrow_flight')
    SC, STUCK_X, tipy, FADE = 70 * U / fl.width, 112, fl.height / 2, 10.0  # keep the arrow 70 u long
    add('arrow_flight', 'arrow', fl, (fl.width - 4, tipy), (0, 0), 1, scale=round(SC, 3), role='flight')
else:
    fl = ld('arrow_flight')
    SC, STUCK_X, tipy, FADE = 0.91, 64, 14, 6.0
    add('arrow_flight', 'arrow', fl, (fl.width - 3, 14), (0, 0), 1, scale=0.91, role='flight')
st = fl.crop((0, 0, STUCK_X, fl.height))
a = np.array(st).astype(np.float32)
a[..., 3] *= np.clip((STUCK_X - np.arange(STUCK_X)) / FADE, 0, 1)[None, :]
st = Image.fromarray(a.astype(np.uint8))
add('arrow_stuck', 'arrow', st, (STUCK_X - 1, tipy), (0, 0), 2, scale=round(SC, 3), role='stuck')

# ---------------------------------------------------------------------------------------------- target, scenery
tg = ld('target')
TC = (105.7, 93.7)
add('board_art', 'board', tg, TC, (292, 150), 1, scale=round(84 * U / 78, 3), role='face')

# scenery: the painted environments cover the stage height, cropped horizontally
for tod in ('day', 'night'):
    env = ld(f'env_{tod}')
    env = env.crop((0, 0, env.width, env.height - 40))  # the kit's overview label ("Day (400 x 330)") is painted into the bottom
    sc = 330 * U / env.height
    add(f'env_scene_{tod}', 'env', env, (0, 0), (-8, 0), 1, scale=round(sc, 3))

# bird strip: five 40 u cells (sit, four flap frames); art has two bird poses
CELL = int(40 * U)
sheet = Image.new('RGBA', (CELL * 5, CELL), (0, 0, 0, 0))
poses = [ld('v2_bird_4')] + [ld(f'v2_bird_{i}') for i in (1, 2, 3, 4)] if V2 else [ld('bird_a'), ld('bird_b'), ld('bird_a'), ld('bird_b'), ld('bird_a')]
for i, b in enumerate(poses):
    k = min((CELL - 6) / b.width, (CELL - 6) / b.height)
    b = b.resize((round(b.width * k), round(b.height * k)), Image.LANCZOS)
    sheet.alpha_composite(b, (i * CELL + (CELL - b.width) // 2, CELL - b.height - 3))
add('bird_sheet', 'bird', sheet, (0, 0), (292, 61), 1)

# ---------------------------------------------------------------------------------------------- manifest
manifest = {
    'version': 2,
    'note': 'Approved-art set built by scripts/artkit/build_bully.py' + (' --v2 from kit V1 + V2 Batch 1' if V2 else ' from kit V1') + '. Calibrations are authored; refine in pivot-tool.html.',
    'unit': U,
    'stage': {'w': 400, 'h': 330},
    'origin': [30, 50],
    'layers': ['env', 'stand', 'board', 'bird', 'body', 'head', 'arms', 'bow', 'arrow', 'paws', 'fx'],
    'markers': {
        'neck': list(NECK), 'shoulderDraw': [42, 135], 'shoulderBow': [98, 134], 'tail': [42, 186], 'ear': [50, 100], 'feather': [round(v, 2) for v in at_head(60, -14)],
        'eye': [round(v, 2) for v in M_EYE], 'brow': [round(v, 2) for v in M_BROW], 'mouth': [round(v, 2) for v in M_MOUTH],
        'sweat': [60, 70], 'blush': [90, 110], 'tear': [78, 104], 'anger': [90, 70], 'sparkle': [66, 70],
    },
    'bones': {'upper': 28.0, 'fore': 28.0},
    'bow': {'jointUpper': [0, 0], 'jointLower': [0, 0], 'notchUpper': [round(-25 * BS / U, 1), round(-106 * BS / U, 1)], 'notchLower': [round(-23 * BS / U, 1), round(100 * BS / U, 1)],
            'flexDeg': 9, 'nockRest': -12, 'drawPx': 44, 'arrowLen': 70, 'string': '#efe3c4', 'stringW': 1.2, 'outlineW': 2.2, 'outline': '#6b4a2a'},
    'layout': {'desktop': {'charScale': 1, 'view': [0, 0, 400, 330]},
               'mobile': {'breakpoint': 560, 'charScale': 1.15, 'view': [0, 8, 400, 322]}},
    'board': {'center': [292, 150], 'faceRadius': 84, 'rimRadius': 98, 'ringEdges': [0.22, 0.40, 0.58, 0.79, 1.0]},
    'parts': parts,
}


def merge(base, over):
    for k, v in over.items():
        if k.startswith('_'):
            continue
        if isinstance(v, dict) and isinstance(base.get(k), dict):
            merge(base[k], v)
        else:
            base[k] = v
    return base


def finish(manifest):
    out_json, gen_json, stamp = OUT / 'manifest.json', OUT / 'manifest.generated.json', OUT / '.manifest.sha256'
    if out_json.exists() and stamp.exists() and '--force' not in sys.argv:
        if hashlib.sha256(out_json.read_bytes()).hexdigest() != stamp.read_text().strip():
            sys.exit('manifest.json was edited after the last build. Save those edits as calibration.json (pivot tool: '
                     '"Download calibration.json") into concepts/rig/art-src/bully/, or rerun with --force to discard them.')
    gen_json.write_text(json.dumps(manifest, indent=1))
    cal_path = SRC / 'calibration.json'
    cal = json.loads(cal_path.read_text()) if cal_path.exists() else {}
    final = merge(json.loads(json.dumps(manifest)), cal)
    stale = [n for n in cal.get('parts', {}) if n not in manifest['parts']]
    if stale:
        print('warning: calibration.json names parts that no longer exist:', ', '.join(stale))
    out_json.write_text(json.dumps(final, indent=1))
    stamp.write_text(hashlib.sha256(out_json.read_bytes()).hexdigest())
    n = sum(1 for k in cal if not k.startswith('_'))
    print(f'calibration applied: {n} top-level groups, {len(cal.get("parts", {}))} parts' if n else 'no calibration overrides')


finish(manifest)
print('parts', len(parts), 'files', len(list(OUT.glob('*.webp'))), 'KB', sum(f.stat().st_size for f in OUT.glob('*')) // 1024)
