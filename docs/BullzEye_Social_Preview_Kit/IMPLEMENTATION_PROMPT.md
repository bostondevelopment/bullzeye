# Claude Code implementation prompt — BullzEye social link previews

You are working in the existing BullzEye web game repository. Implement the approved daylight share-card art so a URL to the game can unfurl with the correct brand image, title and description in LinkedIn, Slack, Facebook, X/Twitter, iMessage and other compatible messaging apps. This is a metadata/static-asset integration, not a redesign of the game.

## 1. Approved assets

The supplied handoff contains:
- `social-preview-master.png`: original approved 1200×630, RGB, full-quality PNG. Preserve it as the source artwork.
- `bullzeye-social-v1.jpg`: optimized 1200×630, sRGB JPEG (~407 KB), visually checked against the PNG. This is the **recommended public preview image**. Its composition and embedded logo are unchanged.
- `metadata.example.html`: illustrative tag contract using a deliberately non-production URL. Adapt it to the actual project and deployment; do not copy placeholders to production.

The card shows Bully with the oversized target in bright daytime, the approved BullzEye wordmark and “Aim to Be Right” ribbon. No extra text is baked into it. Do not generate replacement art, crop the approved image, add overlays, replace the header logo, or change gameplay.

## 2. Audit first

1. Inspect the repository and its framework/build/deployment conventions. Locate actual HTML templates, server-rendered/static metadata, public assets, existing OG/X cards, canonical URL handling, robots directives, hosting/CDN redirects, deployment config, share buttons, and route handling.
2. Determine the **real canonical production HTTPS origin** from existing config/deployed settings. Do not assume any domain discussed previously was purchased or deployed. Use the project's trusted production origin configuration, never an untrusted Host header or an inferred URL from the browser. If the production origin is genuinely unknown, implement a clear configuration and report the missing value; fail or explicitly flag invalid production metadata rather than ship example.invalid, localhost, a private staging URL, or an unresolved placeholder.
3. Record a baseline and create a checkpoint/branch according to project conventions. Keep scope limited to this feature.

## 3. Install the approved public image

- Place `bullzeye-social-v1.jpg` in the repository's existing public/static asset area, following naming conventions. Keep the full-quality PNG as a design master wherever source art belongs; don't expose it as a second competing card image or bundle both into the gameplay critical path.
- Serve the exact JPEG at a stable, versioned, publicly reachable HTTPS URL, for example `/assets/social/bullzeye-social-v1.jpg` (example path only; use repo conventions). It must return status 200, Content-Type: image/jpeg, and actual JPEG pixels at 1200×630; never an SPA index document, redirect to login, HTML error page, or image optimizer route requiring cookies.
- Use the site's existing caching/CDN conventions. Use a versioned/hash filename with long-lived asset caching if appropriate; when the art changes, update the image URL/version and refresh relevant metadata/HTML caching. Don't overwrite a heavily cached filename and expect immediate propagation. Keep the HTML metadata cache coherent with the new asset.
- Image must be fetchable by anonymous, non-JS crawlers. Avoid auth, expiring signed URLs, geo restrictions, hotlink blocking, or crawler challenges for this public asset and public share page. Check application routing, robots.txt and hosting/WAF/CDN configuration for narrowly scoped problems that block preview retrieval. Do not disable security broadly, alter access to private routes, or permit unrelated crawlers just to make previewing work.

## 4. Publish metadata in the initial HTML response

Use the project's established metadata APIs or HTML template. These tags MUST exist in the raw document returned to anonymous HTTP clients before JavaScript execution. If this is a Vite/React SPA, use the served index.html / build-time HTML mechanism for the default game entry and any existing route architecture that needs metadata. If framework-managed SSR/SSG exists, use its native metadata facilities. Do not rely solely on React useEffect, client head mutations, browser injection, or a hash fragment route to deliver crawler-specific metadata. Crawler requests do not include URL fragments. Do not introduce SSR or a new rendering system just for a single static preview if the existing initial HTML is sufficient.

