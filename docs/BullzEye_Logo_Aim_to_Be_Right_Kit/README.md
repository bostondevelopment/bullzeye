# BullzEye — “Aim to Be Right” logo kit

A flat, drop-in visual handoff for the existing BullzEye daily estimation game. This is a branding-only change. The name remains **BullzEye** (capital B and E, lowercase z). The full logo now reads **Aim to Be Right**.

## Artwork

| File | Pixels | Purpose |
|---|---:|---|
| `logo.png` | 1058 × 476 | Primary logo, exact existing 529:238 canvas ratio (2.222689:1) |
| `logo-no-tagline.png` | 1058 × 376 | Compact wordmark, same branding with the ribbon removed, ratio 2.813830:1 |
| `mark.png` | 512 × 512 | Standalone target + arrow, transparent |
| `mark-16.png`, `mark-32.png`, `mark-48.png` | 16, 32, 48 square | Ready-to-use transparent favicon sizes |
| `favicon.ico` | 16, 32, 48 embedded | Multi-resolution fallback favicon |
| `mark-180.png`, `mark-192.png` | 180, 192 square | Transparent alternate icon sizes |
| `apple-touch-icon.png` | 180 × 180 | Opaque navy iOS home-screen icon |
| `app-icon-512.png` | 512 × 512 | Opaque navy general installable app icon |
| `icon-maskable-512.png` | 512 × 512 | Opaque navy, intentionally inset for maskable icon safe area |
| `social.png` | 1200 × 630 | Opaque Open Graph/social card, exact updated logo + existing live Bully art with a newly illustrated range scene |
| `qa-size-proof.png` | 1050 × 1008 | Recommended assets at actual CSS widths on three representative backgrounds |
| `preview.html` | — | Local browser preview, with actual asset sizes and links |
| `asset_manifest.json` | — | Machine-readable source sizes, roles and recommended choices |
| `IMPLEMENTATION_PROMPT.md` | — | Copy/paste prompt for Claude Code |

The primary logo is a localized ribbon edit, composited onto a 2× resample of the supplied transparent 529×238 master. The restored original alpha channel matches exactly; visible pixel differences are restricted to the interior of the parchment ribbon (x=182–840, y=272–401 on the 1058×476 canvas). The unaffected source artwork is not newly authored high-resolution detail. The new compact version reconstructs the formerly covered lower wood edge, and the standalone mark reconstructs the part of the target hidden behind the original lettering. These are derived alternate illustrations, not replacements for the primary logo.

All production logo and target masters have true alpha, no background or added outer shadow. The social card and the dedicated home-screen/maskable icons have intentional opaque backgrounds. Artwork retains original edge shading; do not add shadow into the exported files. All masters are PNG as requested in the supplied brief; Claude can convert the primary/compact/mark runtime images to WebP in the project's build.

## Recommended usage (rendered logo-slot width, not window width)

| Current size | Variant | Visible size |
|---|---|---:|
| 230 × 103 desktop play | Full | 230 × ~103.5 |
| 200 × 90 desktop results | Full | 200 × ~90 |
| 155 × 70 smaller laptop | Full | 155 × ~70 |
| 138 × 62 tablet | Full | 138 × ~62 |
| 108 × 49 large phone | Compact | 108 × ~38 |
| 82 × 37 phone | Compact | 82 × ~29 |
| 56 × 25 at a 320px viewport | Mark | 32 × 32* |
| Below 320px viewport / zoom | Mark, if space permits | 32 × 32* |

*Reserve a 32×32 square when the header height permits; do not force a square to 56×25 or distort a logo to fill the old box. If 32px cannot fit even with the existing header layout, retain the existing safe hide behavior. No timer/score/settings overlap. Keep the existing slot geometry for the 108/82px compact version (center the shorter art). Use each file's intrinsic ratio. The new full tagline is clear at the full desktop and tablet sizes; at 108/82px it inevitably becomes tiny, hence the compact variant. The target mark has been visually checked at 32px, with 16px available for browser tabs.

The preview uses representative day, warm and night colors rather than claiming a live in-game screenshot test. Claude should verify in the real app.

## Handoff

Unzip the entire folder into a temporary handoff location in the repository. Give Claude `IMPLEMENTATION_PROMPT.md`. Do not overwrite the old files before a baseline/checkpoint, and do not modify other game art.
