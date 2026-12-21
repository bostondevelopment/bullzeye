"""Stage 2 for the V4 kit: build the 'bully4' set.

Starts from the generated 'bully3' set and replaces the head, face, hat, horns, feather, bow limbs, target face, stand, arrow hole
and effects. Everything else (body, arms, paws, arrow, bird, scenery) stays as it is in bully3.
What was rejected, and why, is in docs/art-v4-integration.md.

Run order: extract*.py, build_bully.py, build_bully.py --v2, build_bully3.py, extract4.py, build_bully4.py
Tune pivots and markers in the pivot tool and save art-src/bully4/calibration.json; it is merged on every build.
"""
import json
import math
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).parent))
from artset import ROOT, ArtBuild  # noqa: E402

build = ArtBuild('bully4')  # stops here, before any write, if manifest.json was edited by hand
SRC, OUT = build.src, build.out
BASE = ROOT / 'concepts/rig/art/bully3'
U = 1.75
man = json.loads((BASE / 'manifest.generated.json').read_text())
parts, mk = man['parts'], man['markers']


def ld(n):
    return Image.open(SRC / f'v4_{n}.png').convert('RGBA')


def put(name, im, pivot, pxu, pos, z, container='head', max_pxu=5.0, **kw):
    """`pxu` is the image's own pixels per rig unit. Art denser than max_pxu is reduced for the runtime file, never enlarged."""
    if pxu > max_pxu:
        k = max_pxu / pxu
        size = (max(1, round(im.width * k)), max(1, round(im.height * k)))
        pivot, im, pxu = (pivot[0] * k, pivot[1] * k), im.resize(size, Image.LANCZOS), max_pxu
    im.save(OUT / f'{name}.webp', 'WEBP', quality=88, alpha_quality=95, method=6)
    parts[name] = {'name': name, 'container': container, 'file': f'{name}.webp', 'size': list(im.size), 'pivot': [round(v, 1) for v in pivot],
                   'pos': [round(v, 2) for v in pos], 'scale': round(U / pxu, 4), 'rot': 0.0, 'z': z, 'visible': True, **kw}


def tone(im, mul, sat=1.0):
    a = np.array(im).astype(np.float32)
    g = a[..., :3].mean(-1, keepdims=True)
    a[..., :3] = (g + (a[..., :3] - g) * sat) * np.array(mul, np.float32)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


# ------------------------------------------------------------------------------------------ head
# HS: head-sheet pixels per u. at(x, y): head-sheet pixel -> char-space u. The neck pivot sits inside the chin fur.
HS = 8.8
NECK = tuple(mk['neck'])
NX, NY = 452, 742


def at(x, y):
    return (NECK[0] + (x - NX) / HS, NECK[1] + (y - NY) / HS)


head = np.array(ld('head'))  # head pixel (x, y) is sheet pixel (x, y + 20)
hat = tone(ld('hat'), (0.80, 0.93, 1.12), 0.92)  # its yellow-green is pulled to the vest's green
HAT_ROT, HAT_PXU, HAT_AT = -3, 8.1, (470, 128)  # degrees, px per u, sheet pixel under the hat's centre
# hair above the brim line would stick out over the hat, so it is removed where the hat covers it
k = HS / HAT_PXU
hr = hat.resize((round(hat.width * k), round(hat.height * k)), Image.LANCZOS).rotate(-HAT_ROT, expand=True, resample=Image.BICUBIC)
cover = np.zeros(head.shape[:2], np.float32)
hx, hy = round(HAT_AT[0] - hr.width / 2), round(HAT_AT[1] - 20 - hr.height / 2)
ha = np.array(hr.getchannel('A')).astype(np.float32) / 255
y0, x0 = max(0, -hy), max(0, -hx)
sub = ha[y0:, x0:][: cover.shape[0] - max(0, hy), : cover.shape[1] - max(0, hx)]
cover[max(0, hy): max(0, hy) + sub.shape[0], max(0, hx): max(0, hx) + sub.shape[1]] = sub
solid = cover > 0.6
under = np.cumsum(solid[::-1], axis=0)[::-1] > 0  # this pixel has hat at or below it in its column
head[..., 3] = np.where(under, 0, head[..., 3])
keep = ndi.binary_dilation(solid, iterations=1)
orig = np.array(ld('head'))[..., 3]
head[..., 3] = np.where(solid & ndi.binary_erosion(solid, iterations=6) & ~under, orig, head[..., 3])
band = under & ndi.binary_dilation(~under, iterations=26) & solid  # keep a strip tucked behind the brim's lower edge
head[..., 3] = np.where(band, orig, head[..., 3])
put('head', Image.fromarray(head), (NX, NY - 20), HS, NECK, 4, group='head')
put('hat', hat, (hat.width / 2, hat.height / 2), HAT_PXU, at(*HAT_AT), 8, group='head')
parts['hat']['rot'] = HAT_ROT

