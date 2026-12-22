# BullzEye camera glance — Amendment 1 (add-on only)

Use this ZIP **alongside** the previously delivered BullzEye_Camera_Glance_Live_Rig_Kit.zip. It does not replace the entire kit, its approved expressions or its ear candidates. This is the feather-separation correction from the supplied A0 amendment.

## Replace/add these three production candidate PNGs

| Action | Path in the original kit / repository import | Contents |
|---|---|---|
| Replace | sprites/head/head_front.png | Same registered front view, without feather, eyes, brow or mouth |
| Replace | sprites/head/head_turn25.png | Same registered intermediate view, without feather, eyes, brow or mouth |
| Add | sprites/feather/feather_front.png | Independent red plume drawn for the front angle, native 257 × 230, pivot (196.5, 226.4) |

Replace the companion head guides and add `sprites/feather/feather_front_guides.png`. Both head canvases remain 618 × 708 at neck pivot (338.27, 616.23). The guides retain all previous dots and add a distinct feather attachment dot. The feather guide has one dot at the quill base. Use `registration_patch.json` to merge only the new data into the original calibration; do not erase its facial and ear calibration.

## Runtime rules

The feather is a member of the existing animated `head/feather` group, behind the hat/head assembly. At baseline and the approximately 25° transition use the shipped live feather (not another copy). At the 0° front hold swap the *feather sprite and its registration*, preserving the same continuous rotation channel, clock and instantaneous rotation. Return to the existing live sprite and attachment on transition back. No second feather. Do not freeze its rotation during any head swap. Use one animation clock and the existing rig's feather rotation.

The three files in reference/ prefixed A0/A1/A2 are the supplied amendment materials; the extra decoded A2 PNG is for QA only, not another runtime asset. QA files show independently composited facial poses solely for review; do not import those into production.

Open `preview.html` to test neutral and continuous sway and both range extremes; use the still images in qa/ for side-by-side verification. The preview is not the live rig.

Read `QA_NOTES.md` and `SUPPLEMENTAL_CLAUDE_PROMPT.md` before integration. The cut removes the feather without changing the facial or neck artwork. The actual torso join still needs verification as described in the QA notes.