Recommended default metadata copy (preserve existing equivalent approved text if appropriate):
- Page title: BullzEye — Aim to Be Right
- Preview title: BullzEye — Aim to Be Right
- Description: Five daily estimation questions. Make your best guesses, aim for the bullseye, and see how close you can get.
- Site name: BullzEye
- Image alt: Bully the bull archer stands beside a large target with a bullseye hit in a sunny woodland range, beneath the BullzEye logo.

Confirm the description accurately reflects current gameplay (5 questions per day); if implementation differs, use accurate existing copy instead. Use short, natural metadata, without changing any visible in-game text.

Set:
- `<title>` and `meta name="description"` (coordinate with existing title/SEO config).
- `link rel="canonical"` pointing to the actual canonical public game page.
- Open Graph: `og:type=website`, `og:site_name=BullzEye`, `og:title`, `og:description`, `og:url` (actual canonical page URL), `og:image` (absolute HTTPS URL to approved JPEG), `og:image:secure_url` (same HTTPS URL if used), `og:image:type=image/jpeg`, `og:image:width=1200`, `og:image:height=630`, and `og:image:alt`.
- X/Twitter: `twitter:card=summary_large_image`, `twitter:title`, `twitter:description`, `twitter:image` (same absolute public JPEG URL), and `twitter:image:alt`. Use existing verified account handle information only if already configured; omit optional twitter:site/creator if unknown.
- Keep metadata singular and consistent. Remove stale competing image tags/duplicate card definitions for this page; if framework already supplies tags, update them there, not in a second system. Properly escape/serialize dynamic values. Respect route-level titles and canonical URLs when appropriate.

All placeholder URLs in the example must resolve to the actual scheme, origin and paths. If pages already use an intentional canonical/share policy, preserve it; do not canonicalize distinct pages incorrectly.

## 5. Existing share behavior

- Verify the game's share button(s), native Web Share API, clipboard/share text (including result squares if present), daily/play/practice/result links and any platform-specific share targets.
- Preserve current score/result copy, formatting, and link semantics. Ensure the shared text includes the intended **public game URL** (not a local dev URL, the JPEG URL, or a private route). Keep the general promotional card as the default preview, not a dynamically generated per-player image.
- For existing public share-result routes, inspect the initial document and apply the appropriate existing metadata/canonical policy. Where a publicly shared URL uses a hash route, the fragment isn't sent to the server; ensure its base document has the default preview. Do not add personalized metadata, expose private scores, create new share routes or change gameplay/navigation unless separately approved.
- No new SDK, Slack app, LinkedIn app or platform credentials needed for the default URL preview. Links are unfurled by the receiving app when supported; do not attach the image as a user-uploaded file or share only the picture instead of the game link.
- Do not ship any UI elements merely to preload the social preview image. Opening the game normally should not download the large preview solely because it is in metadata.

## 6. Verification and deployment checklist

### Local/CI
Use the real framework/test runner and existing scripts. Add a focused integration/HTML metadata regression test if consistent with the repo:
- Build/serve the app, GET the intended public share URL and parse the raw HTML, without JS. Assert that the expected tags exist exactly once and have accurate values, the production image is 1200×630 and its MIME type matches.
- Verify the image is served as an image with status 200; avoid an SPA wildcard response for missing static assets. Check asset existence in final build output, no production-placeholder domains, and no stale logo/tagline preview.
- Verify the existing shared URL and share text are unchanged except for an intentional, documented correction to an incorrect URL.
- Check the card at full size and a 300px-wide thumbnail. The approved composition deliberately frames Bully and target tightly; platforms may crop or use compact previews.

