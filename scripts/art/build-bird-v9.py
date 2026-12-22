#!/usr/bin/env python3
"""
Turns the V9 bird drop into the sprites the game ships, and seeds their calibration.

The drop in docs/bullzeye_bird_v9 is 87 native PNG masters, 34 MB in all. Its own QA says the
anchors in `manifest.json` are "candidates ... estimated from bounds and must be adjusted by
inspecting actual anatomical contact", so nothing here is taken on trust. Every frame is measured
from its own pixels, and three things come out:

  1. a trimmed WebP derivative small enough to ship (the masters are never written to);
  2. anchors found by segmenting the art -- the contact point under the toes, and the centre of the
     torso -- rather than by taking the middle of the box;
  3. a seed scale, from whichever landmark the pose actually supports.

The seeds are a starting point, not an approval. `bird9.calibration.json` is what the motion lab
reads and writes, and a frame marked `"locked": true` there survives a rebuild untouched.

Usage:  python3 scripts/art/build-bird-v9.py [--check]
        --check writes nothing; it reports whether the calibration would change.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "docs" / "bullzeye_bird_v9"
OUT = ROOT / "src" / "client" / "shot" / "art" / "bird9"
CALIB = ROOT / "src" / "client" / "shot" / "bird9.calibration.json"

# The bird is drawn at most ~70 stage units across. A 960-unit stage on a 1440 px window at device
# ratio 2 is about 3 device pixels to the unit, so roughly 210 real pixels; 320 leaves headroom for
# a wider window without carrying four times the bytes of the master.
MAX_PX = 320
WEBP_Q = 86

# Poses that rest on the rim. Everything else is registered on the torso.
PLANTED = {
    "perch/front", "perch/front_left", "perch/front_right", "perch/left",
    "perch/rear", "perch/rear_left", "perch/rear_right", "perch/right",
    "look/left_blink", "look/left_body_front_head", "look/left_body_right_head", "look/left_chirp",
    "look/right_blink", "look/right_body_front_head", "look/right_body_left_head", "look/right_chirp",
    "takeoff/left/01_crouch", "takeoff/right/01_crouch",
    "landing/left/04_contact", "landing/left/05_settle",
    "landing/right/04_contact", "landing/right/05_settle",
}

# Poses that stand upright with the wings folded. For these the honest landmark is not the eye but
# the bird's own standing height, toe to crown: it is what a player reads as "how big is it", and
# it is measurable to the pixel. The right-facing set agrees on it to 2.3%; the left-facing set
# drifts by as much as 37%, which measuring the eye alone would not have caught.
UPRIGHT = {
    "perch/front", "perch/front_left", "perch/front_right", "perch/left",
    "perch/rear", "perch/rear_left", "perch/rear_right", "perch/right",
    "look/left_blink", "look/left_body_front_head", "look/left_body_right_head", "look/left_chirp",
    "look/right_blink", "look/right_body_front_head", "look/right_body_left_head", "look/right_chirp",
    "landing/left/05_settle", "landing/right/05_settle",
}

# The frame every other frame is sized against: the perched side pose the game starts from.
SCALE_REF = "perch/right"
# How far the eye alone may rescale a frame. The eye is a small feature, so a large correction is
# more likely to be the measurement drifting than the bird really being that wrong.
EYE_CLAMP = 0.12
# Standing height is two hard landmarks rather than one small feature, so it is trusted further.
UPRIGHT_CLAMP = 0.40


def dumps(doc: dict) -> str:
    """
    Pretty JSON, but with the short number pairs kept on one line.

    The repo's formatter wants it that way, and it is easier to read besides: a calibration file
    whose every anchor runs over four lines is unreadable in a diff.
    """
    text = json.dumps(doc, indent=2)
    text = re.sub(
        r"\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]",
        lambda m: f"[{m.group(1)}, {m.group(2)}]",
        text,
    )
    return text + "\n"


def key_of(rel: str) -> str:
    return rel.removeprefix("sprites/").removesuffix(".png")


def flat_of(key: str) -> str:
    return key.replace("/", "_") + ".webp"


def segment(im: Image.Image) -> dict:
    """Splits one sprite into the regions the measurements need."""
    a = np.asarray(im).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    solid = al > 128
    return {
        "solid": solid,
        "cream": solid & (r > 205) & (g > 190) & (b > 140) & (b < 225) & (r > b + 25),
        "blue": solid & (b > 120) & (b > r + 45) & (b > g + 25),
        # beak and feet share one orange; they are told apart by where they sit
        "orange": solid & (r > 190) & (g > 90) & (g < 200) & (b < 110),
        "dark": solid & (r < 60) & (g < 60) & (b < 95),
    }


def pupil_blob(seg: dict) -> tuple[float, float, float] | None:
    """The eye: its centroid and its height, in this master's own pixels. None if none shows."""
    span = max(seg["dark"].shape)
    lab, n = ndimage.label(seg["dark"])
    best = None
    for i in range(1, n + 1):
        m = lab == i
        area = float(m.sum())
        if area < (span * 0.014) ** 2:
            continue
        ys, xs = np.nonzero(m)
        h = float(ys.max() - ys.min() + 1)
        w = float(xs.max() - xs.min() + 1)
        if max(w, h) > span * 0.18 or area / (h * w) < 0.45:
            continue  # long and thin: that is the outline, not the eye
        if best is None or area > best[0]:
            best = (area, float(xs.mean()), float(ys.mean()), h)
    return None if best is None else (best[1], best[2], best[3])


