/**
 * Where the game lives in public.
 *
 * The entry document spells this same address out in its sharing metadata, because a crawler
 * has no page to resolve a relative address against and does not run the page's JavaScript. It
 * is written in both places and kept in step by a test, rather than built from the base path,
 * which differs between a local build and the project Pages path.
 */
export const PUBLIC_URL = 'https://bostondevelopment.github.io/bullzeye/';
