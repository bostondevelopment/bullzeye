"""Stage 1: cut the approved art kit crops into individual transparent PNG masters.

Output: concepts/rig/art-src/bully/*.png (native pixels, nothing resampled) and parts.json (bbox in the source crop).
Selection is by the centre of each component, so reordering inside a sheet will not silently pick the wrong part.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import matte  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
KIT = ROOT / 'docs/bullzeye_art_kit/crops'
OUT = ROOT / 'concepts/rig/art-src/bully'

# name -> (sheet, centre x, centre y) in the sheet's own pixel space (taken from the labelled contact sheets)
BODY = {
    'head': (95, 66), 'hat': (256, 55), 'feather': (360, 56), 'horn_a': (440, 52), 'horn_b': (516, 50),
    'tuft': (612, 50), 'ear_a': (568, 109), 'ear_b': (644, 108),
    'torso_strap': (241, 175), 'torso_back': (469, 174), 'torso_vest': (96, 191), 'belt_pouch': (357, 150),
    'hem': (360, 226), 'leg_a': (155, 312), 'leg_b': (67, 312), 'tail': (268, 303), 'quiver': (397, 318),
    'arm_a': (568, 205), 'arm_b': (643, 207),
    'paw_a': (498, 294), 'paw_b': (567, 297), 'paw_c': (639, 294), 'paw_d': (490, 353), 'paw_e': (566, 354), 'paw_f': (638, 352),
}
SHEETS = {'body': ('body_parts', BODY, 1, False)}


def pick(res, cx, cy):
    best = min(res, key=lambda r: ((r[1] + r[3]) / 2 - cx) ** 2 + ((r[2] + r[4]) / 2 - cy) ** 2)
    return best


def crop_component(out, lab, comp, pad=2):
    i, x0, y0, x1, y1, _ = comp
    x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(out.shape[1], x1 + pad), min(out.shape[0], y1 + pad)
    sub = out[y0:y1, x0:x1].copy()
    own = lab[y0:y1, x0:x1] == i
    # keep neighbours' pixels out of this part (merge radius lets soft edges join the right component)
    grown = matte.ndi.binary_dilation(own, iterations=3)
    sub[..., 3] = np.where(grown, sub[..., 3], 0)
    return Image.fromarray(sub), (x0, y0, x1, y1)


def run():
    OUT.mkdir(parents=True, exist_ok=True)
    info = {}

    def save(name, img, sheet, box):
        img.save(OUT / f'{name}.png')
        info[name] = {'sheet': sheet, 'box': list(box), 'size': list(img.size)}

    # body parts
    rgb, a = matte.load(KIT / 'body_parts.png')
    out = matte.matte(rgb, a)
    lab, res = matte.components(out, min_area=60, merge=1)
    for name, (cx, cy) in BODY.items():
        c = pick(res, cx, cy)
        img, box = crop_component(out, lab, c)
        save(name, img, 'body_parts', box)

    # eyes: 18 components -> 9 pairs by grid (3 columns x 3 rows)
    rgb, a = matte.load(KIT / 'eyes.png')
    out = matte.matte(rgb, a)
    lab, res = matte.components(out, min_area=30, merge=2)
    cells = {}
    for r in res:
        cx, cy = (r[1] + r[3]) / 2, (r[2] + r[4]) / 2
        col = 0 if cx < 95 else 1 if cx < 180 else 2
        row = 0 if cy < 75 else 1 if cy < 140 else 2
        cells.setdefault((row, col), []).append(r)
    for (row, col), items in cells.items():
        items.sort(key=lambda r: r[1])
        x0 = min(i[1] for i in items) - 2
        y0 = min(i[2] for i in items) - 2
        x1 = max(i[3] for i in items) + 2
        y1 = max(i[4] for i in items) + 2
        sub = out[y0:y1, x0:x1]
        save(f'eyes_r{row}c{col}', Image.fromarray(sub), 'eyes', (x0, y0, x1, y1))

    # brows: 12 components -> 6 pairs (2 columns x 3 rows)
    rgb, a = matte.load(KIT / 'brows.png')
    out = matte.matte(rgb, a)
    lab, res = matte.components(out, min_area=30, merge=2)
    cells = {}
    for r in res:
        cx, cy = (r[1] + r[3]) / 2, (r[2] + r[4]) / 2
        cells.setdefault((0 if cy < 70 else 1 if cy < 130 else 2, 0 if cx < 110 else 1), []).append(r)
    for (row, col), items in cells.items():
        x0 = min(i[1] for i in items) - 2
        y0 = min(i[2] for i in items) - 2
        x1 = max(i[3] for i in items) + 2
        y1 = max(i[4] for i in items) + 2
        save(f'brows_r{row}c{col}', Image.fromarray(out[y0:y1, x0:x1]), 'brows', (x0, y0, x1, y1))

    # mouths (muzzle overlays)
    rgb, a = matte.load(KIT / 'mouths.png')
    out = matte.matte(rgb, a)
    lab, res = matte.components(out, min_area=300, merge=1)
    for k, r in enumerate(sorted(res, key=lambda r: ((r[2] + r[4]) // 2 // 60, r[1]))):
        img, box = crop_component(out, lab, r)
        save(f'mouth_{k}', img, 'mouths', box)

    # equipment
    rgb, a = matte.load(KIT / 'equipment.png')
    out = matte.matte(rgb)
    lab, res = matte.components(out, min_area=60, merge=1)
    for name, (cx, cy) in {'bow_string': (64, 115), 'bow': (165, 115), 'grip_wrap': (140, 119), 'arrow_flight': (273, 49), 'arrow_blur': (276, 102), 'arrow_diag': (265, 170)}.items():
        img, box = crop_component(out, lab, pick(res, cx, cy))
        save(name, img, 'equipment', box)

    # target (single object: board + stand)
    rgb, a = matte.load(KIT / 'target.png')
    out = matte.matte(rgb)
    lab, res = matte.components(out, min_area=500, merge=1)
    img, box = crop_component(out, lab, max(res, key=lambda r: r[5]))
    # the painted ground shadow under the stand is pale cream and survived the matte: clear pale pixels below the board
    t = np.array(img)
    H, W = t.shape[:2]
    yy, xx = np.mgrid[:H, :W]
    cx, cy, rr = 105.7 + 0, 93.7, 94.0
    outside_board = (xx - cx) ** 2 + (yy - cy) ** 2 > rr**2
    pale = (t[..., 0] > 195) & (t[..., 1] > 185) & (t[..., 2] > 150) & (t[..., 0] - t[..., 2] < 75) & outside_board
    t[..., 3] = np.where(pale, 0, t[..., 3])
    # the kit drew a second loose A-frame beside the stand: keep only what is connected to the board after a small erosion
    core = matte.ndi.binary_erosion(t[..., 3] > 128, iterations=6)
    lab2, n2 = matte.ndi.label(core)
    main = lab2 == lab2[int(cy), int(cx)]
    keep = matte.ndi.binary_dilation(main, iterations=8)
    t[..., 3] = np.where(keep, t[..., 3], 0)
    # the A-frame is welded to the stand's right foot in the source: cut it off along a straight line
    t[..., 3] = np.where((xx >= 199) | ((xx >= 191) & (yy >= 140)), 0, t[..., 3])
    img = Image.fromarray(t)
    save('target', img, 'target', box)

    # birds from the effects sheet
    rgb, a = matte.load(KIT / 'effects.png')
    out = matte.matte(rgb, a)
    lab, res = matte.components(out, min_area=300, merge=3)
    for name, (cx, cy) in {'bird_a': (57, 54), 'bird_b': (196, 54)}.items():
        img, box = crop_component(out, lab, pick(res, cx, cy))
        save(name, img, 'effects', box)

    # environments are full-bleed paintings: inset a few pixels to drop the rounded panel corners
    for name in ('environment_day', 'environment_night'):
        im = Image.open(KIT / f'{name}.png').convert('RGB')
        inset = 7
        im = im.crop((inset, inset, im.width - inset, im.height - inset))
        save(name.replace('environment', 'env'), im.convert('RGBA'), name, (inset, inset, im.width + inset, im.height + inset))

    (OUT / 'parts.json').write_text(json.dumps(info, indent=1))
    print('extracted', len(info), 'masters to', OUT)


if __name__ == '__main__':
    run()
