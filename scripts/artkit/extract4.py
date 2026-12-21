"""Stage 1 for the V4 kit: cut transparent masters from the ORIGINAL V4 sheets and the approved hero.

The kit's individual crops are not used: several are cut through (mouths, crossbar), have holes (closed eyes) or carry haze.
Everything here is native resolution; nothing is enlarged. Output: concepts/rig/art-src/bully4/v4_<name>.png

  sheet H   a_clean_high_detail...png   three-quarter head, horn, hat with feather
  sheet K   a_highly_detailed...png     eye pairs, mouths, target stand, effects, arrow hole
  hero      hero.png                    the bow limbs (about 3.4 px/u; every kit's own bow is 1 to 2.3)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).parent))
import matte  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / 'docs/bullzeye_art_kit_v4/reference'
OUT = ROOT / 'concepts/rig/art-src/bully4'
OUT.mkdir(parents=True, exist_ok=True)
H = np.array(Image.open(REF / 'a_clean_high_detail_digital_illustration_png_spri.png').convert('RGB')).astype(np.float32)
K = np.array(Image.open(REF / 'a_highly_detailed_game_asset_kit_layout_on_a_trans.png').convert('RGB')).astype(np.float32)
HERO = np.array(Image.open(REF / 'hero.png').convert('RGB')).astype(np.float32)


def crop(a, box):
    return a[box[1]:box[3], box[0]:box[2]].copy()


def pieces(a, keep=0.0):
    """Drop every connected piece smaller than `keep` x the largest (keep=0: only the largest stays)."""
    solid = a[..., 3] > 40
    lab, n = ndi.label(solid, structure=np.ones((3, 3)))
    size = ndi.sum(solid, lab, range(1, n + 1))
    ok = size >= size.max() * keep if keep else size == size.max()
    a = a.copy()
    a[..., 3] *= ndi.binary_dilation(np.isin(lab, 1 + np.nonzero(ok)[0]), iterations=2)
    return a


def save(name, a, trim=True):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if trim:
        im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    im.save(OUT / f'v4_{name}.png')
    print(f'{name:16s}', im.size)
    return im


def cut(name, src, box, keep=0.0, tol=22):
    return save(name, pieces(matte.matte(crop(src, box), None, tol=tol).astype(np.float32), keep))


def solid_cut(name, src, box, keep=0.0, sat=62, dark=135, hole=60, drop=None, trim=True):
    """Matte for strongly coloured art that sits in a tinted glow (sheet K) or beside pale strings (hero): a pixel is art if it is
    saturated or dark. Small enclosed pale spots (highlights, bolts) are kept."""
    a = crop(src, box)
    chroma, lum = a.max(-1) - a.min(-1), a.mean(-1)
    m = (chroma > sat) | (lum < dark)
    if drop is not None:
        m &= ~drop(*np.meshgrid(np.arange(box[0], box[2]), np.arange(box[1], box[3])))
    m = ndi.binary_dilation(ndi.binary_opening(m, iterations=1), iterations=1) & m
    lab, n = ndi.label(~m)
    size = ndi.sum(~m, lab, range(1, n + 1))
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    m |= np.isin(lab, [i + 1 for i in np.nonzero(size < hole)[0] if i + 1 not in edge])
    core = ndi.binary_erosion(m, iterations=1)
    idx = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
    al = np.clip(ndi.gaussian_filter(m.astype(np.float32), 0.7) * 1.3 - 0.2, 0, 1)
    out = np.where(core[..., None], a, a[idx[0], idx[1]])
    return save(name, pieces(np.dstack([out, al * 255]), keep), trim=trim)


def poly_cut(name, src, pts):
    """Hand-placed outline, for shapes whose colours blend into the skin around them."""
    x0, y0 = int(min(p[0] for p in pts)) - 3, int(min(p[1] for p in pts)) - 3
    x1, y1 = int(max(p[0] for p in pts)) + 4, int(max(p[1] for p in pts)) + 4
    k = 8
    im = Image.new('L', ((x1 - x0) * k, (y1 - y0) * k), 0)
    ImageDraw.Draw(im).polygon([((x - x0) * k, (y - y0) * k) for x, y in pts], fill=255)
    al = np.array(im.filter(ImageFilter.GaussianBlur(k * 0.7)).resize((x1 - x0, y1 - y0), Image.BOX)).astype(np.float32)
    save(name, np.dstack([crop(src, (x0, y0, x1, y1)), al]))


# ------------------------------------------------------------------------------------------ head (sheet H, full-sheet coordinates)
HB = (0, 20, 900, 870)
head = pieces(matte.matte(crop(H, HB)).astype(np.float32))
# The neutral mouth line is painted into the muzzle. Lift it as its own overlay, then heal the skin under it, so the other
# mouths can be swapped in while the painted muzzle, nostrils and ring stay as they are.
mx0, my0, mx1, my1 = 632, 636, 834, 706
rgb = head[..., :3]
yy, xx = np.mgrid[: head.shape[0], : head.shape[1]]
X, Y = xx + HB[0], yy + HB[1]
line_y = np.interp(X, [632, 660, 700, 760, 800, 834], [656, 668, 676, 672, 671, 674])
d = np.abs(Y - line_y)
zone = (X >= mx0) & (X < mx1) & (d < 15)
press = head.copy()
soft = np.clip((15 - d) / 6, 0, 1) * np.clip((X - mx0) / 10, 0, 1) * np.clip((mx1 - X) / 5, 0, 1)
press[..., 3] = np.where(zone, soft * 255, 0)
save('mouth_press', press[my0 - HB[1]:my1 - HB[1], mx0 - HB[0]:mx1 - HB[0]], trim=False)
fill = rgb.copy()
smooth = np.dstack([ndi.gaussian_filter(rgb[..., c], 3) for c in range(3)])
col_top, col_bot = np.round(line_y - 17).astype(int) - HB[1], np.round(line_y + 17).astype(int) - HB[1]
xi = xx
t = np.clip((Y - (line_y - 17)) / 34, 0, 1)[..., None]
top = smooth[np.clip(col_top, 0, rgb.shape[0] - 1), xi]
bot = smooth[np.clip(col_bot, 0, rgb.shape[0] - 1), xi]
tex = rgb - np.dstack([ndi.gaussian_filter(rgb[..., c], 4) for c in range(3)])  # borrow the brush grain from the cheek beside it
grain = np.roll(tex, (0, 0), (0, 1))[np.clip(yy + 62, 0, rgb.shape[0] - 1), np.clip(xx - 60, 0, rgb.shape[1] - 1)]
healed = top * (1 - t) + bot * t + np.clip(grain, -10, 10)
w = np.where((X >= mx0 - 4) & (X < mx1), np.clip((17 - d) / 4, 0, 1) * np.clip((X - mx0 + 4) / 8, 0, 1) * np.clip((mx1 - X) / 4, 0, 1), 0)[..., None]
head[..., :3] = fill * (1 - w) + healed * w
# the fur tips at the back are painted against white and end in pale streaks; warm them so they do not frost on a dark scene
inside = ndi.distance_transform_edt(head[..., 3] > 128)
frost = np.clip((head[..., 2] - 80) / 90, 0, 1) * np.clip((46 - inside) / 20, 0, 1) * ((X < 420) & (Y > 510) | (X < 270) & (Y < 335))
head[..., :3] = head[..., :3] * (1 - 0.85 * frost[..., None]) + np.array([176, 96, 40]) * 0.85 * frost[..., None]
save('head', head, trim=False)  # untrimmed: head pixel (x, y) is sheet H pixel (x, y + 20)

cut('horn', H, (930, 20, 1250, 375))
hf = pieces(matte.matte(crop(H, (1060, 365, 1735, 862))).astype(np.float32))
hx, hy = np.meshgrid(np.arange(1060, 1735), np.arange(365, 862))
r, g = hf[..., 0], hf[..., 1]
red = (r > 1.75 * g) & (r > 90) & (hy < 692)
red = ndi.binary_opening(red, iterations=2)
lab, n = ndi.label(red)
red = lab == 1 + int(np.argmax(ndi.sum(red, lab, range(1, n + 1))))
red = ndi.binary_fill_holes(ndi.binary_dilation(red, iterations=5))
green = (g > r * 0.98) & (hy > 520)
quill = (hx > 1606) & (hx < 1636) & (hy >= 676) & (hy < 716)
fm = (red & ~ndi.binary_dilation(green, iterations=1)) | (quill & ~green)
fe = hf.copy()
fe[..., 3] *= fm
save('feather', pieces(fe))
ha = hf.copy()
ha[..., 3] *= ~(fm & (hy < 722)) | (hy > 690) & (hx < 1606)
save('hat', pieces(ha))

# ------------------------------------------------------------------------------------------ eyes (sheet K): one image per eye, brows included
EYES = {'open_n': (300, 152, 362, 222), 'open_f': (368, 152, 424, 222), 'angry_n': (442, 144, 507, 222), 'angry_f': (507, 144, 558, 222),
        'wide_n': (574, 142, 636, 222), 'wide_f': (644, 142, 706, 222), 'focus_n': (720, 150, 783, 220), 'focus_f': (783, 150, 838, 220)}
for n, b in EYES.items():  # the eye white is cream, the paper is neutral grey-white, so chroma separates them
    solid_cut(f'eye_{n}', K, b, sat=19, dark=185, hole=9999)


def ink(name, box, lo=60, hi=150):
    """Keep only the dark strokes (lash arcs, thin mouth lines): alpha from darkness, colour from the stroke's core."""
    a = crop(K, box)
    lum = a.mean(-1)
    al = np.clip((hi - lum) / (hi - lo), 0, 1)
    core = lum < lo + 25
    idx = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
    return save(name, pieces(np.dstack([a[idx[0], idx[1]], al * 255])))


