"""Draws the V3 layout guides in docs/art-v3-guides/ from the numbers in the bully2 manifest (3 px per rig unit)."""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/art-v3-guides'
OUT.mkdir(parents=True, exist_ok=True)
m = json.load(open(ROOT / 'concepts/rig/art/bully2/manifest.json'))
K = 3  # px per u
ox, oy = m['origin']
bc = m['board']['center']
R, RIM = m['board']['faceRadius'], m['board']['rimRadius']
EDGES = [0.20, 0.40, 0.60, 0.80, 1.00]


def box(d, x0, y0, x1, y1, col, label, dash=False):
    d.rectangle([x0, y0, x1, y1], outline=col, width=3)
    d.text((x0 + 8, y0 + 6), label, fill=col)


# ------------------------------------------------------------------ environment: 1200 x 990 = the 400 x 330 u stage
W, H = 400 * K, 330 * K
im = Image.new('RGB', (W, H), (236, 240, 244))
d = ImageDraw.Draw(im)
for x in range(0, W, 120):
    d.line([x, 0, x, H], fill=(210, 216, 224))
for y in range(0, H, 120):
    d.line([0, y, W, y], fill=(210, 216, 224))
gy = (oy + 248) * K  # feet line (stage y 298 u)
d.line([0, gy, W, gy], fill=(200, 60, 60), width=3)
d.text((10, gy - 16), 'GROUND LINE: character feet and stand feet, y = 298 u = 894 px', fill=(200, 60, 60))
# character footprint: stage x 30..170, y 100..300 u
box(d, 30 * K, 100 * K, 170 * K, 300 * K, (30, 120, 60), 'CHARACTER ZONE x 90-510, y 300-900 px\nkeep low contrast and calm, no bright detail')
cx = (ox + 70) * K
d.ellipse([cx - 135, gy - 24, cx + 135, gy + 24], outline=(30, 120, 60), width=3)
d.text((cx - 130, gy + 28), 'flat stand: rock or mound, 270 px wide, centred x = 300', fill=(30, 120, 60))
# target
tx, ty = bc[0] * K, bc[1] * K
d.ellipse([tx - RIM * K, ty - RIM * K, tx + RIM * K, ty + RIM * K], outline=(40, 80, 200), width=3)
box(d, (bc[0] - 75) * K, (bc[1] - 105) * K, (bc[0] + 75) * K, gy, (40, 80, 200), '')
d.text((tx - 150, ty - 105 * K - 18), 'TARGET + STAND ZONE (centre 876, 450; rim radius 294 px; stand to ground line)', fill=(40, 80, 200))
bx, by = bc[0] * K, 61 * K
d.ellipse([bx - 36, by - 36, bx + 36, by + 36], outline=(160, 90, 0), width=3)
d.text((bx - 70, by - 52), 'bird perch / flight-off: keep sky open', fill=(160, 90, 0))
# horizon band guidance
d.rectangle([0, 520, W, 640], outline=(120, 80, 160), width=2)
d.text((10, 524), 'HORIZON BAND: far hills meet ground behind the target, y 520-640 px (suggested)', fill=(120, 80, 160))
# mobile crop
d.rectangle([0, 8 * K, W, 330 * K], outline=(90, 90, 90), width=1)
d.text((W - 360, 8 * K + 6), 'mobile view window y = 24..990 px (art outside is cropped)', fill=(90, 90, 90))
d.text((10, 8), '1200 x 990 px = 400 x 330 u stage at 3 px/u. Every env layer uses this exact canvas.', fill=(0, 0, 0))
im.save(OUT / 'env_layout_guide.png')

# ------------------------------------------------------------------ target and stand
S = 3
TW, TH = 760, 1000
im = Image.new('RGB', (TW, TH), (246, 244, 238))
d = ImageDraw.Draw(im)
cx, cy = TW // 2, 330
cols = [(240, 190, 50), (220, 70, 50), (90, 150, 205), (35, 50, 90), (245, 236, 215)]
d.ellipse([cx - RIM * S, cy - RIM * S, cx + RIM * S, cy + RIM * S], fill=(205, 150, 70), outline=(60, 35, 20), width=3)
for e, c in reversed(list(zip(EDGES, cols))):
    r = e * R * S
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=c, outline=(60, 35, 20), width=2)
    d.text((cx + r - 52, cy - 14), f'{e:.2f}R', fill=(0, 0, 0))
