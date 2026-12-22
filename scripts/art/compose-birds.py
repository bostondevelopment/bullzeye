#!/usr/bin/env python3
"""Lay the two birds' captures side by side.

Reads the bursts written by compare-birds.mjs and writes, for each window size:

  <size>-perched.png   one frame of each bird, perched, labelled
  <size>-idle.gif      the idle loop, both birds at once
  <size>-away.gif      the departure, both birds at once
  <size>-contact.png   four moments of the departure, as a strip

The two strips are paired frame for frame. The capture froze the page's clock and stepped it by
a fixed beat, so frame n of one bird and frame n of the other are the same instant of the same
question, and the GIF plays back at exactly the beat it was shot at.

  python3 scripts/art/compose-birds.py
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "bird-v9-compare"
FRAMES = OUT / "frames"

GAP = 16
BAR = 34
BG = (248, 244, 234)
INK = (58, 44, 34)
#: the widest a finished picture gets. Big enough to read, small enough to keep in the repository.
MAX_W = 1100
#: colours in the animations. The scene is flat-shaded, so a small palette costs almost nothing.
GIF_COLOURS = 96


def font(px: int) -> ImageFont.ImageFont:
    try:
        return ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", px)
    except OSError:
        return ImageFont.load_default(px)


def fit(im: Image.Image, width: int) -> Image.Image:
    """Down to `width` if it is wider, keeping the shape. Never up: these are screenshots."""
    if im.width <= width:
        return im
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


def pair(left: Image.Image, right: Image.Image, labels: tuple[str, str], px: int) -> Image.Image:
    """Two panels on one canvas, each under its own label."""
    w = left.width + GAP + right.width
    out = Image.new("RGB", (w, BAR + max(left.height, right.height)), BG)
    out.paste(left, (0, BAR))
    out.paste(right, (left.width + GAP, BAR))
    d = ImageDraw.Draw(out)
    f = font(px)
    for text, x0, span in ((labels[0], 0, left.width), (labels[1], left.width + GAP, right.width)):
        tw = d.textlength(text, font=f)
        d.text((x0 + (span - tw) / 2, (BAR - px) / 2 - 2), text, font=f, fill=INK)
    return out


def load(size: str, bird: str, name: str, n: int) -> list[Image.Image]:
    return [Image.open(FRAMES / size / bird / f"{name}-{i:02d}.png").convert("RGB") for i in range(n)]


def first_move(frames: list[Image.Image]) -> int:
    """The first frame that differs from the first one: where the shot actually starts."""
    base = frames[0]
    for i, im in enumerate(frames):
        diff = ImageChops.difference(im, base).convert("L").getbbox()
        if diff and (diff[2] - diff[0]) * (diff[3] - diff[1]) > base.width * base.height * 0.002:
            return i
    return 0


def main() -> None:
    meta = json.loads((FRAMES / "runs.json").read_text())
    runs = {(r["size"], r["bird"]): r for r in meta["runs"]}
    labels = tuple(b["label"] for b in meta["birds"])

    for size in (s["id"] for s in meta["sizes"]):
        px = 13 if size == "mobile" else 20
        for name, count in (("idle", meta["idle"]["frames"]), ("away", meta["away"]["frames"])):
            a = load(size, "v7", name, count)
            b = load(size, "v9", name, count)
            ms = runs[(size, "v9")][f"{name}Ms"]
            off = first_move(b)
            joined = [fit(pair(x, y, labels, px), MAX_W) for x, y in zip(a, b, strict=True)]
            # one palette for the whole animation, so the frames can be stored as differences
            flat = joined[0].quantize(colors=GIF_COLOURS, method=Image.MEDIANCUT)
            flat.save(
                OUT / f"{size}-{name}.gif",
                save_all=True,
                append_images=[im.quantize(palette=flat) for im in joined[1:]],
                duration=ms,
                loop=0,
                optimize=True,
            )
            if name == "idle":
                fit(pair(a[0], b[0], labels, px), MAX_W).save(OUT / f"{size}-perched.png")
            else:
                # four moments of the departure, from the beat it starts: the arrow is loosed a
                # little way into the burst, and the bird is off the stage about a second later
                picks = [max(0, off - 1) + i * 3 for i in range(4)]
                cells = [pair(a[i], b[i], labels, px) for i in picks]
                strip = Image.new("RGB", (sum(c.width for c in cells) + GAP * 3, cells[0].height), BG)
                x = 0
                for c in cells:
                    strip.paste(c, (x, 0))
                    x += c.width + GAP
                fit(strip, MAX_W * 2).save(OUT / f"{size}-contact.png")
        print(f"{size}: perched, idle, away, contact")


if __name__ == "__main__":
    main()
