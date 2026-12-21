"""Background removal for the BullzEye art-kit crops (cream paper background -> transparent alpha).

Border-connected flood fill finds the background. A soft alpha is then solved on a thin band around the
subject, and the colour of band pixels is replaced with the nearest interior colour (decontamination) so
no cream halo is left on dark backgrounds.
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def load(path):
    im = Image.open(path).convert('RGBA')
    a = np.array(im).astype(np.float32)
    return a[..., :3], a[..., 3]


def bg_candidates(rgb, tol=22):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return (r > 226) & (g > 218) & (b > 206) & ((r - b) < 32 + (tol - 22)) & ((r - g) < 14)


def matte(rgb, a_in=None, tol=22, band=3):
    h, w, _ = rgb.shape
    cand = bg_candidates(rgb, tol)
    if a_in is not None:
        cand |= a_in < 40
    lab, n = ndi.label(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    # enclosed pockets that are plainly paper colour (between a horn and the fur, say) are background too
    pockets = cand & ~bg
    plab, pn = ndi.label(pockets)
    if pn:
        psz = ndi.sum(pockets, plab, range(1, pn + 1))
        pdev = ndi.maximum(np.abs(rgb - np.array([253, 248, 240], np.float32)).max(-1), plab, range(1, pn + 1))
        for k in range(pn):
            if psz[k] < 400 and pdev[k] < 14:
                bg |= plab == k + 1
    fg = ~bg
    fg = ndi.binary_opening(fg, iterations=1) | (ndi.binary_erosion(fg, iterations=2))
    fg = ndi.binary_fill_holes(fg)
    # keep every foreground pixel, restore anything the opening dropped that is not background
    fg = fg | (~bg & ~ndi.binary_dilation(bg, iterations=1))
    core = ndi.binary_erosion(fg, iterations=band)
    # nearest core colour for every pixel
    idx = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
    fgc = rgb[idx[0], idx[1]]
    # local background colour: smooth fit through background pixels
    bgmask = ndi.binary_erosion(bg, iterations=2)
    bgc = np.zeros_like(rgb)
    for c in range(3):
        ch = np.where(bgmask, rgb[..., c], 0.0)
        wgt = bgmask.astype(np.float32)
        bgc[..., c] = ndi.gaussian_filter(ch, 12) / np.maximum(ndi.gaussian_filter(wgt, 12), 1e-3)
    d = fgc - bgc
    num = ((rgb - bgc) * d).sum(-1)
    den = (d * d).sum(-1) + 1e-3
    alpha_soft = np.clip(num / den, 0, 1)
    # bands: pixels near the edge (not core, not deep background)
    edge = fg & ~core | (bg & ndi.binary_dilation(fg, iterations=2))
    alpha = np.where(core, 1.0, np.where(edge, alpha_soft, 0.0))
    alpha = np.where(bg & ~edge, 0.0, alpha)
    # weak contrast between fg and bg (cream on cream): trust the hard mask
    weak = den < 600
    alpha = np.where(weak & edge, fg.astype(np.float32), alpha)
    # defringe: band pixels that are still almost background colour are background; thin the weak-contrast rim by 1 px
    near_bg = np.abs(rgb - bgc).max(-1) < 16
    alpha = np.where(edge & near_bg, 0.0, alpha)
    rim = ndi.binary_erosion(alpha > 0.5, iterations=1)
    alpha = np.where(weak & edge & ~rim, np.minimum(alpha, 0.35), alpha)
    alpha = np.clip((alpha - 0.12) / 0.8, 0, 1)
    alpha = np.where(core, 1.0, alpha)
    out = np.where((alpha < 0.999)[..., None], fgc, rgb)
    out = np.dstack([np.clip(out, 0, 255), np.clip(alpha, 0, 1) * 255]).astype(np.uint8)
    return out


def components(rgba, min_area=40, merge=0):
    a = rgba[..., 3] > 24
    if merge:
        a = ndi.binary_dilation(a, iterations=merge)
    lab, n = ndi.label(a, structure=np.ones((3, 3)))
    objs = ndi.find_objects(lab)
    res = []
    for i, sl in enumerate(objs, 1):
        area = int((lab[sl] == i).sum())
        if area >= min_area:
            res.append((i, sl[1].start, sl[0].start, sl[1].stop, sl[0].stop, area))
    return lab, res


def on_checker(rgba, color=(30, 40, 52)):
    h, w, _ = rgba.shape
    bg = np.zeros((h, w, 3), np.float32)
    bg[:] = color
    al = rgba[..., 3:4].astype(np.float32) / 255
    comp = rgba[..., :3] * al + bg * (1 - al)
    return Image.fromarray(comp.astype(np.uint8))