horn = ld('horn')
put('horn_near', horn, (240, 262), 12.4, at(262, 322), 8.5, group='head')
far = tone(horn.transpose(Image.FLIP_LEFT_RIGHT), (0.93, 0.92, 0.92))
put('horn_far', far, (50, 262), 16, at(748, 262), 3, group='head')

fea = ld('feather')
put('feather', fea, (fea.width - 17, fea.height - 6), 7.4, at(318, 92), 7.5, group='head/feather')
mk['feather'] = [round(v, 2) for v in at(318, 92)]

# ------------------------------------------------------------------------------------------ face
# Each eye image already has its brow. The brow layer is only used for the sad pose; the driver's other brow names match no part,
# so nothing is drawn twice. FN / FF: near and far eye centres (sheet pixels); the far eye is narrowed for the three-quarter turn.
for n in [n for n in parts if n.startswith('face_') and parts[n]['face'] != 'extra']:
    del parts[n]
EK = 2.62  # head-sheet pixels per eye-sheet pixel, so the eyes are HS / EK = 3.5 px per u
FN, FF, FAR_W = (572, 372), (722, 366), 0.70
CW, CH = 130, 92
CX, CY = 65, 56
EYE_C = (645, 369)


def place(canvas, im, centre, w=1.0, dy=0.0, base='bottom'):
    im = im if w == 1.0 else im.resize((max(1, round(im.width * w)), im.height), Image.LANCZOS)
    x = CX + (centre[0] - EYE_C[0]) / EK - im.width / 2
    y = CY + (centre[1] - EYE_C[1]) / EK + dy - (im.height if base == 'bottom' else im.height / 2)
    canvas.alpha_composite(im, (round(x), round(y)))


def eyes(name, near, far, dy=22):
    c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    place(c, far, FF, FAR_W, dy)
    place(c, near, FN, 1.0, dy)
    put(f'face_eye_{name}', c, (CX, CY), HS / EK, at(*EYE_C), 6, group='head', anchor='eye', face='eye')