def pupil_height(seg: dict) -> float:
    """
    The height of the eye, in this master's own pixels. 0 if no eye shows.

    Height rather than width, because the eye narrows as the head turns away but keeps its height.
    The figure stays in master pixels on purpose: a pixel of a 400 px V7 master covers more of the
    bird than a pixel of a 1448 px V9 one, and dividing by the silhouette instead would make a
    frame with spread wings ask to be drawn larger -- the mistake the drop's README warns about.

    Every size test is a share of the canvas, so the eye is found at either master resolution.
    """
    blob = pupil_blob(seg)
    return 0.0 if blob is None else blob[2]


def foot_anchor(seg: dict) -> tuple[float, float] | None:
    """
    Where the toes meet the rim: the middle of the lowest band of foot, not the middle of the box.

    The beak is the same orange as the feet, so only orange below the middle of the bird counts,
    and only blobs that reach near the bottom of the silhouette.
    """
    ys_all, _ = np.nonzero(seg["solid"])
    if not len(ys_all):
        return None
    top, bottom = int(ys_all.min()), int(ys_all.max())
    feet = seg["orange"].copy()
    feet[: int(top + (bottom - top) * 0.52), :] = False
    lab, n = ndimage.label(feet)
    toes = []
    for i in range(1, n + 1):
        m = lab == i
        if int(m.sum()) < 150:
            continue
        ys, xs = np.nonzero(m)
        # a foot reaches the bottom of the bird; a stray highlight does not
        if ys.max() >= bottom - (bottom - top) * 0.22:
            toes.append((xs, ys))
    if not toes:
        return None
    xs = np.concatenate([t[0] for t in toes])
    ys = np.concatenate([t[1] for t in toes])
    sole = float(ys.max())
    # average the x of the pixels within a few rows of the sole: the point the weight sits over
    band = ys >= sole - max(3.0, (bottom - top) * 0.02)
    return float(xs[band].mean()), sole


def torso_anchor(seg: dict) -> tuple[float, float] | None:
    """The centre of the body: the breast if it shows, else the largest blue mass (a rear view)."""
    for name in ("cream", "blue"):
        lab, n = ndimage.label(seg[name])
        if not n:
            continue
        sizes = ndimage.sum(seg[name], lab, range(1, n + 1))
        i = int(np.argmax(sizes)) + 1
        if sizes[i - 1] < 800:
            continue
        ys, xs = np.nonzero(lab == i)
        return float(xs.mean()), float(ys.mean())
    return None


def body_scale(key: str, m: dict, scale: float, ref: dict, bridge: float) -> float:
    """
    The drawn size of the bird in this frame, as a multiple of the reference's.

    Measured through whichever landmark the frame has, in world units rather than master pixels,
    so a V7 frame and a V9 one can be compared directly. 1.0 means this frame draws the bird at
    exactly the size `perch/right` does.
    """
    if key in UPRIGHT and m["stand_h"] and ref["stand_h"]:
        return (m["stand_h"] * scale) / (ref["stand_h"] * 1.0)
    if m["pupil_h"] and ref["pupil_h"]:
        return (m["pupil_h"] * scale) / (ref["pupil_h"] * bridge)
    return 1.0


