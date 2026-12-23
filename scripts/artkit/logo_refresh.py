"""The BullzEye wordmark, its tagline-less variant and the bare target mark, from the designer's
delivered kit: masters into docs/art-v6/masters, runtime WebPs into src/client/ui/art, and the
browser icons and sharing card into public/.

The delivered PNGs are already cleaned and trimmed, and their aspect ratios carry meaning -- the
full logo is 529:238, the compact 1058:376, the mark square -- so unlike v6_interface.py this does
not clean or trim. It only resamples and encodes, with that script's settings.

Usage: python3 -I scripts/artkit/logo_refresh.py <repo root> <kit folder>   (needs Pillow)
"""
import os, shutil, sys
from PIL import Image

ROOT, KIT = sys.argv[1], sys.argv[2]
MAST = f'{ROOT}/docs/art-v6/masters'
RUN = f'{ROOT}/src/client/ui/art'
PUB = f'{ROOT}/public'
for d in (MAST, RUN, PUB):
    os.makedirs(d, exist_ok=True)


def webp(src, name, width):
    """Runtime art, at v6_interface.py's settings so the whole interface encodes alike."""
    im = Image.open(f'{KIT}/{src}').convert('RGBA')
    if im.width != width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    out = f'{RUN}/ui_{name}.webp'
    im.save(out, 'WEBP', quality=88, method=6, alpha_quality=95)
    return im.size, os.path.getsize(out)


# Masters, kept exactly as delivered.
masters = ['logo.png', 'logo-no-tagline.png', 'mark.png']
for m in masters:
    shutil.copyfile(f'{KIT}/{m}', f'{MAST}/{m}')

# Runtime art. Each is about twice the widest slot it is ever drawn in: the full logo reaches
# 230css, the compact 137, the mark 32. The full one stays 529 wide, as it shipped before.
jobs = [
    ('logo.png', 'logo', 529),
    ('logo-no-tagline.png', 'logo_compact', 330),
    ('mark.png', 'mark', 128),
]
for src, name, w in jobs:
    size, b = webp(src, name, w)
    print(f'ui_{name}.webp  {size[0]}x{size[1]}  {b:,} bytes')

# Browser icons are served as they are, from public/. The sharing card is not here: it comes
# from the social-preview kit, whose optimised JPEG is the one public card (see index.html).
# 16 and 48 are not copied: favicon.ico already carries both, and a second, competing set of
# links for the same sizes is how browsers end up picking the wrong one.
# mark-256.png is derived here rather than delivered: the kit's mark.png is 512 square, and a
# link preview wants at least 108 a side (Apple TN3156), which nothing else in the set offers.
_mark = Image.open(f'{KIT}/mark.png')
_mark.resize((256, 256), Image.LANCZOS).save(f'{PUB}/mark-256.png', optimize=True)
print(f'public/mark-256.png  256x256  {os.path.getsize(f"{PUB}/mark-256.png"):,} bytes')

for f in ['favicon.ico', 'mark-32.png', 'apple-touch-icon.png']:
    shutil.copyfile(f'{KIT}/{f}', f'{PUB}/{f}')
    print(f'public/{f}  {os.path.getsize(f"{PUB}/{f}"):,} bytes')
