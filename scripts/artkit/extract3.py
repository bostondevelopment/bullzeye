"""Stage 1 for the V3 kit: clean the candidate crops in docs/bullzeye_art_kit_v3/ into transparent masters.

The V3 candidates are native-resolution crops that still carry neighbouring fragments (parts of the next object) and,
for the small props and effects, a baked white haze. Each is composited over white, matted (same matte as V1/V2), and
reduced to its largest connected piece. Output: concepts/rig/art-src/bully3/v3_<name>.png. Only candidates the rig can
use are extracted; the rest are rejected in docs/art-v3-integration.md.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).parent))
import matte  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
KIT = ROOT / 'docs/bullzeye_art_kit_v3'
OUT = ROOT / 'concepts/rig/art-src/bully3'

FILES = {
    'batch_a': ['feather', 'torso', 'hem', 'leg_front', 'tail', 'quiver', 'hat', 'head_base'],
    'batch_b': ['bow_limb_upper', 'bow_limb_lower', 'bow_riser', 'arrow_hole'],
    'batch_d': ['fx_anger', 'fx_exclaim_burst', 'fx_sparkle', 'fx_speed_lines', 'fx_stars_reference', 'fx_sweat_drop',
                'fx_sweat_splash', 'fx_tear'],
}
HAZY = {'batch_b', 'batch_d'}


def clean(path, hazy, multi=False):
    im = Image.open(path).convert('RGBA')
    a = np.array(im)
    if hazy:  # composite over white, then matte the haze away
        al = a[..., 3:4].astype(np.float32) / 255
        rgb = a[..., :3].astype(np.float32) * al + 255 * (1 - al)
        a = matte.matte(rgb, None, tol=26)
    else:
        a = a.astype(np.float32)
        a[..., 3] = np.where(a[..., 3] < 24, 0, a[..., 3])
    solid = a[..., 3] > 40
    lab, n = ndi.label(ndi.binary_dilation(solid, iterations=2))
    sizes = ndi.sum(solid, lab, range(1, n + 1))
    if multi:  # effects are several pieces: keep everything that is not a speck
        keep = ndi.binary_dilation(np.isin(lab, 1 + np.nonzero(sizes >= 0.03 * sizes.max())[0]), iterations=2)
    else:
        keep = ndi.binary_dilation(lab == (1 + int(np.argmax(sizes))), iterations=2)
    a[..., 3] *= keep
    out = Image.fromarray(a.astype(np.uint8))
    return out.crop(out.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for batch, names in FILES.items():
        for n in names:
            im = clean(KIT / batch / f'{n}.png', batch in HAZY, multi=n.startswith('fx_'))
            im.save(OUT / f'v3_{n}.png')
            print(f'v3_{n}', im.size)


main()
