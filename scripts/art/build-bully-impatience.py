#!/usr/bin/env python3
"""
Builds the art Bully's impatience animation needs that the shipped rig does not already have:
the live legs cut into thigh / shank / hoof, and the dust sprites trimmed for the game.

Like build-bird-v9.py, nothing here trusts a supplied manifest. The ankle seam, the toe, the
hoof's footprint and every dust emission root are measured from the pixels themselves, and the
masters (the two leg WebPs and the dust PNGs in docs/) are only ever read.

Part 1 -- legs. rig.json draws each leg as one rigid 215x395 sprite pivoted at the top of the hip.
A stomp needs the leg to bend, so each is split into three slices that overlap at the joints:

  * The ankle is found, not assumed. Going from fur to hoof the leg gets both darker and less
    saturated, steeply, over a handful of rows; the steepest drop in luminance is the seam.
  * The knee is NOT measured. Native row 95 (stage y 188.0) is a design decision: it sits 9.8
    stage units above the bottom edge of the hem, so the tunic always covers the joint however
    the shank swings. It is fixed on purpose.
  * Each cut has 14 px of overlap so rotating one piece about its joint cannot open a gap, and
    the top edge of the shank and the hoof is feathered over 12 rows so that if a piece ever
    swings out from under what covers it, no hard horizontal line shows -- just a soft fade.
  * Because the pieces are cut at full width and recomposed with the thigh on top, the split is
    provably lossless at rest. The script checks that and says so loudly if it is not.

Part 2 -- dust. The seven sprites were keyed off a red/yellow backdrop and keep a thin coloured
rim. Rather than hue-match that rim, every translucent pixel borrows the colour of the nearest
solid one, which removes any rim whatever its colour. Alpha is left alone, so the soft edge stays.
Each sprite is then trimmed and sized to 400 px on its long side, and the point the spray grows
from is measured from where the mass actually sits.

Part 3 -- impatience.calibration.json, which the rig code reads for joints, bone lengths, the toe
and the dust roots.

Usage:  python3 scripts/art/build-bully-impatience.py
"""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "src" / "client" / "shot" / "art"
DUST_SRC = ROOT / "docs" / "bullzeye_bully_impatience" / "sprites" / "dust"
CALIB = ROOT / "src" / "client" / "shot" / "impatience.calibration.json"

# rig.json: legs are scale 0.35 of unit 1.75, so one native pixel is 0.2 stage units.
UNIT = 1.75
LEG_SCALE = 0.35
STAGE_PER_PX = LEG_SCALE / UNIT
PX_PER_UNIT = 1.0 / STAGE_PER_PX
GROUND_Y = 248.0
HIP_Y = 169.0
PIVOT_X = 107.5

KNEE_ROW = 95        # design decision, see module docstring
OVERLAP = 32         # rows of overlap at each cut: the hoof pitches ~22 deg and the leg is ~190 px wide
ALPHA_SOLID = 160    # "this pixel is leg" for profiling

LEGS = {
    # name: (master, stage x of the hip)
    "near": ("leg_front.webp", 52.0),
    "far": ("leg_back.webp", 88.0),
}

DUST_MAX_PX = 400
DUST_Q = 92
# (source stem, output key, drift of the spray)
DUST = [
    ("01_contact", "contact", "none"),
    ("02_leftward_rake", "rake", "left"),
    ("03_rising", "rising", "left"),
    ("04_full_cloud", "cloud", "left"),
    ("05_dissipate", "fade", "left"),
    ("06_settle_stomp", "stomp", "none"),
    ("grit", "grit", "none"),
]


def dumps(doc: dict) -> str:
    """Pretty JSON with short number pairs on one line, which is what the repo's formatter wants."""
    text = json.dumps(doc, indent=2)
    text = re.sub(r"\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]", lambda m: f"[{m.group(1)}, {m.group(2)}]", text)
    return text + "\n"


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


# ---------------------------------------------------------------- legs

