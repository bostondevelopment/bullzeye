#!/usr/bin/env python3
"""
Turns the supplied laurel-timer crops into the shells the game ships.

The crops in docs/bullzeye_laurel_timer/assets are candidates, not masters. Two defects are
fixed here, both confirmed by reading the pixels:

  1. The numeral area was painted over with a flat fill, but the bottoms of "0:30" survive as
     three pale arcs on rows 112-114. The countdown is live text, so the inset must be clean.
     Rows 111-115 are rebuilt by interpolating the clean rows that bracket them; the inset is a
     flat (35, 23, 14) fill there, so nothing is invented.
  2. The hourglass in the lower bay is baked in: one flat layer of glass and sand that cannot move.
     It is lifted off the shells, which keeps the bay as the dark alcove behind the glass, and is
     split into the two layers the animation needs: ui_timer_glass (the painted silver bell, sand
     removed) and ui_timer_sand (the painted mound on its own). Both keep the full 354 x 232 frame,
     so they drop onto the shells without being placed. LaurelTimer grows the mound by scaling it
     about its base, which is how a real pile grows and keeps every brushstroke of the painting.

Everything else -- the wooden frame, the plaque, the rails, the pegs and the laurels -- is the
supplied painting, pixel for pixel.

Usage: python3 scripts/art/build-timer-art.py
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "docs" / "bullzeye_laurel_timer" / "assets"
OUT = ROOT / "src" / "client" / "ui" / "art"

STATES = ("normal", "warning", "urgent")

# Rows 112-114 hold the ghosts; 110 and 116 are clean on all three shells.
GHOST_TOP, GHOST_BOT = 110, 116
GHOST_X0, GHOST_X1 = 112, 250

# The alcove behind the glass, and the dark margins either side of it that give its colour.
BAY_TOP, BAY_BOT = 146, 200
BAY_X0, BAY_X1 = 116, 244
NECK_TOP, NECK_X0, NECK_X1 = 139, 158, 202
LEFT_MARGIN = slice(117, 122)
RIGHT_MARGIN = slice(237, 242)
SEED = (175, 178)  # inside the sand mound, on every shell


def clean_inset(rgba: np.ndarray) -> np.ndarray:
    out = rgba.copy()
    top = rgba[GHOST_TOP, GHOST_X0:GHOST_X1].astype(float)
    bot = rgba[GHOST_BOT, GHOST_X0:GHOST_X1].astype(float)
    span = GHOST_BOT - GHOST_TOP
    for i in range(1, span):
        t = i / span
        out[GHOST_TOP + i, GHOST_X0:GHOST_X1] = np.round(top * (1 - t) + bot * t).astype(np.uint8)
    return out


def glass_mask(rgba: np.ndarray) -> np.ndarray:
    """Everything in the bay that is lighter than the alcove and joined to the sand mound."""
    lum = rgba[..., :3].astype(float) @ [0.299, 0.587, 0.114]
    roi = np.zeros(lum.shape, bool)
    roi[BAY_TOP:BAY_BOT, BAY_X0:BAY_X1] = True
    roi[NECK_TOP:BAY_TOP, NECK_X0:NECK_X1] = True  # the neck, where it passes the rail
    labels, _ = ndimage.label((lum > 48) & roi)
    mask = labels == labels[SEED]
    return ndimage.binary_dilation(mask, np.ones((7, 7))) & roi


# The mound starts widening at row 151; above that is the thin spout, which the live stream replaces.
SAND_TOP = 151


def split_layers(rgba: np.ndarray, mask: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Separates the painted hourglass into its sand and its glass."""
    rgb = rgba[..., :3].astype(float)
    warm = (rgb[..., 0] > rgb[..., 2] + 55) & (rgb.max(2) > 110)
    sand = ndimage.binary_fill_holes(ndimage.binary_closing(mask & warm, np.ones((3, 3))))
    sand[:SAND_TOP] = False
    glass = mask & ~ndimage.binary_erosion(sand, np.ones((3, 3)))

    def cut(keep: np.ndarray) -> np.ndarray:
        out = rgba.copy()
        # A one-pixel feather on the alpha, so neither layer shows a stair-stepped edge when scaled.
        soft = np.asarray(Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)))
        out[..., 3] = np.minimum(out[..., 3], soft)
        return out

    return cut(sand), cut(glass)


def alcove(rgba: np.ndarray) -> np.ndarray:
    """The recess as it reads either side of the glass: its own colour, row by row."""
    rgb = rgba[..., :3].astype(float)
    out = np.zeros_like(rgb)
    xs = np.arange(rgba.shape[1])
    for y in range(rgba.shape[0]):
        left = rgb[y, LEFT_MARGIN].mean(0)
        right = rgb[y, RIGHT_MARGIN].mean(0)
        t = np.clip((xs - 119) / (239 - 119), 0, 1)[:, None]
        out[y] = left * (1 - t) + right * t
    # The glass threw the deepest shadow at the bottom of the bay, so the fill follows it down.
    ys = np.arange(rgba.shape[0])[:, None, None]
    shade = 1 - 0.35 * np.clip((ys - BAY_TOP) / (BAY_BOT - BAY_TOP), 0, 1) ** 1.5
    return out * shade


def build(state: str) -> Path:
    im = Image.open(SRC / f"{state}_blank.png").convert("RGBA")
    a = clean_inset(np.asarray(im).copy())
    mask = glass_mask(a)

    # The hourglass is painted the same on all three shells, so one pair of layers serves them all.
    if state == "normal":
        sand, glass = split_layers(a, mask)
        Image.fromarray(sand).save(OUT / "ui_timer_sand.webp", "WEBP", quality=92, method=6)
        Image.fromarray(glass).save(OUT / "ui_timer_glass.webp", "WEBP", quality=92, method=6)

    filled = a.astype(float).copy()
    filled[..., :3][mask] = alcove(a)[mask]
    filled[..., 3][mask] = 255.0
    # Soften the join so the alcove does not show the mask's outline.
    soft = np.asarray(Image.fromarray(np.uint8(np.clip(filled, 0, 255))).filter(ImageFilter.GaussianBlur(1.6)))
    edge = ndimage.binary_dilation(mask, np.ones((5, 5))) & ~ndimage.binary_erosion(mask, np.ones((5, 5)))
    filled[edge] = soft[edge]

    out_px = np.uint8(np.clip(np.round(filled), 0, 255))
    # The crops carry a one-pixel shadow fringe along the bottom and left; trimming it keeps the
    # emblem from showing a hairline when it is scaled down.
    out_px[-1, :, 3] = 0
    out_px[:, 0, 3] = 0

    out = OUT / f"ui_timer_{state}.webp"
    Image.fromarray(out_px).save(out, "WEBP", quality=90, method=6)
    return out


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    for state in STATES:
        build(state)
    for p in sorted(OUT.glob("ui_timer_*.webp")):
        print(f"{p.relative_to(ROOT)}  {p.stat().st_size / 1024:.1f} KiB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
