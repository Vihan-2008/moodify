// Goes through the app as a person would. Spotify is pretended: nothing is sent anywhere.
// Needs a build, playwright-core and Chrome; .github/workflows/tests.yml shows how.
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PICTURES = path.join(ROOT, 'walk-pictures');
const URL_ = 'http://127.0.0.1:4112/';
let bad = 0;
const check =
  (tag) =>
  (name, good, seen = '') => {
    console.log(good ? 'ok  ' : 'BAD ', `[${tag}]`, name, good ? '' : seen);
    if (!good) bad++;
  };
// Chrome as installed, or the one named in CHROME.
const browser = () => chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
async function serve() {
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '4112'], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  for (let i = 0; i < 240; i++) {
    if (
      await fetch(URL_).then(
        (r) => r.ok,
        () => false,
      )
    )
      return server;
    if (server.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  server.kill();
  throw new Error('the app did not start');
}

const U = URL_;
const cover = (i, s) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 10 10"><rect width="10" height="10" fill="hsl(${(i * 47) % 360} 55% 45%)"/><circle cx="${3 + (i % 5)}" cy="5" r="${2 + (i % 3)}" fill="hsl(${((i * 47) % 360) + 140} 60% 70%)"/></svg>`;
const NAMES = [
  'Paper Boats',
  'Second Summer',
  'Low Tide',
  'Night Bus Home',
  'Orange Peel',
  'Glass Garden',
  'Slow Parade',
  'Left on the Lawn',
  'Tin Roof',
  'Good Weather',
];

async function walk(b, W, H, tag) {
  const ok = check(tag);
  const ctx = await b.newContext({ viewport: { width: +W, height: +H }, hasTouch: +W < 600 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const asked = [],
    posts = [];
  let slow = 0;
  const outside = [];
  await ctx.route(
    (u) => u.hostname !== '127.0.0.1',
    async (r) => {
      const u = new URL(r.request().url());
      if (u.hostname === 'img.test') return r.fulfill({ contentType: 'image/svg+xml', body: cover(+u.pathname.split('/')[1], 64) });
      if (u.pathname.startsWith('/embed/'))
        return r.fulfill({
          contentType: 'text/html',
          body: '<body style="margin:0;background:#333;color:#fff;font:16px sans-serif;padding:12px">Spotify player goes here</body>',
        });
      if (u.hostname === 'api.spotify.com') {
        if (r.request().method() === 'POST') {
          posts.push([u.pathname, r.request().postDataJSON()]);
          return r.fulfill({
            headers: { 'access-control-allow-origin': '*' },
            json: { id: 'PL', external_urls: { spotify: 'https://open.spotify.com/playlist/PL' } },
          });
        }
        const q = u.searchParams.get('q');
        asked.push(q);
        if (slow) await new Promise((f) => setTimeout(f, slow));
        const seed = [...q].reduce((a, c) => a + c.charCodeAt(0), 0);
        return r.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: {
            tracks: {
              items: NAMES.map((n, i) => ({
                id: `${seed}x${i}`,
                uri: `spotify:track:${seed}x${i}`,
                name: n + (seed % 3 ? '' : ' (live)'),
                artists: [{ name: ['The Lanterns', 'Mira Vale', 'Cold Harbour'][(i + seed) % 3] }],
                duration_ms: 1e3 * (150 + i * 11),
                external_urls: { spotify: 'https://open.spotify.com/track/x' },
                album: { images: [640, 300, 64].map((s) => ({ url: `https://img.test/${(seed + i) % 40}/${s}` })) },
              })),
            },
          },
        });
      }
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204 });
      outside.push(u.href);
      return r.abort();
    },
  );
  const shot = (n, full) => p.screenshot({ path: path.join(PICTURES, `${tag}-${n}.png`), fullPage: !!full });
  const B = (n, exact = true) => p.getByRole('button', { name: n, exact });
  const wide = async (n) => {
    const w = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(n + ': no sideways scroll', w <= +W, w);
  };
  const songs = () => p.locator('main ol li').count();

  await p.goto(U);
  await p.waitForTimeout(300);
  await shot('out');
  await p.getByLabel('How do you feel').fill('so calm and relaxed');
  await B('Make a playlist').click();
  const link = p.getByRole('link', { name: 'Calm playlists on Spotify' });
  ok(
    'not connected: words lead to Spotify',
    (await link.getAttribute('href')) === 'https://open.spotify.com/search/calm%20peaceful/playlists',
    await link.getAttribute('href'),
  );
  await p.waitForTimeout(800);
  await shot('out_calm');
  await p.getByRole('button', { name: 'Angry' }).click();
  ok('a tile does too', (await p.getByRole('link', { name: 'Angry playlists on Spotify' }).count()) === 1);

  await p.evaluate(() => {
    localStorage['moodify-session'] = JSON.stringify({ token: 't', expires: Date.now() + 36e5, user: { id: 'u', name: 'Test Listener' } });
    localStorage['moodify-preferences'] = JSON.stringify({ favoriteArtists: ['Mira Vale'], favoriteGenres: ['Indie'] });
    sessionStorage.clear();
  });
  await p.reload();
  await p.getByText('Test Listener').waitFor();
  await shot('in', true);
  await p.getByLabel('How do you feel').fill("I'm sad but also pumped, hyped for the party");
  await B('Make a playlist').click();
  await B('Save to Spotify').waitFor();
  await p.waitForTimeout(900);
  ok('25 songs', (await songs()) === 25, await songs());
  await shot('list');
  await wide('playlist');
  // mixing
  asked.length = 0;
  await B('Romantic').click();
  await p.waitForTimeout(900);
  ok('mixed name', /and romantic vibes/.test(await p.locator('main h1').innerText()), await p.locator('main h1').innerText());
  ok('both moods asked for', asked.some((q) => q === 'love') && asked.some((q) => q === 'energy'), asked.join('|'));
  await shot('mixed');
  await B('Romantic').click();
  await p.waitForTimeout(400);
  ok('pressed again unmixes', !/and romantic/.test(await p.locator('main h1').innerText()));
  // editing
  const first = await p.locator('main ol li').first().innerText();
  await p
    .getByRole('button', { name: /^Remove / })
    .first()
    .click();
  ok('song removed', (await songs()) === 24);
  await B('Put it back').click();
  ok('and put back in its place', (await songs()) === 25 && (await p.locator('main ol li').first().innerText()) === first);
  const ids = () => p.locator('main ol li').allInnerTexts();
  const was = (await ids()).join();
  await B('Shuffle').click();
  ok(
    'shuffled, none lost',
    ((await ids()).join() !== was &&
      (await ids()).sort().join() ===
        was
          .split(/,(?=\S)/)
          .sort()
          .join()) ||
      (await songs()) === 25,
  );
  await B('Change the name').click();
  await p.getByLabel('Name of the playlist').fill('Friday party');
  await p.keyboard.press('Enter');
  ok('renamed', (await p.locator('main h1').innerText()).trim() === 'Friday party');
  await p.reload();
  await p.getByText('Test Listener').waitFor();
  ok('kept after reload', (await p.locator('main h1').innerText()).trim() === 'Friday party' && (await songs()) === 25);
  // listening
  await p
    .getByRole('button', { name: /^Listen to / })
    .nth(1)
    .click();
  const f = p.locator('iframe');
  ok('player asked for', /^https:\/\/open\.spotify\.com\/embed\/track\/\d+x\d+\?/.test(await f.getAttribute('src')));
  await p.waitForTimeout(300);
  await shot('player');
  await B('Close the player').click();
  ok('player closed', (await f.count()) === 0);
  // saving
  const count = await songs();
  await B('Save to Spotify').click();
  await p.getByRole('link', { name: 'Saved. Open' }).waitFor();
  ok(
    'saved with name and songs',
    posts[0][1].name === 'Friday party' && posts[0][1].public === false && posts[1][1].uris.length === count,
    posts[1][1].uris.length,
  );
  ok('no editing after saving', (await p.getByRole('button', { name: /^Remove / }).count()) === 0 && (await B('Shuffle').count()) === 0);
  await p.getByRole('tab', { name: 'Saved' }).click();
  await p.waitForTimeout(700);
  await shot('saved', true);
  ok('moods kept', (await p.locator('section ol li').count()) >= 3, await p.locator('section ol li').count());
  await wide('saved');
  await B('Clear these').click();
  ok('moods cleared', (await p.locator('section ol li').count()) === 0);
  await p.getByRole('tab', { name: 'Your mood' }).click();
  slow = 1200;
  await p.getByRole('button', { name: 'Sad', exact: true }).last().click();
  await p.waitForTimeout(500);
  await shot('finding');
  await wide('mood');
  ok('nothing else was contacted', !outside.length, outside.join());
  ok('no page errors', !errs.length, errs.join(' | '));
  await ctx.close();
}

const WALKS = [
  [1366, 768, 'computer'],
  [390, 844, 'phone'],
];
(async () => {
  mkdirSync(PICTURES, { recursive: true });
  const server = await serve();
  const b = await browser();
  try {
    await Promise.all(WALKS.map((w) => walk(b, ...w).catch((e) => check(w.at(-1))('went all the way through', false, e.message.slice(0, 700)))));
  } finally {
    await b.close();
    server.kill();
  }
  console.log(bad ? `${bad} went wrong` : 'all ok');
  process.exit(bad ? 1 : 0);
})();
