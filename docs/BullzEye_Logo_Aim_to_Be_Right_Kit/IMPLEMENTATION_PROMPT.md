# Claude Code implementation prompt — BullzEye brand/logo update

You are working in the existing BullzEye daily estimation/archery game repository. I am providing a finished flat logo asset kit. Implement this as a tightly scoped, production-quality visual update. **The existing logo design is approved; the tagline alone is replaced with “Aim to Be Right”.** Do not redesign the game, change the game name, alter the typography of the existing gold wordmark, or touch character, bird, target, timers, scoring, animation, questions, gameplay, or unrelated UI.

## 1. Audit before modifying
- Locate the live logo asset (brief identifies `ui_logo.webp`), all imports/usages and CSS/background rules, header/footer components, results screens, share metadata, HTML head, existing favicon/manifest/service worker if present, theme logic, and responsive rules.
- Establish a git checkpoint or branch and record current screenshots at representative viewports in play, results, and both themes. Use actual repository paths and conventions, not guessed component names.
- Read `README.md` and `asset_manifest.json`. Inspect the supplied individual PNGs and `qa-size-proof.png`. `preview.html` is a visual reference, not an app implementation.

## 2. Install the supplied brand artwork
- `logo.png` is the canonical **1058×476** PNG master. Its exact original 529:238 aspect ratio is retained (2.222689:1), no margins or added drop shadow. The original wood, lettering, target, arrow and silhouette are preserved; only the interior ribbon text is updated. Do not use the AI-generated compact derivative to replace this main master.
- `logo-no-tagline.png` is the canonical **1058×376** alternate (2.813830:1), with the ribbon removed and bottom wood restored for narrow slots. Preserve its own ratio; do not squash it into the old full-logo ratio.
- `mark.png` is the **512×512** transparent square target/arrow. Use just this mark at extremely narrow widths, and for standard icons.
- Follow the existing asset pipeline. Keep the delivered PNG masters as sources where the project normally stores master art. Convert needed in-game logo variants to optimized alpha WebP using the project's existing conversion process if available. Do not impose a new image library. Compare alpha edges and text on light, warm, and dark backgrounds; avoid aggressive lossy compression. Do not put master and duplicate runtime assets on the critical path. Ensure cache busting through the existing pipeline if filenames are unchanged. Existing CSS adds the drop shadow; preserve it rather than baking a new one into the images.
- Make one reusable logo rendering solution or centralized mapping (in the project's current architecture) instead of scattering variants and thresholds throughout screens. If it remains a CSS background, provide an appropriate accessible label or visually hidden “BullzEye”, with the tagline available as real text where appropriate. If an image element is used, full logo alt text can be “BullzEye — Aim to Be Right”; compact/mark alt text “BullzEye”. Do not add duplicate accessible names for a linked logo or hide actionable controls.

## 3. Responsive implementation

Use the actual rendered slot width, not an assumed viewport width. Existing measured CSS dimensions:

| Existing logo slot | Context | New image | Rendering |
|---|---|---|---|
| 230×103 | desktop in play | full | preserve existing dimensions/position |
| 200×90 | desktop results | full | preserve existing dimensions/position |
| 155×70 | smaller laptop | full | preserve existing dimensions/position |
| 138×62 | tablet | full | preserve existing dimensions/position |
| 108×49 | large phone | compact | 108×~38, center in existing slot |
| 82×37 | ordinary phone | compact | 82×~29, center in existing slot |
| 56×25 | viewport at 320px | mark | 32×32 where the existing header can accommodate it |
| hidden | below 320px / browser zoom | mark | 32×32 where possible, otherwise preserve existing safe hide behavior |

Recommended mapping: full for >=138px of available logo width, compact for 82 to <138px, mark below 82px. The CSS breakpoint that produces these widths depends on the existing header implementation; audit and adapt. If the application already has exact responsive layout breakpoints, align art changes with them. Do not blindly use 138px as the viewport breakpoint. 
- Use contain/center (or equivalent natural intrinsic aspect ratio); no clipping, distortion, baseline jumps, or change in adjacent HUD positions.
- Keep full and compact in the existing reserved slot to avoid layout shift. In mark mode, make room for a square 32px mark where feasible; never stretch it across the former 56×25 box. Existing timer, score, streak, settings and question controls have priority. At heavily zoomed/narrow dimensions, preserve readable UI and allow safe hide fallback if 32px cannot fit.
- Preserve original play and results logo placement, dark/night vs day/warm appearance, and any practice mode/existing navigation semantics. Use full logo whenever the layout allows it (including any larger splash/help/about screens), compact on cramped small headers, mark as icon-only version. Do not add a new slogan elsewhere just because the compact version omits it.
- Ensure only the selected logo variant is downloaded for the initial view as practical (check real network behavior; CSS background, responsive sources, conditional render as appropriate). No three image requests for an invisible logo. Prefer existing CSS and bundler behavior over introducing new runtime measurement or JS.

## 4. Browser icons and social sharing
Use the supplied icon assets without altering the game:
- `favicon.ico`: multi-resolution 16/32/48 px fallback.
- `mark-16.png`, `mark-32.png`, `mark-48.png`: transparent alternatives. Expose the 32px PNG (and optionally 16/48 as type=image/png, sizes=...) plus the ICO fallback at stable public URLs. Do not create multiple competing favicon sets. 
- `apple-touch-icon.png` (180px, opaque navy): link with rel="apple-touch-icon", sizes="180x180".
- `mark-192.png` and `app-icon-512.png`: ordinary app/manifest icons (purpose "any"). The 180px transparent mark is an optional source; use the opaque Apple asset for home screens.
- Only if an existing web app manifest/installability path is present or intentionally supported, update its icons without changing app behavior: use `icon-maskable-512.png` specifically for purpose "maskable" (intentional extra inset, opaque background). Do not declare the transparent regular mark as maskable or add a new service worker, offline behavior, or PWA install flow as part of this task.
- Set Open Graph image to the supplied **`social.png`, 1200×630** and Twitter/X large-card image as appropriate to the existing head/metadata system. Use an absolute HTTPS URL derived from the actual configured production site origin (do not assume a domain has been purchased). Set og:image:width=1200, og:image:height=630, og:image:alt to describe Bully, the target, and the BullzEye logo, and twitter:card=summary_large_image if supported. Existing canonical URLs/title/description should remain correct; if old tagline text appears explicitly in metadata/accessible labels, replace that wording with the new phrase, without inventing marketing copy. Ensure the image is served to link-preview crawlers without authentication and with the correct MIME type. Prefer existing server-rendered/static metadata or pre-render handling; a client-only update may not be seen by crawlers.
- Do not replace the existing share result logic, text, URL or gameplay-specific share cards.

## 5. Verification
- Check output dimensions, transparency, keyline, text spelling/capitalization, no residual “Bully’s Archery Range” on active branding.
- Compare real screenshots in day and night while playing, on practice and results, at widths yielding the 230, 200, 155, 138, 108, 82, and 56px slots. Test a 320px viewport, below 320px via browser/zoom, and a normal phone e.g. 390px. Include retina DPR 2 and a 1× check; the responsive proof is a reference, not a replacement for real screenshots.
- Verify full at the four larger widths, compact at 108/82, target at narrow widths where it fits. No crop, distortions, double shadows, visible alias fringe, mode-specific asset drift, UI overlap, lost interactions or layout shift. Verify keyboard/tab behavior and accessible logo naming. 
- Inspect actual network output and HTTP responses for favicon ICO/PNG, Apple icon, social image and optional manifest; production share URL should resolve (or state if not yet deployed). Check browser tab icon, mobile home-screen preview where available, and social title/description/image metadata in the initial document response.
- Run existing lint, typecheck, tests, e2e where available, and production build. Add narrowly scoped tests for responsive logo selection / metadata if consistent with the existing test architecture. Use screenshot comparisons and note anything not tested on a real device or social platform.
- In your final implementation report, list files and components changed, the selected breakpoints/slot-width mapping, final runtime image sizes and transfer sizes, tests and screenshot paths. State if proposed narrow mode needed a hide fallback, and any unresolved concerns. Keep the rollback path simple.

**Acceptance:** at desktop, the game looks exactly like before aside from “Aim to Be Right”; mobile no longer shows a microscopic tagline; recognizable branding remains at extreme narrow widths when it fits; browser and link sharing have matching brand artwork. No unrelated game behavior changes.
