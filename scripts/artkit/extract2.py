"""Stage 1 for the V2 kit: cut Batch 1 parts out of docs/bullzeye_art_kit_v2/reference/spec_sheet.png.

The spec sheet carries larger, cleaner renders of every Batch 1 part than the individual candidate PNGs, so it is the
extraction source. Output goes to concepts/rig/art-src/bully2/ (only the V2 parts; build_bully.py --v2 falls back to the V1
masters for everything else). Boxes are in spec_sheet pixel coordinates (found with matte.components on the matted sheet).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).parent))
import matte  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SHEET = ROOT / 'docs/bullzeye_art_kit_v2/reference/spec_sheet.png'
OUT = ROOT / 'concepts/rig/art-src/bully2'

BOXES = {  # name: (x0, y0, x1, y1) on the sheet; the largest connected piece inside is kept
    'v2_arm_upper': (25, 393, 186, 490), 'v2_arm_fore': (36, 510, 183, 582),
    'v2_paw_open': (308, 380, 423, 456), 'v2_paw_flat': (444, 380, 542, 453), 'v2_paw_grip': (565, 380, 659, 455),
    'v2_paw_hook': (305, 498, 410, 575), 'v2_paw_relax': (445, 505, 542, 576), 'v2_paw_point': (569, 493, 663, 573),
    'v2_bow_a': (731, 380, 816, 574), 'v2_bow_b': (849, 380, 918, 565), 'v2_riser': (955, 424, 996, 524),
    'v2_arrow_flight': (1039, 399, 1276, 440), 'v2_arrow_stuck': (1094, 494, 1218, 562),
    'v2_eyes_closed_l': (1342, 397, 1404, 426), 'v2_eyes_closed_r': (1428, 397, 1483, 425),
    'v2_eyes_blink_l': (1332, 499, 1402, 528), 'v2_eyes_blink_r': (1432, 499, 1498, 527),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rgb = np.array(Image.open(SHEET).convert('RGB')).astype(np.float32)
    out = matte.matte(rgb, None, tol=26)  # RGBA float
    for name, (x0, y0, x1, y1) in BOXES.items():
        a = out[y0:y1, x0:x1].copy()
        solid = a[..., 3] > 40
        lab, n = ndi.label(ndi.binary_dilation(solid, iterations=2))
        if n == 0:
            print('empty', name)
            continue
        sizes = ndi.sum(solid, lab, range(1, n + 1))
        keep = lab == (1 + int(np.argmax(sizes)))
        keep = ndi.binary_dilation(keep, iterations=2)
        a[..., 3] *= keep
        im = Image.fromarray(a.astype(np.uint8))
        bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
        im = im.crop(bb)
        im.save(OUT / f'{name}.png')
        print(name, im.size)

    # four flap frames of the same bird (already transparent); keep the alpha, trim to content
    for i in range(1, 5):
        im = Image.open(ROOT / f'docs/bullzeye_art_kit_v2/additional_candidates/bird_{i}.png').convert('RGBA')
        a = np.array(im)
        a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])  # drop residual haze
        im = Image.fromarray(a)
        im = im.crop(im.getchannel('A').getbbox())
        im.save(OUT / f'v2_bird_{i}.png')
        print(f'v2_bird_{i}', im.size)


main()