for n, b in {'arc_n': (858, 176, 922, 206), 'arc_f': (930, 176, 994, 206), 'arcbrow_n': (858, 145, 918, 176), 'arcbrow_f': (936, 145, 992, 176)}.items():
    ink(n, b, 70, 185)
for n, b in {'brow_a': (1182, 155, 1240, 184), 'brow_b': (1294, 157, 1352, 186)}.items():
    cut(n, K, b, tol=26)

# ------------------------------------------------------------------------------------------ mouths (sheet K): the mouth only, no muzzle
ink('mouth_smile', (40, 266, 116, 296), 70, 150)
ink('mouth_frown', (862, 290, 906, 304), 70, 150)


poly_cut('mouth_grin', K, [(171, 291), (176, 290), (184, 294), (196, 297.3), (210, 297.3), (221, 294.5), (228, 291), (231, 294), (229, 296),
                           (224, 301), (218, 307), (208, 309.5), (196, 309), (186, 305), (179, 298)])
poly_cut('mouth_laugh', K, [(290, 286), (295, 283.5), (304, 285), (312, 287), (322, 289), (332, 288.5), (340, 286), (346, 286), (348, 289),
                            (343, 292), (340, 300), (335, 308), (327, 312.5), (318, 313), (307, 309), (299, 301), (295, 293)])