def measure(frames: list[dict]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for fr in frames:
        key = key_of(fr["file"])
        im = Image.open(SRC / fr["file"]).convert("RGBA")
        seg = segment(im)
        bbox = im.getchannel("A").point(lambda v: 255 if v > 32 else 0).getbbox()
        foot = foot_anchor(seg)
        eye = pupil_blob(seg)
        out[key] = {
            "src": fr["file"],
            "canvas": list(im.size),
            "bbox": list(bbox),
            "pupil_h": 0.0 if eye is None else eye[2],
            "eye": None if eye is None else (eye[0], eye[1]),
            "foot": foot,
            "torso": torso_anchor(seg),
            # toe to crown: only meaningful where the wings are folded, so only read for UPRIGHT
            "stand_h": None if foot is None else float(foot[1] - bbox[1]),
            "category": fr["category"],
        }
    return out


def eye_scale(m: dict, ref_pupil: float, family_base: dict) -> float | None:
    """What the eye alone says this frame's scale is, before the two systems are reconciled."""
    if not m["pupil_h"]:
        return None
    raw = ref_pupil / m["pupil_h"]
    base = family_base[tuple(m["canvas"])]
    # The clamp guards against a bad eye measurement, not against the gap between the two master
    # resolutions, so it applies to how far this frame strays from its own family -- otherwise
    # every V7 frame would be pinned at the limit.
    return base * min(1 + EYE_CLAMP, max(1 - EYE_CLAMP, raw / base))


def stand_scale(key: str, m: dict, ref_stand: float) -> float | None:
    """What the bird's own standing height says, for the poses where that means anything."""
    if key not in UPRIGHT or not m["stand_h"] or not ref_stand:
        return None
    raw = ref_stand / m["stand_h"]
    return min(1 + UPRIGHT_CLAMP, max(1 - UPRIGHT_CLAMP, raw))


def seed_scale(key: str, m: dict, ref_stand: float, ref_pupil: float, family_base: dict,
               bridge: float, notes: list[str]) -> tuple[float, str]:
    """Picks the landmark the pose supports, and says which one it used."""
    if key in UPRIGHT and m["stand_h"] and ref_stand:
        raw = ref_stand / m["stand_h"]
        scale = min(1 + UPRIGHT_CLAMP, max(1 - UPRIGHT_CLAMP, raw))
        if abs(raw - scale) > 1e-9:
            notes.append(f"{key}: standing height wants scale {raw:.3f}, clamped to {scale:.3f}")
        elif abs(raw - 1) > 0.15:
            notes.append(
                f"{key}: drawn {1 / raw:.2f}x the reference's standing height, corrected to "
                f"{scale:.3f} -- confirm in the lab that it still reads as the same bird"
            )
        return scale, "standing-height"

    eye = eye_scale(m, ref_pupil, family_base)
    if eye is None:
        base = family_base[tuple(m["canvas"])] * bridge
        notes.append(f"{key}: no eye visible; sized from its family median, for the lab to confirm")
        return base, "family-median"
    return eye * bridge, "eye"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    man = json.loads((SRC / "manifest.json").read_text())
    measured = measure([f for f in man["frames"] if f["category"] != "parts"])

    ref = measured[SCALE_REF]
    if not ref["pupil_h"] or not ref["stand_h"]:
        print(f"the scale reference {SCALE_REF} is missing a landmark", file=sys.stderr)
        return 1

    # Each master resolution is sized as a group first. Within a group the eye is a fair landmark;
    # across groups it is the pixel size that differs, and the median carries that honestly.
    families: dict[tuple, list[float]] = {}
    for m in measured.values():
        if m["pupil_h"]:
            families.setdefault(tuple(m["canvas"]), []).append(m["pupil_h"])
    family_base = {c: ref["pupil_h"] / float(np.median(v)) for c, v in families.items()}
    for m in measured.values():
        family_base.setdefault(tuple(m["canvas"]), 1.0)

    # The two landmark systems have to agree, or every perch-to-crouch and settle-to-perch step
    # would resize the bird by the gap between them. They are reconciled on the frames that support
    # both: whatever factor makes the eye agree with the standing height there is applied to every
    # frame the eye alone had to size.
    both = [
        (st, ey)
        for key, m in measured.items()
        if (st := stand_scale(key, m, ref["stand_h"])) is not None
        and (ey := eye_scale(m, ref["pupil_h"], family_base)) is not None
    ]
    bridge = float(np.median([st / ey for st, ey in both])) if both else 1.0
    print(f"eye-to-standing-height bridge: {bridge:.4f} (from {len(both)} frames with both landmarks)")

    # work out every frame's own scale first, so a sequence can then be pinned as a whole
    seeded: dict[str, tuple[float, str]] = {}
    notes: list[str] = []
    for key, m in sorted(measured.items()):
        seeded[key] = seed_scale(key, m, ref["stand_h"], ref["pupil_h"], family_base, bridge, notes)

    OUT.mkdir(parents=True, exist_ok=True)
    out_frames: dict[str, dict] = {}

    for key, m in sorted(measured.items()):
        x0, y0, x1, y1 = m["bbox"]
        cw, ch = x1 - x0, y1 - y0
        k = min(1.0, MAX_PX / max(cw, ch))
        dw, dh = max(1, round(cw * k)), max(1, round(ch * k))

        scale, scale_from = seeded[key]

        # Both anchors go in, not just the preferred one. The bird hands over from standing on its
        # toes to flying about its chest somewhere inside the push-off, and a renderer can only ease
        # that handover if it knows where both points sit on both sides of it. One anchor per frame
        # is what makes a takeoff jump.
        def frac(pt: tuple[float, float] | None) -> list[float] | None:
            return None if pt is None else [round((pt[0] - x0) / cw, 5), round((pt[1] - y0) / ch, 5)]

        # What an airborne frame is registered on. The body centroid wanders as the wings open
        # and close -- enough to shift the bird by a quarter of its own width between two beats of
        # one loop -- so where an eye is visible the head carries the registration instead. It is
        # the part of a bird an eye actually tracks, and it barely moves within a wingbeat.
        air = m["eye"] if m["eye"] is not None else m["torso"]
        foot_f, torso_f = frac(m["foot"]), frac(air)
        body_f = frac(m["torso"])
        prefer = "foot" if key in PLANTED else "torso"
        anchor = foot_f if prefer == "foot" else torso_f
        anchor_kind = prefer
        if anchor is None:
            anchor = torso_f if prefer == "foot" else foot_f
            anchor_kind = ("torso" if prefer == "foot" else "foot") + "-fallback"
            if anchor is not None:
                notes.append(f"{key}: no {prefer} anchor found; seeded on the other one")
        if anchor is None:
            anchor, anchor_kind = [0.5, 0.5], "box-centre"
            notes.append(f"{key}: no anchor could be measured at all")

        out_frames[key] = {
            "file": flat_of(key),
            "src": m["src"],
            "px": [dw, dh],
            # The size to draw at, in units of the reference master's pixels: the sprite's own
            # resolution drops out, so one number in the renderer sets the bird's size everywhere.
            "world": [round(cw * scale, 2), round(ch * scale, 2)],
            "anchor": anchor,
            "anchorKind": anchor_kind,
            "footAnchor": foot_f,
            "torsoAnchor": torso_f,
            "torsoFrom": "head" if m["eye"] is not None else "body-centroid",
            "bodyCentroid": body_f,
            "scale": round(scale, 4),
            "scaleFrom": scale_from,
            # How big the bird itself comes out, against the reference, once `scale` is applied.
            # `scale` alone cannot be compared across frames: it is world units per master pixel,
            # and the V7 flight masters are a quarter the resolution of the V9 ones, so their
            # scale is four times as large for the same bird. This is the number that should be
            # ~1.0 everywhere, and the one a test can watch for a frame that resizes the bird.
            "bodyScale": round(body_scale(key, m, scale, ref, bridge), 4),
            "category": m["category"],
        }

        if not args.check:
            Image.open(SRC / m["src"]).convert("RGBA").crop((x0, y0, x1, y1)).resize(
                (dw, dh), Image.LANCZOS
            ).save(OUT / flat_of(key), "WEBP", quality=WEBP_Q, method=6)

    # a correction already made in the lab wins over a fresh seed
    kept = 0
    if CALIB.exists():
        prev = json.loads(CALIB.read_text())
        for key, f in prev.get("frames", {}).items():
            if f.get("locked") and key in out_frames:
                for field in ("anchor", "footAnchor", "torsoAnchor", "world", "scale", "locked"):
                    if field in f:
                        out_frames[key][field] = f[field]
                out_frames[key]["scaleFrom"] = "locked"
                kept += 1

    doc = {
        "$comment": (
            "Seeded by scripts/art/build-bird-v9.py from the V9 masters, then corrected by hand in "
            "the motion lab at #bird-lab. Anchors are fractions of the trimmed sprite: footAnchor "
            "is the toe contact point, torsoAnchor the centre of the body, and 'anchor' is "
            "whichever one that pose is registered on. 'world' is the drawn size in units of the "
            f"{SCALE_REF} master's pixels. Set \"locked\": true on a frame to keep a hand "
            "correction through a rebuild."
        ),
        "version": 1,
        "source": "docs/bullzeye_bird_v9",
        "scaleRef": SCALE_REF,
        "maxPx": MAX_PX,
        "frames": out_frames,
    }

    if args.check:
        was = json.loads(CALIB.read_text()) if CALIB.exists() else {}
        same = was.get("frames") == out_frames
        print(f"{len(out_frames)} frames measured; calibration "
              f"{'unchanged' if same else 'WOULD CHANGE'}")
    else:
        CALIB.write_text(dumps(doc))
        total = sum((OUT / f["file"]).stat().st_size for f in out_frames.values())
        print(f"{len(out_frames)} sprites -> {OUT.relative_to(ROOT)}  {total / 1024:.0f} KiB total")
        print(f"calibration -> {CALIB.relative_to(ROOT)}" + (f"  ({kept} locked kept)" if kept else ""))

    if notes:
        print("\nseeding notes (each one is a thing to look at in the lab):")
        for n in notes:
            print("  " + n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