### After deployment
With the actual canonical URL and JPEG URL substituted, use an anonymous HTTP GET, follow legitimate HTTP redirects, and inspect final URLs/statuses/headers and the original HTML:
```sh
PAGE='https://ACTUAL-PRODUCTION-ORIGIN/ACTUAL-SHARE-PATH'
IMAGE='https://ACTUAL-PRODUCTION-ORIGIN/ACTUAL-ASSET-PATH/bullzeye-social-v1.jpg'
curl -fsSL -D /tmp/bullzeye-page-headers.txt "$PAGE" -o /tmp/bullzeye-page.html
curl -fsSL -D /tmp/bullzeye-image-headers.txt "$IMAGE" -o /tmp/bullzeye-preview.jpg
# Parse the head with the project's existing HTML parser or inspection tool,
# and verify the JPEG with an available image decoder (e.g., identify).
```
Use a suitable temp directory rather than assuming /tmp paths when not on Unix. Do not consider curl -I alone sufficient: confirm the body and dimensions. Check any robots or CDN/WAF conditions affecting the public URLs and repeat the GET as representative preview crawler agents where useful (Slackbot-LinkExpanding, facebookexternalhit, Twitterbot, LinkedInBot). Simulated user agents are only a diagnostic, not proof of platform delivery.

| Platform | How to validate |
|---|---|
| LinkedIn | Post Inspector (https://www.linkedin.com/post-inspector/) with the real game URL; inspect preview and refresh cached info if needed. Preview a draft post without publishing. |
| Facebook / Messenger | Sharing Debugger (https://developers.facebook.com/tools/debug/); inspect scraped tags, use Scrape Again if needed, and test a private conversation/draft where authorized. |
| Slack | Paste the game link in an authorized test channel/self-DM with link previews enabled; inspect the classic unfurl. The service caches results, and workspace/app settings can influence presentation. |
| X / Twitter | Confirm explicit summary_large_image metadata in the raw HTML, verify the image URL is public, then inspect an authorized test or draft where preview is available. Do not assume a validator is available or that a draft is definitive. |
| iMessage / Apple Messages | Send or paste the public URL into a private test conversation with link previews enabled; check the title, domain and image. Apple Messages supports Open Graph metadata and doesn't execute page JavaScript to build its rich preview. |
| WhatsApp, Discord, Teams, RCS / other chat clients | Test an authorized private draft or self-chat where possible. Ensure clients can reach the same public URL; app settings, platform caching, sender/receiver behavior and network conditions can change the actual preview. Plain SMS by itself has no guaranteed image preview; it is a feature of the messaging client. |

Do not send messages, publish posts, or deploy publicly without the user's authorization and existing repo workflow. Report any manual platform checks that need the user's account, real device or deployed URL rather than pretending those checks passed. Cached previews may need re-scraping or time; older posts do not necessarily update. If the asset changes later, use a new versioned image URL and refresh the original share page metadata without breaking its canonical URL.

### Completion
Run project lint/typecheck/tests and production build. Summarize:
- Actual changed paths, public image URL and canonical game/share URL.
- Metadata title, description, and image MIME/dimensions.
- Test results, crawler/deployment reachability findings, and platform checklist with passed vs pending.
- Any required configuration or cache refresh, and rollback/checkpoint.

Acceptance: a publicly shared BullzEye game link returns complete initial-HTML metadata referencing the approved optimized daytime preview. Compatible clients can fetch and render that image, with no extra text in the artwork or unrelated gameplay changes. The appearance, cropping, caching and availability of previews remain controlled by the receiving platform, so do not claim universal or identical display.

## Official reference links
- Open Graph: https://ogp.me/
- Slack classic unfurls: https://docs.slack.dev/messaging/unfurling-links-in-messages/
- Slack crawler behavior: https://api.slack.com/robots
- LinkedIn sharing: https://www.linkedin.com/help/linkedin/answer/a525301
- LinkedIn refreshing cached URLs: https://www.linkedin.com/help/linkedin/answer/a6233775
- Meta sharing debugger: https://developers.facebook.com/tools/debug/
- Apple Messages rich previews: https://developer.apple.com/documentation/technotes/tn3156-create-rich-previews-for-messages