def arc(which, flip, brow):
    """Closed eye from the lash arc alone: the sheet's pale lids are dropped so the head's own fur shows. flip = resting lid."""
    a, b = np.array(ld(f'arc_{which}')), ld(f'arcbrow_{which}')
    col = np.arange(a.shape[1]) if which == 'n' else np.arange(a.shape[1])[::-1]
    a[..., 3] = a[..., 3] * np.clip((col - 9) / 4, 0, 1)[None, :]  # the hero has no lashes: fade the flourish at the outer end
    a = Image.fromarray(a)
    c = Image.new('RGBA', (66, 56), (0, 0, 0, 0))
    a = a.transpose(Image.FLIP_TOP_BOTTOM) if flip else a
    c.alpha_composite(a, ((66 - a.width) // 2, 32))
    if brow:
        c.alpha_composite(b, ((66 - b.width) // 2, 0 if not flip else 4))
    return c


eyes('open', ld('eye_open_n'), ld('eye_open_f'))
eyes('focus', ld('eye_focus_n'), ld('eye_focus_f'))
eyes('wide', ld('eye_wide_n'), ld('eye_wide_f'), 25)
br = [im.resize((round(im.width * 0.9), round(im.height * 0.84)), Image.LANCZOS) for im in (ld('eye_wide_n'), ld('eye_wide_f'))]
eyes('bright', br[0], br[1], 21)  # raised brows at a calmer size, for the pleased tiers
eyes('angry', ld('eye_angry_n'), ld('eye_angry_f'))
eyes('happy', arc('n', False, True), arc('f', False, True), 14)
eyes('blink', arc('n', True, True), arc('f', True, True), 18)
eyes('squeeze', arc('n', True, False), arc('f', True, False), 14)


def lidded(which):
    """Sad eye: the open eye with its brow and upper part cut along a slope that falls to the outside."""
    im = ld(f'eye_open_{which}')
    a = np.array(im)
    yy, xx = np.mgrid[: a.shape[0], : a.shape[1]]
    t = xx / a.shape[1] if which == 'n' else 1 - xx / a.shape[1]
    a[..., 3] = np.where(yy < 25 - 9 * t, 0, a[..., 3])
    return Image.fromarray(a)


eyes('sad', lidded('n'), lidded('f'))
c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
place(c, ld('brow_b').transpose(Image.FLIP_LEFT_RIGHT).rotate(-4 + 20, expand=True, resample=Image.BICUBIC), FN, 1.0, -9, 'mid')
place(c, ld('brow_b').rotate(4 - 20, expand=True, resample=Image.BICUBIC), FF, FAR_W, -9, 'mid')
put('face_brow_sad', c, (CX, CY), HS / EK, at(*EYE_C), 7, group='head', anchor='brow', face='brow')
mk['eye'] = mk['brow'] = [round(v, 2) for v in at(*EYE_C)]

# mouths: only the mouth, over the head's own muzzle. MK: head-sheet pixels per mouth-sheet pixel
MOUTH_C = (738, 676)
press = ld('mouth_press')
MOUTHS = {'smile': ('smile', 2.9, (-8, -4)), 'grin': ('grin', 3.2, (-8, 8)), 'cheer': ('laugh', 3.5, (-14, 14)), 'tongue': ('laugh', 3.5, (-14, 14)),
          'o': ('o', 3.6, (10, 4)), 'gritted': ('grit', 3.1, (-10, 8)), 'wobble': ('grit', 3.1, (-10, 8)), 'frown': ('frown', 3.4, (-4, 2)),
          'wail': ('wail', 3.3, (-10, 10))}
for name in ('press', 'flat', 'smirk'):
    # the lifted line goes back exactly where it was painted (its crop starts at sheet pixel 632, 636)
    put(f'face_mouth_{name}', press, (MOUTH_C[0] - 632, MOUTH_C[1] - 636), HS, at(*MOUTH_C), 5, group='head', anchor='mouth', face='mouth')
parts['face_mouth_smirk']['rot'] = -5
for name, (src, k, (dx, dy)) in MOUTHS.items():
    im = ld(f'mouth_{src}')
    im = im.resize((round(im.width * 0.92), im.height), Image.LANCZOS)  # slight foreshortening
    put(f'face_mouth_{name}', im, (im.width / 2 - dx / k, im.height / 2 - dy / k), HS / k, at(*MOUTH_C), 5, group='head', anchor='mouth', face='mouth')
    parts[f'face_mouth_{name}']['rot'] = -3
mk['mouth'] = [round(v, 2) for v in at(*MOUTH_C)]

# ------------------------------------------------------------------------------------------ torso: the V3 vest, recut
# bully3 removed the painted sleeves with a colour test, which left pinholes and a see-through gap beside the arm. Here the sleeves
# are cut along their outline and the flank behind the arm is filled with shaded vest green.
def poly(size, pts, blur=0.7):
    im = Image.new('L', (size[0] * 4, size[1] * 4), 0)
    ImageDraw.Draw(im).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    return np.array(im.filter(ImageFilter.GaussianBlur(4 * blur)).resize(size, Image.BOX)).astype(np.float32) / 255


vest = Image.open(ROOT / 'concepts/rig/art-src/bully3/v3_torso.png').convert('RGBA')
a = np.array(vest).astype(np.float32)
SL_L = [(46, 117), (60, 94), (74, 82), (90, 87), (110, 104), (128, 129), (140, 149), (147, 170), (144, 186), (136, 203), (134, 216), (121, 241), (91, 247),
        (60, 246), (-4, 222), (-4, 155), (20, 140)]
SL_R = [(411, 121), (424, 118), (460, 145), (460, 215), (396, 242), (393, 233), (392, 200), (391, 152)]
a[..., 3] *= (1 - poly(vest.size, SL_L)) * (1 - poly(vest.size, SL_R))
FLANK = [(84, 78), (120, 90), (160, 160), (160, 215), (130, 262), (96, 262), (91, 225), (84, 170)]
flank = Image.fromarray(np.dstack([np.zeros(a.shape[:2] + (3,)) + (34, 56, 20), poly(vest.size, FLANK) * 255]).astype(np.uint8))
flank.alpha_composite(Image.fromarray(np.dstack([np.zeros(a.shape[:2] + (3,)) + (50, 80, 28),
                                                 poly(vest.size, [(x + 5, y) for x, y in FLANK], 5) * 255]).astype(np.uint8)))
flank.alpha_composite(Image.fromarray(a.astype(np.uint8)))
put('torso', flank, (235, 0), U / parts['torso']['scale'], parts['torso']['pos'], parts['torso']['z'], container='body', max_pxu=6)

# ------------------------------------------------------------------------------------------ effects
FX = {'sweat_drop': ('fx_drop', 7, (0.5, 0.1)), 'sweat_splash': ('fx_splash', 17, (0.9, 0.9)), 'tear': ('fx_drop', 6, (0.5, 0.1)),
      'anger': ('fx_anger', 14, (0.5, 0.5)), 'sparkle': ('fx_sparkle', 14, (0.5, 0.5)), 'burst': ('fx_burst', 17, (0.5, 0.95)),
      'stars': ('fx_stars', 34, (0.5, 0.5))}
for name, (src, wu, pv) in FX.items():
    im = ld(src)
    anchor = parts[f'face_{name}']['anchor']
    put(f'face_{name}', im, (im.width * pv[0], im.height * pv[1]), im.width / wu, (0, 0), 13, group='head', anchor=anchor, face='extra')
mk.update({'sweat': [round(v, 2) for v in at(420, 330)], 'tear': [round(v, 2) for v in at(560, 440)], 'sparkle': [round(v, 2) for v in at(900, 330)],
           'anger': [round(v, 2) for v in at(860, 250)], 'burst': [round(v, 2) for v in at(745, -5)], 'halo': [round(v, 2) for v in at(450, -50)]})

# ------------------------------------------------------------------------------------------ bow: limbs cut from the hero
# The hero bow is drawn (flexed) and tilted 4.7 degrees with the arrow. `rot` undoes both so the rig's own flex can be applied on top.
BP, GX, GY = 3.35, 595, 424  # hero px per u; grip centre in the hero
for name, src, (bx, by), rot, z in (('bow_limb_upper', 'limb_upper', (452, 150), 13.5, 1), ('bow_limb_lower', 'limb_lower', (474, 471), -9.0, 2)):
    put(name, ld(src), (GX - bx, GY - by), BP, (0, 0), z, container='bow', role='limbUpper' if 'upper' in name else 'limbLower')
    parts[name]['rot'] = rot


def notch(hx, hy, rot):
    x, y, r = (hx - GX) / BP, (hy - GY) / BP, math.radians(rot)
    return [round(x * math.cos(r) - y * math.sin(r), 1), round(x * math.sin(r) + y * math.cos(r), 1)]


man['bow'].update({'notchUpper': notch(473, 199, 13.5), 'notchLower': notch(491, 637, -9.0)})
riser = Image.open(ROOT / 'concepts/rig/art-src/bully3/v3_bow_riser.png').convert('RGBA')
put('bow_riser', tone(riser, (0.93, 0.80, 0.80), 0.92), (riser.width / 2, riser.height / 2), 2.9, (0, 0), 3, container='bow', role='riser')

# ------------------------------------------------------------------------------------------ target face: drawn from the ring geometry
# No kit has a target above about 1 px/u, so the disc is generated from board.ringEdges at 4 px/u: the paint can never disagree with
# the mapping. Colours are sampled from the approved V1 board.
B = man['board']
PX, SS = 4.0, 2
R = B['rimRadius'] + 2
N = int(R * 2 * PX * SS)
yy, xx = np.mgrid[:N, :N]
gx, gy = (xx + 0.5) / (PX * SS) - R, (yy + 0.5) / (PX * SS) - R
rr, th = np.hypot(gx, gy), np.arctan2(gy, gx)
rng = np.random.default_rng(4)
FR, RIM = B['faceRadius'], B['rimRadius']
edges = [e * FR for e in B['ringEdges']]
cols = [(246, 190, 36), (222, 74, 48), (96, 150, 196), (38, 58, 88), (247, 234, 206)]
img = np.zeros((N, N, 3), np.float32)
lo = 0.0
for e, col in zip(edges, cols):
    img[(rr >= lo) & (rr < e)] = col
    lo = e
blotch = ndi.zoom(rng.normal(size=(40, 40)), N / 40, order=3)[:N, :N]
fibre = ndi.gaussian_filter(rng.normal(size=(N, N)), (1.2, 7)) * 9
face = rr < FR
img[face] *= (1 + 0.018 * blotch + 0.016 * fibre)[face][:, None]
wood = rr >= FR
ang = (th + math.pi) / (2 * math.pi)
grain = ndi.zoom(rng.normal(size=(26, 220)), (1, 1), order=0)
gi = np.clip((rr - FR) / (R - FR) * 25, 0, 25)
grain_v = ndi.map_coordinates(ndi.gaussian_filter(grain, (0.7, 1.6)), [gi, ang * 219], order=1)
bev = np.clip((rr - FR) / (RIM - FR), 0, 1)
light = -(np.cos(th) * 0.45 + np.sin(th) * 0.9)  # lit from the upper left
wcol = np.array([206, 148, 62], np.float32)
img[wood] = (wcol * (1 + 0.13 * grain_v + 0.16 * np.sin(bev * math.pi) - 0.10 + 0.13 * light * (bev * 2 - 1))[..., None])[wood]
img *= (1 + 0.05 * -(gx * 0.4 + gy * 0.9) / R)[..., None]


def stroke(r0, w, col, a):
    k = np.clip((w / 2 - np.abs(rr - r0)) * PX + 0.5, 0, 1)[..., None] * a
    img[:] = img * (1 - k) + np.array(col, np.float32) * k


for e in edges[:-1]:
    stroke(e + 1.0, 1.1, (255, 255, 255), 0.20)
    stroke(e, 1.0, (44, 28, 24), 0.85)
shade = np.clip((rr - (FR - 6)) / 6, 0, 1) * np.clip(0.55 + 0.45 * light, 0, 1) * face
img *= (1 - 0.30 * shade)[..., None]
stroke(FR, 2.0, (58, 32, 18), 0.95)
stroke(RIM - 0.8, 1.8, (58, 32, 18), 1.0)
cross = ((np.abs(gx) < 0.75) & (np.abs(gy) < 6)) | ((np.abs(gy) < 0.75) & (np.abs(gx) < 6))
img[cross] = (44, 28, 24)
alpha = np.clip((RIM - rr) * PX * SS + 0.5, 0, 1) * 255
disc = Image.fromarray(np.dstack([np.clip(img, 0, 255), alpha]).astype(np.uint8)).resize((N // SS, N // SS), Image.LANCZOS)
del parts['board_art']
put('board_face', disc, (disc.width / 2, disc.height / 2), PX, B['center'], 2, container='board', role='face')
LEG = 1.72  # px per u of the stand art
WOOD = ((0.86, 0.84, 0.92), 0.92)
gl, gr, gb = (tone(ld(n), *WOOD) for n in ('stand_leg_l', 'stand_leg_r', 'stand_bar'))
FOOT = 287
put('stand_bar', gb, (gb.width / 2, gb.height / 2), LEG, (B['center'][0], 258), 1, container='stand')
put('stand_leg_l', gl, (0, gl.height), LEG, (B['center'][0] - 88, FOOT), 2, container='stand')
put('stand_leg_r', gr, (gr.width, gr.height), LEG, (B['center'][0] + 88, FOOT), 2, container='stand')
sh = np.mgrid[:40, :300]
soft = np.clip(1 - np.hypot((sh[1] - 150) / 150, (sh[0] - 20) / 20), 0, 1) ** 0.8 * 95
put('stand_shadow', Image.fromarray(np.dstack([np.zeros((40, 300, 3)) + (24, 34, 20), soft]).astype(np.uint8)), (150, 20), 1.5, (B['center'][0], FOOT - 1), 0, container='stand')
hole = ld('arrow_hole')
put('arrow_hole', hole, (hole.width / 2, hole.height / 2), hole.width / 15, (0, 0), 3, container='arrow', role='hole')

# ------------------------------------------------------------------------------------------ everything else comes from bully3
for f in {p['file'] for p in parts.values()}:
    if not (OUT / f).exists():
        shutil.copy(BASE / f, OUT / f)
# the longer muzzle needs the raised bow hand further out, or it covers the smile (stage u, see retarget() in bully-pose.js)
man['poses'] = {'bull': {'bow': [180, 150], 'bowRot': -16, 'draw': [34, 138]}, 'inner': {'bow': [178, 172], 'bowRot': -14, 'eye': 'bright'},
                'strong': {'bow': [168, 188], 'bowRot': 2, 'eye': 'bright'}, 'outer': {'bow': [158, 204], 'bowRot': 16}, 'stars': 'sway'}
man['note'] = 'V4 head, face, hat, horns, feather, effects and stand; hero bow limbs; generated target face; the rest from bully3. See docs/art-v4-integration.md.'
build.commit(man)