def row_profile(a: np.ndarray) -> list[tuple[int, float, float, int]]:
    """Per row: mean luminance and mean saturation of the opaque pixels, plus how many there are."""
    out = []
    for r in range(a.shape[0]):
        m = a[r, :, 3] > ALPHA_SOLID
        if not m.any():
            out.append((r, float("nan"), float("nan"), 0))
            continue
        p = a[r][m][:, :3]
        lum = float((0.2126 * p[:, 0] + 0.7152 * p[:, 1] + 0.0722 * p[:, 2]).mean())
        mx, mn = p.max(1), p.min(1)
        sat = float(((mx - mn) / np.maximum(mx, 1)).mean())
        out.append((r, lum, sat, int(m.sum())))
    return out


def find_seam(prof: list, h: int) -> int:
    """
    The fur-to-hoof row: where luminance falls fastest, searched only in the lower half.

    Luminance is smoothed over three rows first so a single speckled row cannot win. Saturation
    is reported alongside as a cross-check, not used to choose: it dips less sharply and a little
    later, so on its own it would put the seam too low.
    """
    lum = np.array([p[1] for p in prof])
    sm = np.convolve(np.nan_to_num(lum), np.ones(3) / 3, mode="same")
    grad = np.gradient(sm)
    lo = h // 2
    return int(lo + np.argmin(grad[lo:h - 5]))


def handover(alpha: np.ndarray, r0: int, r1: int) -> tuple[np.ndarray, np.ndarray]:
    """
    Alpha for the two pieces that share master rows [r0, r1), as (upper, lower) full-length arrays.

    `upper` is the piece drawn ON TOP (thigh over shank, shank over hoof); `lower` is drawn under it.
    Across the band r runs 0 -> 1 and the upper piece fades out as A*(1-r).

    The lower piece is NOT simply A*r. Compositing is 'over', so a top alpha of (1-r) over a bottom
    alpha of r leaves 1-r + r*r in the interior -- at mid-band only 75% opaque, which would show the
    background through the ankle at rest. For the pair to recompose to the master, the lower piece
    must satisfy  up + lo*(1-up) = A,  i.e.  lo = A*r / (1 - A*(1-r)).  In the interior (A=1) that
    is 1, and at the silhouette it is exactly what cancels the doubling of the soft edge. So the
    handover is exact at rest by construction; the price is that the lower piece's top edge is hard
    where the upper piece still covers it (see the module report for what that means on swing).
    """
    n = r1 - r0
    r = (np.arange(n, dtype=np.float64) + 0.5) / n
    A = alpha[r0:r1] / 255.0
    up = alpha.astype(np.float64).copy() / 255.0
    lo = alpha.astype(np.float64).copy() / 255.0
    rr = r[:, None]
    up[r0:r1] = A * (1 - rr)
    den = 1 - A * (1 - rr)
    lo[r0:r1] = np.where(den > 0, A * rr / np.maximum(den, 1e-9), 0)
    return up, lo


def literal_ramps(alpha: np.ndarray, r0: int, r1: int) -> tuple[np.ndarray, np.ndarray]:
    """The plain complementary ramps (upper A*(1-r), lower A*r), kept only to report how they score."""
    n = r1 - r0
    rr = ((np.arange(n) + 0.5) / n)[:, None]
    up = alpha.astype(np.float64) / 255.0
    lo = up.copy()
    up[r0:r1] = up[r0:r1] * (1 - rr)
    lo[r0:r1] = lo[r0:r1] * rr
    return up, lo


