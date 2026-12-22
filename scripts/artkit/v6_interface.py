"""V6 interface art: cleans the chosen ChatGPT V6 pieces and writes native-size PNG masters (docs/art-v6/masters)
and runtime WebPs (src/client/ui/art/ui_*.webp). Also makes the small pre-blurred page backdrops from the V5 scenery.
Usage: python3 scripts/artkit/v6_interface.py <repo root>   (needs Pillow, numpy, scipy)"""
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
ROOT = sys.argv[1]
G = f'{ROOT}/docs/bullzeye_art_kit_v6_chatgpt'
MAST = f'{ROOT}/docs/art-v6/masters'
RUN = f'{ROOT}/src/client/ui/art'
os.makedirs(MAST, exist_ok=True); os.makedirs(RUN, exist_ok=True)

def clean(im):
    """Edge pixels take the colour of the nearest opaque pixel, which removes the magenta key spill; alpha is kept."""
    a = np.array(im.convert('RGBA'))
    al = a[..., 3]
    solid = al >= 250
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    out = a.copy()
    edge = ~solid
    out[edge, :3] = a[iy[edge], ix[edge], :3]
    out[al == 0, :3] = 0
    return Image.fromarray(out)

def trim(im, pad=2):
    bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    l, t, r, b = bb
    return im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))

def medal_from_bull():
    im = clean(Image.open(f'{G}/ui/bull_selected.png'))
    a = np.array(im)
    cx, cy, R = 154, 164, 127
    S = 4  # supersampled antialiased circle mask
    m = Image.new('L', (im.width * S, im.height * S), 0)
    ImageDraw.Draw(m).ellipse(((cx - R) * S, (cy - R) * S, (cx + R) * S, (cy + R) * S), fill=255)
    m = m.resize(im.size, Image.LANCZOS)
    out = Image.fromarray(a); out.putalpha(m)
    # tone the glowing rim back toward the painted gold and add the dark outline the other medals have
    o = np.array(out).astype(float)
    yy, xx = np.mgrid[:im.height, :im.width]
    d = np.hypot(xx - cx, yy - cy)
    rim = d > 116
    o[rim, :3] = o[rim, :3] * 0.86
    ol = Image.new('RGBA', (im.width * S, im.height * S), (0, 0, 0, 0))
    ImageDraw.Draw(ol).ellipse(((cx - R + 2) * S, (cy - R + 2) * S, (cx + R - 2) * S, (cy + R - 2) * S), outline=(52, 22, 6, 255), width=5 * S)
    ol = ol.resize(im.size, Image.LANCZOS)
    base = Image.fromarray(o.clip(0, 255).astype('uint8'))
    base.alpha_composite(ol)
    return trim(base)

def webp(im, name, width=None, q=88):
    if width and im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(f'{RUN}/ui_{name}.webp', 'WEBP', quality=q, method=6, alpha_quality=95)
    return im.size

# The logo is not here: it comes from the designer's own kit, through logo_refresh.py, which owns
# docs/art-v6/masters/logo.png and ui_logo.webp. Listing it here as well would mean a rerun of this
# script quietly put the old "Bully's Archery Range" artwork back.
jobs = {
    'sign_score': (f'{G}/ui/score_panel.png', None),
    'sign_streak': (f'{G}/ui/streak_panel.png', None),
    'tray': (f'{G}/ui/legend_panel.png', None),
    'btn_settings': (f'{G}/ui/settings.png', 168),
    'btn_sound_on': (f'{G}/ui/sound_on.png', 168),
    'btn_sound_off': (f'{G}/ui/sound_off.png', 168),
}
report = []
for name, (src, w) in jobs.items():
    im = trim(clean(Image.open(src)))
    im.save(f'{MAST}/{name}.png', optimize=True)
    if not name.startswith('btn_sound'):  # sound has no runtime use yet; masters kept
        report.append((name, im.size, webp(im, name, w)))
    else:
        report.append((name, im.size, 'master only'))
medal = medal_from_bull(); medal.save(f'{MAST}/medal_gold.png', optimize=True)
report.append(('medal_gold', medal.size, webp(medal, 'medal_gold', 144)))
for ring, key in [('ring_red', 'red'), ('ring_light_blue', 'blue'), ('ring_navy', 'navy'), ('ring_white', 'white'), ('ring_miss', 'off')]:
    im = trim(Image.open(f'{G}/icons/{ring}.png').convert('RGBA'))
    im.save(f'{MAST}/medal_{key}.png', optimize=True)
    report.append((f'medal_{key}', im.size, webp(im, f'medal_{key}', 144)))
for r in report: print(*r)

for t in ['day', 'night']:
    im = Image.open(f'{ROOT}/src/client/shot/art/env_scene_{t}.webp').convert('RGB')
    w = 320
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(3))
    im.save(f'{RUN}/ui_backdrop_{t}.webp', 'WEBP', quality=70, method=6)
