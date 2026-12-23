/**
 * Where the game lives in public.
 *
 * The entry document spells this same address out in its sharing metadata, because a crawler
 * has no page to resolve a relative address against and does not run the page's JavaScript. It
 * is written in both places and kept in step by a test, rather than built from the base path,
 * which differs between a local build and the project Pages path.
 */
export const PUBLIC_URL = 'https://bullzeye.gg/';

/**
 * The address as it is written on a share card.
 *
 * No scheme and no trailing slash: the card is plain text, the places it gets pasted into --
 * Messages, Slack, Discord, X -- all make a bare `www.` address a link on their own, and a card
 * that opens with `https://` reads like a machine wrote it. The capitals are decoration; a host
 * is case-insensitive.
 *
 * This has to be the `www` of the same site `PUBLIC_URL` names, and a test holds the two
 * together. It also means the `www` host must answer: an apex-only domain leaves every shared
 * card pointing at nothing.
 */
export const PUBLIC_HOST = 'www.BullzEye.gg';