poly_cut('mouth_o', K, [(431, 303), (431, 298), (434, 292.5), (439, 290.5), (443.5, 292), (445, 297), (443, 303), (438, 307.5), (433.5, 306.5)])
poly_cut('mouth_grit', K, [(517, 297), (519, 292), (524, 290), (540, 291), (555, 290.5), (566, 289), (572, 289.5), (572, 295), (570, 303),
                           (565, 307.5), (545, 308.5), (528, 308), (520, 305), (517, 301)])
poly_cut('mouth_wail', K, [(743, 307), (744, 300), (749, 293), (757, 288.5), (768, 286.5), (780, 288), (788, 293), (790, 300), (789, 304),
                           (785, 307), (776, 304.5), (766, 303.5), (755, 306), (747, 309)])

# ------------------------------------------------------------------------------------------ props and effects (sheet K)
solid_cut('stand_leg_l', K, (985, 530, 1090, 712), drop=lambda x, y: (x > 1073) & (y > 637))
solid_cut('stand_leg_r', K, (1210, 530, 1310, 712), drop=lambda x, y: (x < 1233) & (y > 637))
solid_cut('stand_bar', K, (1072, 636, 1234, 680), hole=200)
cut('arrow_hole', K, (632, 550, 764, 692), tol=30)
for n, b in {'fx_splash': (955, 250, 1032, 324), 'fx_drop': (1042, 254, 1102, 330), 'fx_anger': (1110, 250, 1182, 324),
             'fx_sparkle': (1272, 248, 1334, 324), 'fx_stars': (1336, 246, 1428, 324), 'fx_burst': (1444, 244, 1528, 326)}.items():
    solid_cut(n, K, b, keep=0.03, dark=120, sat=36 if n == 'fx_burst' else 62,
              hole=300 if n in ('fx_drop', 'fx_splash') else 5 if n == 'fx_burst' else 45)

# ------------------------------------------------------------------------------------------ bow limbs (hero): above and below the gripping hand
for n, b in {'limb_upper': (452, 150, 622, 379), 'limb_lower': (474, 471, 626, 688)}.items():
    solid_cut(n, HERO, b, sat=70, dark=130, trim=False,
              drop=lambda x, y: ((x < 473) & (y > 202) & (y < 230)) | ((x < 489) & (y > 600) & (y < 637)))  # untrimmed so hero coordinates stay usable
