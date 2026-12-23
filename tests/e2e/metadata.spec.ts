import { expect, test } from '@playwright/test';
import { PUBLIC_URL } from '../../src/contracts/site';

/**
 * What a link to the game looks like when someone pastes it somewhere.
 *
 * Slack, Messages, LinkedIn and the rest fetch the page as anonymous clients, read the head and
 * leave. They do not run the page's JavaScript, so anything the app sets after it boots is
 * invisible to them, and they never receive a #fragment. These tests therefore ask for the raw
 * document over HTTP and read it as text -- no browser, no scripts -- because a tag that only
 * appears once Preact has rendered would pass any ordinary test and still unfurl as a bare link.
 *
 * The card itself is checked by decoding the bytes the server actually returns. A static host
 * answering a missing file with the app's own index.html is the usual way this breaks: the URL
 * looks fine, the status is 200, and what comes back is a page pretending to be a picture.
 */

const CARD = 'bullzeye-social-v1.jpg';
const DESCRIPTION =
  'Five daily estimation questions. Make your best answers, aim for the bullseye, and see how close you can get.';
const ALT =
  'Bully the bull archer stands beside a large target with a bullseye hit in a sunny woodland range, beneath the BullzEye logo.';

/** Width and height straight out of the JPEG's frame header, so the bytes are really a picture. */
function jpegSize(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(0, 2).toString('hex'), 'should begin with a JPEG marker').toBe('ffd8');
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) throw new Error(`lost the segment chain at byte ${i}`);
    const marker = buf[i + 1] as number;
    const length = buf.readUInt16BE(i + 2);
    // SOF0/1/2/3, 9/10/11, 13/14/15: the frame headers, which carry the size.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + length;
  }
  throw new Error('no frame header in the JPEG');
}

test.describe('a link to the game, as a crawler sees it', () => {
  test('the head carries one complete card, before any script runs', async ({ request }) => {
    const res = await request.get('./');
    expect(res.status()).toBe(200);
    const html = await res.text();
    const head = html.slice(0, html.indexOf('</head>'));

    const card = `${PUBLIC_URL}${CARD}`;
    const expected: Array<[string, string]> = [
      ['<title>', 'BullzEye · Aim to Be Right'],
      ['name="description"', DESCRIPTION],
      ['rel="canonical"', PUBLIC_URL],
      ['property="og:type"', 'website'],
      ['property="og:site_name"', 'BullzEye'],
      ['property="og:title"', 'BullzEye · Aim to Be Right'],
      ['property="og:description"', DESCRIPTION],
      ['property="og:url"', PUBLIC_URL],
      ['property="og:image"', card],
      ['property="og:image:secure_url"', card],
      ['property="og:image:type"', 'image/jpeg'],
      ['property="og:image:width"', '1200'],
      ['property="og:image:height"', '630'],
      ['property="og:image:alt"', ALT],
      ['name="twitter:card"', 'summary_large_image'],
      ['name="twitter:title"', 'BullzEye · Aim to Be Right'],
      ['name="twitter:description"', DESCRIPTION],
      ['name="twitter:image"', card],
      ['name="twitter:image:alt"', ALT],
    ];

    for (const [key, value] of expected) {
      if (key === '<title>') {
        expect(head).toContain(`<title>${value}</title>`);
        continue;
      }
      const attribute = key.startsWith('rel=') ? 'href' : 'content';
      const once = head.split(key).length - 1;
      expect(once, `${key} should appear exactly once`).toBe(1);
      const line = head.split('\n').find((l) => l.includes(key)) ?? '';
      expect(line, `${key}`).toContain(`${attribute}="${value}"`);
    }
  });

  test('the title keeps its middle dot, so the name survives the unfurl', async ({ request }) => {
    /*
     * The separator decides whether anyone sees the name. With an em dash, Messages showed only
     * "Aim to Be Right" -- an em dash is the usual "Site - Page" separator and it splits there.
     * krillion.io carries the same shape with a middle dot and renders whole, site name and all.
     *
     * An em dash here would still be valid HTML, still pass every other test, and still look
     * right in a browser tab; the damage would only ever show up in somebody's text messages,
     * which is why it is worth a test of its own. Matched as attributes, not as words, because
     * the comment above these tags names them in prose.
     */
    const head = (await (await request.get('./')).text()).split('</head>')[0] ?? '';
    for (const attr of ['property="og:title"', 'name="twitter:title"', '<title>']) {
      const line = head.split('\n').find((l) => l.includes(attr)) ?? '';
      expect(line, `${attr} should separate the name with a middle dot`).toContain('\u00b7');
      expect(line, `${attr} should not use an em dash`).not.toContain('\u2014');
    }
  });

  test('nothing in the head is a placeholder or a machine on this desk', async ({ request }) => {
    const head = (await (await request.get('./')).text()).split('</head>')[0] ?? '';
    for (const bad of ['example.invalid', 'example.com', 'localhost', '127.0.0.1', 'ACTUAL-', 'TODO']) {
      expect(head.toLowerCase(), `the head should not mention ${bad}`).not.toContain(bad.toLowerCase());
    }
    // The old PNG card is gone, so nothing can unfurl the superseded artwork.
    expect(head).not.toContain('social.png');
  });

  test('the card is really there, and is really a 1200 by 630 photograph', async ({ request }) => {
    const res = await request.get(`./${CARD}`);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('image/jpeg');
    const body = await res.body();
    expect(jpegSize(body)).toEqual({ width: 1200, height: 630 });
    // A static host that answers a missing file with the app shell would still have sent 200.
    expect(body.subarray(0, 64).toString('utf8')).not.toContain('<!DOCTYPE');
  });

  test('the build still claims the custom domain', async ({ request }) => {
    /*
     * public/CNAME is what keeps GitHub Pages serving the site at bullzeye.gg. It is one line in
     * a file nothing else reads, so dropping it would not break a build, a type or any other
     * test -- it would quietly hand the site back to the github.io address and take every
     * address in the head out of step with where the game actually lives.
     */
    const res = await request.get('./CNAME');
    expect(res.status()).toBe(200);
    expect((await res.text()).trim()).toBe(new URL(PUBLIC_URL).hostname);
  });

  test('the superseded PNG card is no longer served', async ({ request }) => {
    /*
     * Not a check for 404. This host answers a missing file with the app's own index document at
     * status 200, and a static host may answer with a 404 page that is also 200 -- so the honest
     * question is not what the status says but whether a picture comes back. If the old card were
     * still deployed, these bytes would begin with the PNG marker.
     */
    const res = await request.get('./social.png');
    const body = await res.body();
    expect(res.headers()['content-type'] ?? '').not.toContain('image/');
    expect(body.subarray(0, 8).toString('hex'), 'the old card should not still be served').not.toBe('89504e470d0a1a0a');
  });
});