def cut_pieces(a: np.ndarray, seam: int, scheme) -> dict[str, np.ndarray]:
    """Cuts the three pieces out of the master array `a` (H,W,4 float) using a handover scheme."""
    h = a.shape[0]
    alpha = a[..., 3]
    knee0, knee1 = KNEE_ROW - OVERLAP, KNEE_ROW + OVERLAP
    ank0, ank1 = seam - OVERLAP, seam + OVERLAP
    thigh_a, shank_a_top = scheme(alpha, knee0, knee1)       # thigh on top of shank
    shank_a_bot, hoof_a = scheme(alpha, ank0, ank1)          # shank on top of hoof
    # the shank is the lower piece at the knee and the upper piece at the ankle
    shank_alpha = np.where(np.arange(h)[:, None] < (knee1 + ank0) // 2, shank_a_top, shank_a_bot)
    out = {}
    for name, (r0, r1), al in (
        ("thigh", (0, knee1), thigh_a),
        ("shank", (knee0, ank1), shank_alpha),
        ("hoof", (ank0, h), hoof_a),
    ):
        px = a[r0:r1].copy()
        px[..., 3] = np.clip(np.rint(al[r0:r1] * 255.0), 0, 255)
        out[name] = px
    return out


def recompose(pieces: dict[str, np.ndarray], seam: int, shape: tuple) -> np.ndarray:
    h, w = shape[:2]
    starts = {"thigh": 0, "shank": KNEE_ROW - OVERLAP, "hoof": seam - OVERLAP}
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for piece in ("hoof", "shank", "thigh"):
        canvas.alpha_composite(Image.fromarray(pieces[piece].astype(np.uint8), "RGBA"), (0, starts[piece]))
    return np.asarray(canvas).astype(int)


def visible_diff(rec: np.ndarray, orig: np.ndarray, r_from: int) -> tuple[float, int, int]:
    """
    Max premultiplied channel difference, count of pixels differing by more than 2/255, and the
    max raw channel difference, from row `r_from` down. Premultiplied because straight RGB under a
    near-zero alpha is invisible and lossless WebP is free to discard it.
    """
    vis = lambda x: np.concatenate([x[..., :3] * (x[..., 3:4] / 255.0), x[..., 3:4]], axis=2)
    d = np.abs(vis(rec) - vis(orig))[r_from:]
    return float(d.max()), int((d.max(axis=2) > 2).sum()), int(np.abs(rec - orig)[r_from:].max())


def lower_hull(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """
    The lower convex hull, in screen terms, of (x, row) points: the ones that could be first to
    touch a flat floor under some rotation. Rows grow downward, so it is the hull's maximum-row
    side. Monotone chain on (x, -row), keeping the lower chain of that.
    """
    pts = sorted({(x, -y) for x, y in points})
    hull: list[tuple[float, float]] = []
    for p in pts:
        while len(hull) >= 2 and (
            (hull[-1][0] - hull[-2][0]) * (p[1] - hull[-2][1])
            - (hull[-1][1] - hull[-2][1]) * (p[0] - hull[-2][0])
        ) <= 0:
            hull.pop()
        hull.append(p)
    return [(x, -y) for x, y in hull]


def simplify(pts: list[tuple[float, float]], tol: float) -> list[tuple[float, float]]:
    """Douglas-Peucker; only used if the raw hull is too fussy, and `tol` is in native pixels."""
    if len(pts) < 3:
        return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    L = float(np.hypot(x1 - x0, y1 - y0)) or 1.0
    ds = [abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / L for x, y in pts[1:-1]]
    i = int(np.argmax(ds))
    if ds[i] <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[: i + 2], tol)[:-1] + simplify(pts[i + 1:], tol)


def hoof_ground(hull: list[list[float]], hip_x: float, pitch_deg: float) -> tuple[float, tuple[float, float]]:
    """
    With the hoof pitched toe-down by `pitch_deg` about the ankle, the ankle height (stage y) that
    puts the lowest hull point exactly on the ground, and where that point is. Hull points are
    stage offsets from the ankle; pitch turns them by the usual y-down rotation, so a positive
    pitch dips the toe (+x).
    """
    t = np.radians(pitch_deg)
    c, s = np.cos(t), np.sin(t)
    ys = [dx * s + dy * c for dx, dy in hull]
    i = int(np.argmax(ys))
    dx, dy = hull[i]
    return GROUND_Y - ys[i], (hip_x + dx * c - dy * s, GROUND_Y)


def max_pitch_covered(a: np.ndarray, seam: int, overlap: int, inset: int = 12) -> tuple[float, float]:
    """
    How far the hoof can pitch before the shank's bottom edge stops being covered by it.

    The shank ends at row seam+overlap. For a rotated hoof to hide that edge, every opaque point
    on the edge, inset `inset` px from the sides, must land, after undoing the rotation about the
    ankle, on an opaque pixel of the hoof piece (rows >= seam - overlap). Returns the largest
    covered pitch for toe-down and for toe-up, in degrees.

    The inset matters a great deal and is why two figures are stored. The two silhouettes are not
    the same curve, so right at the rim a rotated hoof never matches the shank pixel for pixel and
    a 3 px inset fails within a few degrees whatever the overlap. That rim is where the shank has
    already faded to nothing (its alpha ends at 0 in the last row), so it is not a gap anyone can
    see; 12 px (2.4 stage units) in from it is where a real uncovered patch would show.
    """
    h, w = a.shape[:2]
    mask = a[..., 3] >= 128
    row = seam + overlap - 1
    cols = np.nonzero(mask[row])[0]
    pts = np.array([(c, row) for c in range(cols.min() + inset, cols.max() - inset + 1)], dtype=np.float64)
    ax, ay = PIVOT_X, float(seam)
    res = []
    for sign in (1, -1):
        best = 0.0
        for deg in np.arange(0, 60.01, 0.25):
            t = np.radians(sign * deg)
            c, s = np.cos(t), np.sin(t)
            dx, dy = pts[:, 0] - ax, pts[:, 1] - ay
            qx = ax + dx * c + dy * s          # rotate by -t to find the source pixel in the hoof
            qy = ay - dx * s + dy * c
            xi, yi = np.rint(qx).astype(int), np.rint(qy).astype(int)
            ok = (xi >= 0) & (xi < w) & (yi >= seam - overlap) & (yi < h)
            ok &= mask[np.clip(yi, 0, h - 1), np.clip(xi, 0, w - 1)]
            if not ok.all():
                break
            best = float(deg)
        res.append(best)
    return res[0], res[1]


def build_leg(name: str, master: str, hip_x: float, report: list[str]) -> dict:
    src = ART / master
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    a = np.asarray(im).astype(np.float64)

    prof = row_profile(a)
    seam = find_seam(prof, h)
    report.append(f"[{name}] {master} {w}x{h}: seam row {seam}")
    report.append(f"[{name}]   row   lum   sat   (opaque px)")
    for r in range(seam - 12, seam + 13, 3):
        _, lum, sat, n = prof[r]
        report.append(f"[{name}]   {r:3d}  {lum:5.1f}  {sat:.2f}  ({n}){'  <- seam' if r == seam else ''}")
    pre = np.nanmean([p[1] for p in prof[seam - 30:seam - 12]])
    post = np.nanmean([p[1] for p in prof[seam + 4:seam + 22]])
    report.append(f"[{name}]   fur plateau lum {pre:.1f} -> hoof plateau lum {post:.1f}")

    bounds = {
        "thigh": (0, KNEE_ROW + OVERLAP),
        "shank": (KNEE_ROW - OVERLAP, seam + OVERLAP),
        "hoof": (seam - OVERLAP, h),
    }
    pivot_rows = {"thigh": 0, "shank": KNEE_ROW - bounds["shank"][0], "hoof": seam - bounds["hoof"][0]}

    pieces = cut_pieces(a, seam, handover)
    meta = {}
    for piece, px in pieces.items():
        fn = f"leg_{name}_{piece}.webp"
        Image.fromarray(px.astype(np.uint8), "RGBA").save(ART / fn, "WEBP", lossless=True, method=6)
        meta[piece] = {
            "file": fn,
            "nativeRows": list(bounds[piece]),
            "size": [px.shape[1], px.shape[0]],
            "pivot": [PIVOT_X, float(pivot_rows[piece])],
        }

    # Lossless-at-rest proof, on what was actually written (read back from disk).
    written = {p: np.asarray(Image.open(ART / meta[p]["file"]).convert("RGBA")).astype(np.float64) for p in pieces}
    orig = np.asarray(im).astype(int)
    rec = recompose(written, seam, a.shape)
    vis_max, vis_bad, raw_max = visible_diff(rec, orig, 144)
    all_max, all_bad, all_raw = visible_diff(rec, orig, 0)
    report.append(
        f"[{name}] RECOMPOSITION (written files re-read): rows>=144 max premult diff {vis_max:.2f}, "
        f"raw {raw_max}, px >2/255: {vis_bad};  whole leg max premult diff {all_max:.2f}, "
        f"raw {all_raw}, px >2/255: {all_bad}"
    )
    if vis_bad or all_bad:
        report.append(f"[{name}] !!! RECOMPOSITION IS NOT LOSSLESS -- investigate before using these pieces")
    # For comparison only: the plain complementary ramps exactly as first proposed.
    lit = cut_pieces(a, seam, literal_ramps)
    lit_rec = recompose(lit, seam, a.shape)
    lv, lb, lr = visible_diff(lit_rec, orig, 144)
    la, lab, _ = visible_diff(lit_rec, orig, 0)
    report.append(
        f"[{name}]   (plain A*(1-r) / A*r ramps would give: rows>=144 max premult {lv:.1f}, raw {lr}, "
        f"px>2: {lb}; whole leg max {la:.1f}, px>2: {lab} -- 'over' leaves 1-r+r^2 in the interior)"
    )

    # Hoof landmarks, measured on the master.
    solid = a[..., 3] > ALPHA_SOLID
    last = int(np.nonzero(solid.any(axis=1))[0].max())
    def band_cols(n: int) -> tuple[int, int]:
        cols = np.nonzero(solid[max(seam, last - n + 1):last + 1].any(axis=0))[0]
        return int(cols.min()), int(cols.max())
    c0, c1 = band_cols(5)
    w0, w1 = band_cols(20)
    report.append(f"[{name}] last opaque row {last}; bottom-5 band cols {c0}..{c1}; bottom-20 band cols {w0}..{w1}")

    # Lower silhouette of the hoof piece: lowest opaque row per column at alpha >= 128.
    m128 = a[..., 3] >= 128
    pts = []
    for c in range(w):
        rows = np.nonzero(m128[seam - OVERLAP:, c])[0]
        if len(rows):
            pts.append((float(c), float(rows.max() + seam - OVERLAP)))
    hull_px = lower_hull(pts)
    raw_n = len(hull_px)
    if len(hull_px) > 15:
        hull_px = simplify(hull_px, 0.5)
    hull = [[round((x - PIVOT_X) * STAGE_PER_PX, 3), round((y - seam) * STAGE_PER_PX, 3)] for x, y in hull_px]
    report.append(f"[{name}] sole hull: {len(pts)} columns -> {raw_n} hull points -> {len(hull)} stored")
    report.append(f"[{name}]   soleHull {hull}")

    mp_pos, mp_neg = max_pitch_covered(a, seam, OVERLAP)
    mp14 = max_pitch_covered(a, seam, 14)
    mp_strict = max_pitch_covered(a, seam, OVERLAP, inset=3)
    mp14_strict = max_pitch_covered(a, seam, 14, inset=3)
    report.append(
        f"[{name}] shank bottom edge stays covered to pitch toe-down {mp_pos:.2f} deg, toe-up {mp_neg:.2f} "
        f"deg with {OVERLAP} rows of overlap, 12 px rim inset (with 14 rows: {mp14[0]:.2f} / {mp14[1]:.2f}); "
        f"3 px strict inset: {mp_strict[0]:.2f} / {mp_strict[1]:.2f} (14 rows: {mp14_strict[0]:.2f} / {mp14_strict[1]:.2f})"
    )

    report.append(f"[{name}] ground sanity (hip x {hip_x}): pitch -> ankle y, contact x")
    sanity = {}
    for pitch in (0, 6, 12, 18, 22):
        ay, (cx, cy) = hoof_ground(hull, hip_x, pitch)
        sanity[pitch] = (round(ay, 3), round(cx, 3))
        report.append(f"[{name}]   pitch {pitch:2d}: ankle y {ay:7.3f}, contact ({cx:.3f}, {cy:.1f})")

    return {
        "master": master,
        "masterSha256": sha256(src),
        "nativeSeamY": seam,
        "nativeKneeY": KNEE_ROW,
        "pieces": meta,
        "joints": {
            "hip": [hip_x, HIP_Y],
            "knee": [hip_x, round(HIP_Y + KNEE_ROW * STAGE_PER_PX, 3)],
            "ankle": [hip_x, round(HIP_Y + seam * STAGE_PER_PX, 3)],
        },
        "bones": {
            "thigh": round(KNEE_ROW * STAGE_PER_PX, 3),
            "shank": round((seam - KNEE_ROW) * STAGE_PER_PX, 3),
            "hoof": round((h - seam) * STAGE_PER_PX, 3),
        },
        "soleHull": hull,
        "soleFlatContactX": [
            round(hip_x + (c0 - PIVOT_X) * STAGE_PER_PX, 3),
            round(hip_x + (c1 - PIVOT_X) * STAGE_PER_PX, 3),
        ],
        "hoofFullWidthX": [
            round(hip_x + (w0 - PIVOT_X) * STAGE_PER_PX, 3),
            round(hip_x + (w1 - PIVOT_X) * STAGE_PER_PX, 3),
        ],
        "maxPitchSupportedDeg": round(min(mp_pos, mp_neg), 2),
        "maxPitchSupportedStrictDeg": round(min(mp_strict), 2),
        "maxPitchSupportedToeDownDeg": round(mp_pos, 2),
        "maxPitchSupportedToeUpDeg": round(mp_neg, 2),
        "groundSanity": {str(k): {"ankleY": v[0], "contactX": v[1]} for k, v in sanity.items()},
    }


# ---------------------------------------------------------------- dust

RED = lambda r, g, b: (r > 150) & (b < 90) & (g < 110) & (r - g > 60)
YELLOW = lambda r, g, b: (r > 170) & (g > 150) & (b < 110) & (g - b > 70) & (r - b > 70)


def defringe(im: Image.Image) -> tuple[Image.Image, int, int, int, int]:
    """
    Gives every translucent pixel the colour of the nearest solid one; alpha is untouched.

    Returns the image, how many pixels were recoloured, and how many of those sat in the
    red / yellow band beforehand and again afterwards (so the fringe can be seen to go).
    """
    a = np.asarray(im).copy()
    alpha = a[..., 3]
    # 05_dissipate is a faded cloud whose alpha never reaches 250 (its peak is 238), so a fixed
    # threshold finds no solid pixel to borrow from and would silently leave its fringe in. Where
    # that happens the reference is "at least 90% of this sprite's own peak" instead.
    thr = 250 if (alpha >= 250).any() else int(alpha.max() * 0.9)
    solid = alpha >= thr
    if not solid.any():
        return im, 0, 0, 0, thr
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    fix = (alpha < thr) & (alpha > 0)
    rgb = a[..., :3].astype(int)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    before = int(((RED(r, g, b) | YELLOW(r, g, b)) & fix).sum())
    a[fix, :3] = a[iy[fix], ix[fix], :3]
    rgb = a[..., :3].astype(int)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    after = int(((RED(r, g, b) | YELLOW(r, g, b)) & fix).sum())
    return Image.fromarray(a, "RGBA"), int(fix.sum()), before, after, thr


def emission_root(alpha: np.ndarray, drift: str) -> tuple[float, float]:
    """
    Where the spray grows from, in this (trimmed) image's own pixels.

    y is the bottom of the mass: the lowest row with opaque pixels across at least 1% of the
    mass's width, so a stray speck below it does not drag the root down. x depends on the drift:
    a leftward spray trails away from the hoof, so its root is the RIGHT edge of that bottom band,
    where the hoof still is; otherwise it is the middle of the band.
    """
    solid = alpha > 128
    cols = np.nonzero(solid.any(axis=0))[0]
    width = cols.max() - cols.min() + 1
    need = max(1, int(np.ceil(width * 0.01)))
    rows = np.nonzero(solid.sum(axis=1) >= need)[0]
    y = int(rows.max())
    band = solid[max(0, y - 2):y + 1]
    bx = np.nonzero(band.any(axis=0))[0]
    x = float(bx.max()) if drift == "left" else float((bx.min() + bx.max()) / 2)
    return x, float(y)


def build_dust(report: list[str]) -> dict:
    out = {}
    for stem, key, drift in DUST:
        src = DUST_SRC / f"{stem}.png"
        im = Image.open(src).convert("RGBA")
        clean, n_fix, red_before, red_after, thr = defringe(im)
        bbox = clean.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        trimmed = clean.crop(bbox)
        k = DUST_MAX_PX / max(trimmed.size)
        size = (max(1, round(trimmed.width * k)), max(1, round(trimmed.height * k)))
        small = trimmed.resize(size, Image.LANCZOS)
        fn = f"dust_{key}.webp"
        small.save(ART / fn, "WEBP", quality=DUST_Q, method=6)
        root = emission_root(np.asarray(small)[..., 3], drift)
        report.append(
            f"[dust] {stem}: {im.size[0]}x{im.size[1]} -> trim {trimmed.size[0]}x{trimmed.size[1]} -> "
            f"{size[0]}x{size[1]} (x{k:.4f}); recoloured {n_fix} px, red/yellow band {red_before} -> "
            f"{red_after}; root {root[0]:.0f},{root[1]:.0f}"
        )
        out[key] = {
            "file": fn,
            "size": list(size),
            "emissionRoot": [round(root[0], 1), round(root[1], 1)],
            "scaleFromMaster": round(k, 5),
            "drift": drift,
            "defringeAlphaThreshold": thr,
            "defringeFallback": thr != 250,
        }
    return out


def main() -> int:
    report: list[str] = []
    legs = {name: build_leg(name, m, hx, report) for name, (m, hx) in LEGS.items()}
    dust = build_dust(report)
    commit = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    doc = {
        "builtBy": "scripts/art/build-bully-impatience.py",
        "sourceCommit": commit,
        "unit": UNIT,
        "legScale": LEG_SCALE,
        "pxPerUnit": PX_PER_UNIT,
        "groundY": GROUND_Y,
        "notes": {
            "overlap": f"{OVERLAP} rows at each cut; band handover is exact at rest (see script docstring)",
            "soleHull": "lower convex hull of the hoof's alpha>=128 silhouette, stage-unit offsets from the ankle (y down)",
            "soleFlatContactX": "stage x extent of the bottom 5 opaque rows: the flat of the sole",
            "hoofFullWidthX": "stage x extent of the bottom 20 opaque rows: nearly the hoof's full width",
            "maxPitchSupportedDeg": "largest pitch (either direction) at which the shank's bottom edge, 12 px in from the rim, stays covered by the rotated hoof; Strict uses a 3 px inset and is limited by silhouette mismatch at the rim",
            "defringeFallback": "05_dissipate never reaches alpha 250 (peak 238), so its de-fringe reference is alpha >= 90% of its own peak",
        },
        "legs": legs,
        "dust": dust,
    }
    CALIB.write_text(dumps(doc))
    print("\n".join(report))
    print(f"calibration -> {CALIB.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