d.line([cx - 10, cy, cx + 10, cy], fill=(0, 0, 0))
d.line([cx, cy - 10, cx, cy + 10], fill=(0, 0, 0))
d.text((20, 12), 'TARGET: delivered canvas 600 x 600, centre (300,300), face radius 252 px (84 u), rim radius 294 px (98 u)', fill=(0, 0, 0))
d.text((20, 30), 'Ring edges as fractions of the FACE radius: 0.20 gold, 0.40 red, 0.60 light blue, 0.80 navy, 1.00 ivory. Then wood rim to 1.167.', fill=(0, 0, 0))
# stand: attach point is directly behind the board centre; feet 148 u (444 px) below it
fy = cy + 148 * S
d.polygon([(cx - 62, cy + 120), (cx - 36, cy + 120), (cx - 122, fy), (cx - 156, fy)], outline=(40, 80, 200), width=3)
d.polygon([(cx + 62, cy + 120), (cx + 36, cy + 120), (cx + 122, fy), (cx + 156, fy)], outline=(40, 80, 200), width=3)
d.line([cx, cy + 120, cx, fy - 20], fill=(40, 80, 200), width=3)
d.line([0, fy, TW, fy], fill=(200, 60, 60), width=2)
d.text((20, fy + 6), 'ground line: stand feet (444 px below board centre)', fill=(200, 60, 60))
d.text((cx - 200, fy + 40), 'STAND: front-on, mirror-symmetric about x = centre. Two splayed front legs, a short centre brace.', fill=(40, 80, 200))
d.text((cx - 200, fy + 58), 'Canvas 440 x 500, attach point (220, 30) = the point behind the board centre; feet at y = 484.', fill=(40, 80, 200))
im.save(OUT / 'target_stand_guide.png')

# ------------------------------------------------------------------ bow limbs
BW, BH = 700, 620
im = Image.new('RGB', (BW, BH), (246, 244, 238))
d = ImageDraw.Draw(im)
u0 = (60, 40)
d.rectangle([u0[0], u0[1], u0[0] + 150, u0[1] + 270], outline=(40, 80, 200), width=3)
jx, jy = u0[0] + 117, u0[1] + 258
d.ellipse([jx - 6, jy - 6, jx + 6, jy + 6], fill=(200, 60, 60))
d.text((u0[0] + 4, u0[1] - 16), 'bow_limb_upper 150 x 270', fill=(40, 80, 200))
d.text((jx - 150, jy + 10), 'JOINT PIVOT (117, 258)', fill=(200, 60, 60))
nx, ny = jx - 51, jy - 216
d.ellipse([nx - 6, ny - 6, nx + 6, ny + 6], outline=(30, 120, 60), width=3)
d.text((nx - 14, ny - 18), 'NOTCH (66, 42) string seat', fill=(30, 120, 60))
d.rectangle([jx - 34, jy - 12, jx + 34, jy + 12], outline=(160, 90, 0), width=2)
d.text((jx + 38, jy - 8), 'overlap strip 12 px: covered by riser', fill=(160, 90, 0))
l0 = (360, 40)
d.rectangle([l0[0], l0[1], l0[0] + 150, l0[1] + 270], outline=(40, 80, 200), width=3)
jx2, jy2 = l0[0] + 117, l0[1] + 12
d.ellipse([jx2 - 6, jy2 - 6, jx2 + 6, jy2 + 6], fill=(200, 60, 60))
d.text((l0[0] + 4, l0[1] - 16), 'bow_limb_lower 150 x 270', fill=(40, 80, 200))
d.text((jx2 - 150, jy2 - 22), 'JOINT PIVOT (117, 12)', fill=(200, 60, 60))
nx2, ny2 = jx2 - 47, jy2 + 204
d.ellipse([nx2 - 6, ny2 - 6, nx2 + 6, ny2 + 6], outline=(30, 120, 60), width=3)
d.text((nx2 - 14, ny2 + 8), 'NOTCH (70, 216)', fill=(30, 120, 60))
r0 = (560, 340)
d.rectangle([r0[0], r0[1], r0[0] + 60, r0[1] + 111], outline=(160, 90, 0), width=3)
d.text((r0[0] - 20, r0[1] - 16), 'bow_riser 60 x 111', fill=(160, 90, 0))
d.ellipse([r0[0] + 24, r0[1] + 49, r0[0] + 36, r0[1] + 61], fill=(200, 60, 60))
d.text((60, 400), 'Both limbs face the same way: tips point LEFT (toward the archer), belly curves RIGHT (toward the target).', fill=(0, 0, 0))
d.text((60, 418), 'Upper limb joins at its BOTTOM edge, lower limb at its TOP edge. The two joins meet at the riser centre.', fill=(0, 0, 0))
d.text((60, 436), 'Vertical distance joint-to-notch: 216 px (72 u); horizontal inset of the notch from the joint: 51 px (17 u).', fill=(0, 0, 0))
im.save(OUT / 'bow_guide.png')
print('ok')
