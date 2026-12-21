# Prompts: paint what the picture does not show

For an image generator. Attach `reference/approved_picture.png` every time, plus the files named in each prompt. Do them in order; the first one matters most, because it is what lets this Bully move.

## Style text (paste at the top of every prompt)

> Match the attached picture exactly: same character, colours, dark brown outline, painted fur and wood texture, and light from the top left. Polished cartoon game art. Do not redesign anything. No text, no captions, no watermark. Transparent PNG, no ground shadow, no neighbouring objects, nothing cropped by the edge.

## 1. Bully in separate parts

Attach `character/bully_aim_full.png` and `character/parts/head.png`.

> Paint this bull as separate animation parts, all at the same scale, each at least twice the size it has in the picture. Finish the areas that are hidden in the picture. Every joint end continues as plain fur or cloth so parts can overlap. One part per image:
> 1. head with no hat, eyes, brows or mouth. 2. hat without feather. 3. feather. 4. near horn. 5. far horn. 6. near ear. 7. far ear.
> 8. torso with collar, strap, belt and pouch, no arms. 9. tunic skirt. 10. near leg. 11. far leg. 12. tail. 13. quiver with arrows.
> 14. near upper arm with rolled sleeve. 15. near forearm. 16. far upper arm with sleeve. 17. far forearm.
> 18. gloved hand gripping a bow. 19. gloved hand hooking a string. 20. open gloved hand. 21. relaxed gloved hand.
> 22. upper bow limb. 23. lower bow limb. 24. bow grip. Do not paint the bow string.

## 2. Faces

Attach `character/parts/head.png`.

> Paint these for this bull's head, same angle and size in every image. Eyes, as a pair: open, focused, wide, happy, sad, closed, dizzy. Brows, as a pair: neutral, focused, raised, sad. Muzzle with nose ring, identical every time except the mouth: closed, small smile, big open laugh, gritted teeth, surprised "o", frown.

## 3. Whole poses (to check the parts against)

Attach `reference/earlier_poses_aim_cheer_miss.png`.

> Paint this bull, same size and standing on the same ground line, in four poses: waiting with the bow lowered and an arrow ready; just after releasing the arrow; cheering with the bow raised; covering his eyes after a miss.

## 4. Background, repainted

Attach `background/range_clean.png`, with `background/repaint_mask.png` as the mask if the tool takes one.

> Repaint only the masked areas so they are as crisp as the rest: tree branch and leaves, hills, trees, rocks, a continuous wooden fence, grass and dirt path. Keep everything else unchanged. No characters, target, signs or text. Opaque, twice the current size.

Then, for phones:

> Extend the same scene upward and downward into a 4:5 portrait, with more tree and sky above and more dirt path below. Keep the left and centre calm.

## 5. Target and stand

Attach `target/target_clean.png`.

> Paint this target at the same angle at twice the size, with crisp rings and no arrows. Then paint its wooden stand alone, with the parts hidden behind the board finished.

## 6. Larger interface pieces

Attach `ui/logo.png`, `ui/sign_score_blank.png`, `ui/points_bar_blank.png` and the medals.

> Repaint each of these at three times the size, one per image, same shapes and proportions. Only the logo has lettering: "BullzEye" and "Bully's Archery Range". Every sign, button and bar stays blank.

## When the art comes back

Put the files in `docs/bullzeye_art_kit_v6/painted/` with the names used above, and tell the coding assistant which prompt each came from. Reject anything whose outline, colours or proportions do not match the approved picture.
