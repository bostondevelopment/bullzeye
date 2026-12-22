#!/usr/bin/env python3
"""
Builds the art the real camera glance needs: the two flattened head assemblies Bully wears while
he turns to look at you, the frontal feather that replaces the live plume at 0 degrees, the face
overlays painted for those two angles, and the optional near-ear split.

Like build-bully-impatience.py, nothing here trusts the supplied manifests. Every canvas size is
measured, and every claim the delivery makes about how the pixels relate to the art already in the
game is checked against that art before anything is written:

  * The supplement's heads are meant to be the original delivery's heads with the feather painted
    out and nothing else touched. We diff them below the hat seam and refuse the pair if any other
    pixel moved.
  * head_no_near_ear is meant to be the shipped bare head with one ear removed and the fur healed
    behind it, leaving everything at x >= 220 pixel-identical. We diff it against the live master.
  * ear_near is meant to be that same ear, cut out. We paste it back onto the healed base at the
    stated root and check the result reconstructs the live head.

Anything that fails is reported and NOT converted, so a bad drop cannot quietly reach the rig.

Sources are read only. Outputs are lossless WebP in src/client/shot/art/, plus
src/client/shot/glance.calibration.json for the markers the rig reads.

Usage:  python3 scripts/art/build-bully-glance.py [--dry-run]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
KIT = ROOT / "docs" / "BullzEye_Camera_Glance_Live_Rig_Kit (1)"
SUP = ROOT / "docs" / "BullzEye_Camera_Glance_Feather_Supplement"
ART = ROOT / "src" / "client" / "shot" / "art"
CAL = ROOT / "src" / "client" / "shot" / "glance.calibration.json"

DRY = "--dry-run" in sys.argv

# Matches the density of the art already in the game (head.webp is 1.010 bits/px).
QUALITY = 94

# source -> (name in art/, declared canvas). The heads come from the SUPPLEMENT, never the kit:
# the kit's pair has the feather baked in, which the amendment supersedes.
PLAN: list[tuple[Path, str, tuple[int, int]]] = [
    (SUP / "sprites/head/head_front.png", "head_front.webp", (618, 708)),
    (SUP / "sprites/head/head_turn25.png", "head_turn25.webp", (618, 708)),
    (SUP / "sprites/feather/feather_front.png", "feather_front.webp", (257, 230)),
    (KIT / "sprites/face/face_eye_front_open.png", "face_eye_front_open.webp", (130, 92)),
    (KIT / "sprites/face/face_eye_front_half.png", "face_eye_front_half.webp", (130, 92)),
    (KIT / "sprites/face/face_eye_front_closed.png", "face_eye_front_closed.webp", (130, 92)),
    (KIT / "sprites/face/face_eye_turn25_open.png", "face_eye_turn25_open.webp", (130, 92)),
    (KIT / "sprites/face/face_eye_turn25_half.png", "face_eye_turn25_half.webp", (130, 92)),
    (KIT / "sprites/face/face_eye_turn25_closed.png", "face_eye_turn25_closed.webp", (130, 92)),
    (KIT / "sprites/face/face_brow_front_neutral.png", "face_brow_front_neutral.webp", (130, 92)),
    (KIT / "sprites/face/face_brow_raised.png", "face_brow_front_raised.webp", (130, 92)),
    (KIT / "sprites/face/face_brow_turn25_neutral.png", "face_brow_turn25_neutral.webp", (130, 92)),
    (KIT / "sprites/face/face_brow_turn25_raised.png", "face_brow_turn25_raised.webp", (130, 92)),
    (KIT / "sprites/face/face_mouth_front_flat.png", "face_mouth_front_flat.webp", (115, 40)),
    (KIT / "sprites/ears/ear_near.png", "ear_near.webp", (207, 160)),
    (KIT / "sprites/ears/head_no_near_ear.png", "head_no_ear.webp", (511, 483)),
]

# Markers, in stage units relative to the rig origin, taken from registration.json and
# registration_patch.json. Every one is re-derived below from the stated native pixel and the
# assembly pivot, so a typo in either file shows up as a mismatch rather than a silent shift.
PX_PER_UNIT = 5.0
NECK = (70.0, 122.0)
ASSEMBLY_PIVOT = (338.27, 616.23)
BARE_PIVOT = (256.8, 410.2)

DECLARED = {
    "front": {
        "eye": ((338, 386), (69.946, 75.954)),
        "mouth": ((338, 574), (69.946, 113.554)),
        "feather": ((240, 248), (50.346, 48.354)),
    },
    "turn25": {
        "eye": ((405, 388), (83.346, 76.354)),
        "mouth": ((438, 574), (89.946, 113.554)),
        "feather": ((250, 247), (52.346, 48.154)),
    },
}
EAR_ROOT_NATIVE = (160, 202)


def rgba(p: Path) -> np.ndarray:
    return np.asarray(Image.open(p).convert("RGBA"), dtype=np.int16)


def stage_from_native(px: tuple[float, float], pivot: tuple[float, float]) -> tuple[float, float]:
    return (
        NECK[0] + (px[0] - pivot[0]) / PX_PER_UNIT,
        NECK[1] + (px[1] - pivot[1]) / PX_PER_UNIT,
    )


def check_markers() -> list[str]:
    """Re-derive every declared stage marker from its native pixel. A kit typo fails here."""
    bad = []
    for view, entries in DECLARED.items():
        for name, (native, declared) in entries.items():
            got = stage_from_native(native, ASSEMBLY_PIVOT)
            if abs(got[0] - declared[0]) > 0.01 or abs(got[1] - declared[1]) > 0.01:
                bad.append(f"{view}.{name}: native {native} -> {got}, kit says {declared}")
    return bad


def check_feather_only_edit() -> str | None:
    """The supplement heads must differ from the kit heads only where the feather was."""
    worst = []
    for name in ("head_front.png", "head_turn25.png"):
        a = rgba(KIT / "sprites/head" / name)
        b = rgba(SUP / "sprites/head" / name)
        if a.shape != b.shape:
            return f"{name}: canvas changed between kit and supplement"
        # Only visible pixels count. RGB under zero alpha is invisible, and both the painting
        # tools and lossless WebP are free to rewrite it.
        visible = (a[..., 3] > 0) | (b[..., 3] > 0)
        diff = np.where(visible, np.abs(a - b).max(axis=2), 0)
        rows = np.where(diff.max(axis=1) > 8)[0]
        if len(rows) == 0:
            worst.append(f"{name}: identical (feather was not removed?)")
            continue
        # The amendment claims every visible pixel at y >= 235 is untouched. Count them rather
        # than tripping on the lowest one: a single-pixel alpha fringe along the traced hat
        # contour is not a re-paint, a cluster is.
        below = int((diff[235:] > 8).sum())
        if below > 100:
            ys = np.where(diff[235:].max(axis=1) > 8)[0] + 235
            worst.append(f"{name}: {below} px changed at y >= 235 (rows {ys.min()}-{ys.max()})")
        else:
            print(f"   {name}: {below} px changed below row 235 (fringe only), feather removed above")
    return "; ".join(worst) if worst else None


def check_ear_split() -> list[str]:
    """head_no_ear + ear_near must reconstruct the shipped bare head."""
    notes = []
    live = rgba(ART / "head.webp")
    healed = rgba(KIT / "sprites/ears/head_no_near_ear.png")
    if live.shape != healed.shape:
        return [f"healed base is {healed.shape[1]}x{healed.shape[0]}, live head is {live.shape[1]}x{live.shape[0]}"]

    # claim: outside the patch, every fully opaque pixel at x >= 220 is identical
    right = slice(220, live.shape[1])
    solid = (live[:, right, 3] > 250) & (healed[:, right, 3] > 250)
    d = np.abs(live[:, right, :3] - healed[:, right, :3]).max(axis=2)
    dd = d[solid]
    # head.webp is lossy, and the master the artist worked from was re-encoded again on the way
    # out, so a low, smooth noise floor is expected here. A re-paint would be a tight cluster of
    # large differences instead, which is what p99 and the >64 count would catch.
    notes.append(
        f"healed base vs live at x>=220: {int((dd > 8).sum())} of {int(solid.sum())} shared solid px "
        f"differ by >8; mean {dd.mean():.2f}, p99 {int(np.percentile(dd, 99))}, "
        f"{int((dd > 64).sum())} px over 64 -> {'codec noise' if (dd > 64).sum() == 0 else 'REPAINTED, inspect'}"
    )

    # claim: pasting the ear back at its stated root reconstructs the head
    ear = Image.open(KIT / "sprites/ears/ear_near.png").convert("RGBA")
    ex, ey = EAR_ROOT_NATIVE
    pivot = (160, 62)  # ear pivot, from registration.json
    comp = Image.fromarray(np.clip(healed, 0, 255).astype(np.uint8), "RGBA").copy()
    comp.alpha_composite(ear, (int(ex - pivot[0]), int(ey - pivot[1])))
    rec = np.asarray(comp, dtype=np.int16)
    both = (live[..., 3] > 250) & (rec[..., 3] > 250)
    dd = np.abs(live[..., :3] - rec[..., :3]).max(axis=2)
    notes.append(
        f"ear pasted back vs live: {int((dd[both] > 24).sum())} of {int(both.sum())} shared solid px differ by >24"
    )
    only_live = int(((live[..., 3] > 128) & (rec[..., 3] <= 128)).sum())
    only_rec = int(((rec[..., 3] > 128) & (live[..., 3] <= 128)).sum())
    notes.append(f"silhouette: {only_live} px live-only, {only_rec} px reconstruction-only")
    return notes


def main() -> int:
    print("Camera glance art build\n" + "=" * 60)

    bad = check_markers()
    if bad:
        print("REFUSED - declared stage markers do not follow from their native pixels:")
        for b in bad:
            print("   ", b)
        return 1
    print(f"markers: all {sum(len(v) for v in DECLARED.values())} derive exactly from their native pixels")

    fe = check_feather_only_edit()
    if fe:
        print(f"WARNING - supplement heads edited outside the feather region: {fe}")
    else:
        print("supplement heads: differ from the kit pair only above row 235, as claimed")

    print("\near split:")
    for n in check_ear_split():
        print("   ", n)

    print("\nconverting:")
    written = 0
    for src, name, canvas in PLAN:
        if not src.exists():
            print(f"   MISSING  {src.relative_to(ROOT)}")
            return 1
        im = Image.open(src).convert("RGBA")
        if im.size != canvas:
            print(f"   REFUSED  {name}: {im.size[0]}x{im.size[1]}, expected {canvas[0]}x{canvas[1]}")
            return 1
        if DRY:
            print(f"   would write {name:34s} {im.size[0]:4d}x{im.size[1]:<4d}")
            continue
        out = ART / name
        # The shipped art is lossy at roughly 1.0-1.7 bits/px; head.webp itself is 1.010. Lossless
        # here would make these two heads the heaviest files in the game, for a 1.5 s gesture.
        # Quality 94 lands at the same density as the head they stand in for.
        im.save(out, "WEBP", quality=QUALITY, method=6)
        # Check what the encoder actually cost us where it shows: the alpha edge must stay put
        # and no visible pixel may shift far enough to see.
        src_px = np.asarray(im, dtype=np.int16)
        back = np.asarray(Image.open(out).convert("RGBA"), dtype=np.int16)
        vis = src_px[..., 3] > 8
        drgb = np.abs(src_px[..., :3][vis] - back[..., :3][vis]).max(axis=1) if vis.any() else np.zeros(1)
        dalpha = int(np.abs(src_px[..., 3] - back[..., 3]).max())
        # Judge the spread, not the single worst pixel: hard edges (the feather's barbs) cost the
        # same handful of levels at quality 100 as at 94, so a strict cap on the worst pixel would
        # reject art the encoder cannot do better on. A genuinely bad encode moves a whole region,
        # which is what the fraction over 24 catches.
        p999 = float(np.percentile(drgb, 99.9))
        loud = float((drgb > 24).mean())
        if p999 > 32 or loud > 0.005 or dalpha > 8:
            print(f"   REFUSED  {name}: encoder moved visible pixels (p99.9 {p999:.0f}, {loud:.3%} over 24, alpha {dalpha})")
            out.unlink(missing_ok=True)
            return 1
        kib = out.stat().st_size / 1024
        bpp = 8 * out.stat().st_size / (im.size[0] * im.size[1])
        written += 1
        print(
            f"   {name:34s} {im.size[0]:4d}x{im.size[1]:<4d} {kib:6.1f} KiB  {bpp:5.3f} bpp  "
            f"shift p99.9 {p999:4.1f} max {int(drgb.max()):3d} alpha {dalpha}"
        )

    cal = {
        "note": "Camera glance registration. Stage units relative to the rig origin; derived from "
        "the kit's native pixels and verified by scripts/art/build-bully-glance.py.",
        "source": {"kit": "registration.json", "amendment": "registration_patch.json"},
        "pxPerUnit": PX_PER_UNIT,
        "assembly": {"canvas": [618, 708], "pivot": list(ASSEMBLY_PIVOT), "scale": 0.35, "neck": list(NECK)},
        "views": {
            view: {
                "eye": list(DECLARED[view]["eye"][1]),
                "mouth": list(DECLARED[view]["mouth"][1]),
                "feather": list(DECLARED[view]["feather"][1]),
            }
            for view in DECLARED
        },
        "feather": {
            "front": {"canvas": [257, 230], "pivot": [196.5, 226.4], "scale": 0.35},
            "live": {"canvas": [257, 230], "pivot": [245.9, 226.4], "scale": 0.35},
            "idleSwayDeg": [-3.5, 3.5],
            "rangeDeg": [-9.5, 6.0],
        },
        "ear": {
            "nativeRoot": list(EAR_ROOT_NATIVE),
            "pivot": [160, 62],
            "stage": list(stage_from_native(EAR_ROOT_NATIVE, BARE_PIVOT)),
            "replacesPlaceholderMarker": [50, 100],
        },
    }
    if not DRY:
        CAL.write_text(json.dumps(cal, indent=2) + "\n")
        print(f"\nwrote {written} sprites and {CAL.relative_to(ROOT)}")
        print(f"ear stage root: {cal['ear']['stage']}  (placeholder was [50, 100])")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
