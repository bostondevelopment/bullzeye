"""Build the 'bully5' set: bully4 with the V5 scenery, and the scene grounded and lit to match it.

The V5 backgrounds are complete opaque composites at the full stage size (1200x990 = 400x330 u at 3 px/u). They replace both scenery
parts one for one, so no old layer is left underneath. The character, face, bow, target face and effects are bully4's files, untouched.

Run order: ..., build_bully4.py, build_bully5.py. Calibration: art-src/bully5/calibration.json.
"""
import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).parent))
from artset import ROOT, ArtBuild  # noqa: E402

build = ArtBuild('bully5')  # stops here, before any write, if manifest.json was edited by hand
KIT = ROOT / 'docs/bullzeye_art_kit_v5'
BASE = ROOT / 'concepts/rig/art/bully4'
OUT = build.out
U = 1.75
W, H, PXU = 1200, 990, 3.0
GROUND = 298.0  # stage u; 894 px in the layout guide
man = json.loads((BASE / 'manifest.generated.json').read_text())
parts = man['parts']

day = Image.open(KIT / 'background_day.png').convert('RGB')
assert day.size == (W, H), day.size


def night_grade(im):
    """Moonlight grade from the day painting (same geometry). The kit's own night keeps a saturated royal-blue daytime sky and green
    leaves; this one lowers the sky, cools the greens and keeps the clearing a little lighter so the character stands out."""
    a = np.array(im).astype(np.float32) / 255
    lum = (a * (0.30, 0.59, 0.11)).sum(-1, keepdims=True)
    a = lum + (a - lum) * 0.50
    a = a ** 1.22 * np.array([0.40, 0.52, 0.80], np.float32)
    a += np.array([0.012, 0.022, 0.062], np.float32)
    yy, xx = np.mgrid[:H, :W].astype(np.float32)
    sky = np.clip(1 - yy / 420, 0, 1)[..., None]
    a *= 1 - 0.30 * sky
    pool = np.exp(-(((xx - 560) / 520) ** 2 + ((yy - 800) / 190) ** 2))[..., None]
    a *= 1 + 0.30 * pool
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def day_grade(im):
    """A little air over the distance (above the clearing), so the hills and castles sit behind the face and target. No blur."""
    a = np.array(im).astype(np.float32)
    yy = np.mgrid[:H, :W][0].astype(np.float32)
    k = np.clip((690 - yy) / 120, 0, 1)[..., None]
    lum = (a * (0.30, 0.59, 0.11)).sum(-1, keepdims=True)
    soft = (lum + (a - lum) * 0.80) * 0.86 + np.array([214, 230, 244], np.float32) * 0.14
    return Image.fromarray((a * (1 - k) + soft * k).clip(0, 255).astype(np.uint8))


WASH = ((22, 34, 84), 0.17)  # drawn by the rig over the whole stage at night; the scene is graded brighter to allow for it


def scene(name, im, quality):
    im.save(OUT / f'{name}.webp', 'WEBP', quality=quality, method=6)
    parts[name] = {'name': name, 'container': 'env', 'file': f'{name}.webp', 'size': [W, H], 'pivot': [0, 0], 'pos': [0, 0],
                   'scale': round(U / PXU, 5), 'rot': 0.0, 'z': 1, 'visible': True, 'theme': name.rsplit('_', 1)[1]}


day_im, night_im = day_grade(day), night_grade(day)
night_im = Image.fromarray(((np.array(night_im).astype(np.float32) - np.array(WASH[0]) * WASH[1]) / (1 - WASH[1])).clip(0, 255).astype(np.uint8))
man['nightWash'] = {'color': 'rgb(%d,%d,%d)' % WASH[0], 'opacity': WASH[1]}
scene('env_scene_day', day_im, 76)
scene('env_scene_night', night_im, 80)

# The right foot lands on the foreground boulder. A cut-out of that boulder, in register, goes in front of the foot. Its edge follows
# the painted rock, so it is invisible everywhere else. This is the only piece lifted from the scene.
ROCK = [(986, 942), (1016, 898), (1042, 886), (1064, 877), (1088, 868), (1104, 870), (1132, 876), (1160, 882), (1178, 900), (1198, 922), (1198, 960), (986, 960)]
RBOX = (1024, 862, 1172, 950)
rock_mask = Image.new('L', (W * 4, H * 4))
ImageDraw.Draw(rock_mask).polygon([(x * 4, y * 4) for x, y in ROCK], fill=255)
rock_mask = rock_mask.resize((W, H), Image.LANCZOS)
for theme, src in (('day', day_im), ('night', night_im)):
    r = src.convert('RGBA')
    r.putalpha(rock_mask)
    name = f'env_rock_{theme}'
    r.crop(RBOX).save(OUT / f'{name}.webp', 'WEBP', quality=88, method=6)
    parts[name] = {'name': name, 'container': 'stand', 'file': f'{name}.webp', 'size': [RBOX[2] - RBOX[0], RBOX[3] - RBOX[1]], 'pivot': [0, 0],
                   'pos': [round(RBOX[0] / PXU, 3), round(RBOX[1] / PXU, 3)], 'scale': round(U / PXU, 5), 'rot': 0.0, 'z': 9, 'visible': True, 'theme': theme}

