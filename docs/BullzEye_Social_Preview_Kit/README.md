# BullzEye social link preview — daytime approved artwork

This is the standalone supplemental handoff for implementing the chosen social sharing image. It supersedes only any previous social-preview artwork/metadata recommendation; it does not replace the logo kit or alter the character rig.

| File | Use |
| --- | --- |
| social-preview-master.png | Approved full-quality 1200×630 PNG source |
| bullzeye-social-v1.jpg | Recommended public image, identical composition at 1200×630; optimized sRGB JPEG, about 407 KB |
| IMPLEMENTATION_PROMPT.md | Give to Claude Code together with these files |
| metadata.example.html | Example Open Graph and X/Twitter card tags; placeholder URLs are intentional and must be replaced |
| asset_manifest.json | Verified size, content type, dimensions and SHA-256 |

The optimized JPEG preserves the layout and approved logo and is intended for the single default sharing image on LinkedIn, Slack, Facebook, X/Twitter, Messages, and compatible chat clients. The PNG remains the lossless master. The JPEG uses lossy export; visual QA confirmed the art looks consistent, not pixel-identical to the PNG.

Unzip in a temporary handoff directory, provide the whole kit to Claude, and ask it to follow IMPLEMENTATION_PROMPT.md. Claude must inspect the real project and use the actual deployed HTTPS origin. This handoff has no access to the game's repository or production hosting and has not deployed or tested live link unfurls. Previews depend on the receiving platform, cache and client settings; plain SMS does not guarantee rich previews.