# ------------------------------------------------------------------------------------------ grounding
# V4's stand stopped 11 u above the guide's ground line. Feet and hooves now share it.
STAND = ROOT / 'concepts/rig/art-src/bully4'
LEG = 1.72  # px per u of the stand art
EDGE = np.array([58, 34, 18], np.float32)


def tone(im, mul, sat):
    a = np.array(im).astype(np.float32)
    g = a[..., :3].mean(-1, keepdims=True)
    a[..., :3] = (g + (a[..., :3] - g) * sat) * np.array(mul, np.float32)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def clean_edge(im):
    """The stand's outline is one broken pixel wide. Smooth the silhouette and give it one continuous contour. Work is done at 2x so
    the new edge is smooth; the wood itself gains no detail."""
    im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS)
    a = np.pad(np.array(im).astype(np.float32), ((6, 6), (6, 6), (0, 0)))
    m = ndi.binary_opening(ndi.binary_closing(a[..., 3] > 110, iterations=3), iterations=3)
    core = ndi.binary_erosion(m, iterations=6)  # past the broken outline
    idx = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
    rgb = a[..., :3][idx[0], idx[1]]
    sm = ndi.gaussian_filter(m.astype(np.float32), 2.0)
    line = np.clip((0.90 - sm) / 0.22, 0, 1)[..., None]
    return Image.fromarray(np.dstack([rgb * (1 - line) + EDGE * line, np.clip((sm - 0.32) * 4, 0, 1) * 255]).clip(0, 255).astype(np.uint8))


def stand(name, im, pivot, pos, z):
    im = clean_edge(tone(im, (0.86, 0.84, 0.92), 0.92))
    im.save(OUT / f'{name}.webp', 'WEBP', quality=86, alpha_quality=95, method=6)
    parts[name].update({'size': list(im.size), 'pivot': [6 + 2 * pivot[0], 6 + 2 * pivot[1]], 'pos': [round(v, 2) for v in pos],
                        'scale': round(U / (LEG * 2), 4), 'z': z})


leg_l, leg_r, bar = (Image.open(STAND / f'v4_{n}.png').convert('RGBA') for n in ('stand_leg_l', 'stand_leg_r', 'stand_bar'))
bx = man['board']['center'][0]
stand('stand_leg_l', leg_l, (0, leg_l.height), (bx - 88, GROUND - 1), 2)
stand('stand_leg_r', leg_r, (leg_r.width, leg_r.height), (bx + 88, GROUND - 1), 2)
# the crossbar was shorter than the gap between the legs. Its plain middle is lengthened (ends and bolts are not), and it is bolted across the front.
CAP, WANT = 40, round(146 * LEG)
mid = bar.crop((CAP, 0, bar.width - CAP, bar.height)).resize((WANT - 2 * CAP, bar.height), Image.LANCZOS)
long = Image.new('RGBA', (WANT, bar.height))
long.paste(bar.crop((0, 0, CAP, bar.height)), (0, 0))
long.paste(mid, (CAP, 0))
long.paste(bar.crop((bar.width - CAP, 0, bar.width, bar.height)), (WANT - CAP, 0))
stand('stand_bar', long, (WANT / 2, bar.height / 2), (bx, 268), 3)


def shadow(name, w, h, blobs, alpha, pos, colour=(38, 26, 14)):
    """Contact shadow: `blobs` are (x, y, rx, ry, strength) in u inside a w x h u image."""
    yy, xx = np.mgrid[: int(h * 2), : int(w * 2)].astype(np.float32) / 2
    s = np.zeros_like(xx)
    for bx, by, rx, ry, k in blobs:
        s = np.maximum(s, k * np.clip(1.15 - np.hypot((xx - bx) / rx, (yy - by) / ry), 0, 1))
    s = ndi.gaussian_filter(s, 1.6) * alpha * 255
    im = Image.fromarray(np.dstack([np.zeros(s.shape + (3,)) + colour, s]).clip(0, 255).astype(np.uint8))
    im.save(OUT / f'{name}.webp', 'WEBP', quality=80, method=6)
    parts[name] = {'name': name, 'container': 'stand', 'file': f'{name}.webp', 'size': list(im.size), 'pivot': [im.width / 2, im.height / 2],
                   'pos': list(pos), 'scale': round(U / 2, 4), 'rot': 0.0, 'z': 0, 'visible': True}


# sun from the upper left: a wide soft pool drifting right, and a tight dark contact under each foot
shadow('stand_shadow', 250, 40, [(132, 21, 112, 13, 0.62), (50, 19, 27, 6, 1.0), (206, 19, 27, 6, 1.0)], 0.78, (bx + 3, GROUND))
man['shadow'] = {'color': '#26180c', 'strength': 1, 'ry': 9.5, 'widen': 1.32}

for f in {p['file'] for p in parts.values()}:
    if not (OUT / f).exists():
        shutil.copy(BASE / f, OUT / f)
man['layout']['mobile']['view'] = [0, 0, 400, 330]  # the whole scene: V4 cropped the top 8 u, which clipped the feather on a hop
man['ringMode'] = 'aligned'  # preview default; ?ring= selects any other
man['note'] = 'bully4 with the V5 scenery, stand on the guide ground line, contact shadows. See docs/art-v5-integration.md.'
build.commit(man)
