// Run: node --test   (needs Playwright with Chromium; nothing else to install)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { build } = require('../tools/build-es.js');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const GAMES = ['mexican-ninja', 'zomvilles', 'helix-tower', 'dumb-choices'];
let server, browser, url;

// Behaves like GitHub Pages: a missing address answers 404.html with status 404.
before(async () => {
  server = http.createServer((req, res) => {
    const asked = path.join(ROOT, new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
    const found = fs.existsSync(asked);
    const file = found ? asked : path.join(ROOT, '404.html');
    res.writeHead(found ? 200 : 404, { 'content-type': TYPES[path.extname(file)] ?? 'text/plain' });
    fs.createReadStream(file).pipe(res);
  }).listen(0);
  await new Promise((done) => server.once('listening', done));
  url = `http://localhost:${server.address().port}`;
  browser = await chromium.launch();
});
after(async () => { await browser.close(); server.close(); });

const open = async (options = {}, address = '/') => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ...options });
  page.failures = [];
  page.on('pageerror', (error) => page.failures.push(error.message));
  page.on('response', (r) => r.status() >= 400 && page.failures.push(r.url()));
  await page.goto(url + address, { waitUntil: 'load' });
  return page;
};
// Selection lands a frame later when the browser animates it.
const chosen = (page, game) => page.locator(`#tab-${game}[aria-selected="true"]`).waitFor({ timeout: 2000 });
const pick = async (page, game) => { await page.click(`#tab-${game}`); await chosen(page, game); };
const visibleTitles = (page) => page.locator('.game h2:visible').allTextContents();

for (const [width, address] of [[360, '/'], [768, '/'], [1280, '/'], [360, '/es/'], [1024, '/es/'], [1280, '/es/']]) {
  test(`no horizontal scroll with any game at ${width}px on ${address}`, async () => {
    const page = await open({ viewport: { width, height: 780 } }, address);
    for (const game of GAMES) {
      await pick(page, game);
      const overflow = await page.evaluate(() => Math.max(...[...document.body.querySelectorAll('*:not(.roster span):not(.skip)')].map((e) => e.getBoundingClientRect().right)) - innerWidth);
      assert.ok(overflow <= 0.5, `${game} sticks out ${overflow}px`);
    }
    assert.deepEqual(page.failures, []);
    await page.close();
  });
}

test('game art keeps its proportions and is never cropped, at any window size', async () => {
  const page = await open();
  for (const [width, height] of [[360, 640], [700, 900], [761, 600], [1024, 768], [1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    for (const game of GAMES) {
      await pick(page, game);
      const art = await page.locator('.selected .art').evaluate(async (img) => {
        await img.decode();
        const frame = img.parentElement.getBoundingClientRect();
        return { shown: img.offsetWidth / img.offsetHeight, real: img.naturalWidth / img.naturalHeight, width: img.offsetWidth, fits: img.offsetWidth <= frame.width + 1 && img.offsetHeight <= frame.height + 1 };
      });
      const where = `${game} at ${width}x${height}`;
      assert.ok(Math.abs(art.shown / art.real - 1) < 0.01, `${where} is stretched: ${art.shown} vs ${art.real}`);
      assert.ok(art.fits, `${where} overflows its frame`);
      assert.ok(art.width >= 170, `${where} is too small: ${art.width}px`);
    }
  }
  await page.close();
});

test('clicking a game shows only that game, recolours the page and updates the URL', async () => {
  const page = await open();
  assert.deepEqual(await visibleTitles(page), ['Mexican Ninja']);
  await pick(page, 'zomvilles');
  assert.deepEqual(await visibleTitles(page), ['Zomvilles']);
  assert.equal(new URL(page.url()).hash, '#zomvilles');
  assert.equal(await page.getAttribute('meta[name="theme-color"]', 'content'), '#b23a12');
  await page.close();
});

test('arrows, Home and End move through the roster and wrap around', async () => {
  const page = await open();
  await page.focus('#tab-mexican-ninja');
  for (const [key, expected] of [['ArrowLeft', 'dumb-choices'], ['ArrowRight', 'mexican-ninja'], ['End', 'dumb-choices'], ['Home', 'mexican-ninja']]) {
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.game), expected, key);
    await chosen(page, expected);
  }
  assert.equal(await page.locator('.roster [tabindex="0"]').count(), 1);
  await page.close();
});

test('a shared link opens its game and an unknown one falls back to the first', async () => {
  const shared = await open({}, '/#helix-tower');
  assert.deepEqual(await visibleTitles(shared), ['Helix Tower 3D']);
  const unknown = await open({}, '/#nope');
  assert.deepEqual(await visibleTitles(unknown), ['Mexican Ninja']);
  await shared.close(); await unknown.close();
});

test('picking games quickly ends on the last one', async () => {
  const page = await open();
  await page.evaluate(() => ['zomvilles', 'helix-tower', 'mexican-ninja'].forEach((game) => document.querySelector(`#tab-${game}`).click()));
  await page.waitForFunction(() => !document.documentElement.classList.contains('opening'));
  assert.deepEqual(await visibleTitles(page), ['Mexican Ninja']);
  assert.deepEqual(page.failures, []);
  await page.close();
});

test('the art tilts with the pointer and rests when it leaves', async () => {
  const page = await open();
  const tilt = () => page.evaluate(() => Number(document.querySelector('.select-screen').style.getPropertyValue('--tilt-x')));
  await page.mouse.move(1200, 300);
  await page.waitForTimeout(700);
  assert.ok(await tilt() > 0.6);
  await page.evaluate(() => document.querySelector('.select-screen').dispatchEvent(new PointerEvent('pointerleave')));
  await page.waitForTimeout(900);
  assert.ok(Math.abs(await tilt()) < 0.05);
  await page.close();
});

test('swiping the art sideways changes the game on touch screens; scrolling does not', async () => {
  const page = await open({ viewport: { width: 360, height: 740 }, hasTouch: true });
  const swipe = (dx, dy) => page.evaluate(([dx, dy]) => {
    const target = document.querySelector('.selected .art');
    const at = (x, y) => new Touch({ identifier: 1, target, clientX: x, clientY: y });
    target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [at(180, 300)] }));
    target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [at(180 + dx, 300 + dy)] }));
  }, [dx, dy]);
  await swipe(20, 160);
  await chosen(page, 'mexican-ninja');
  await swipe(-120, 10);
  await chosen(page, 'zomvilles');
  await swipe(120, 10);
  await chosen(page, 'mexican-ninja');
  await page.close();
});

test('reduced motion removes animations, particles and tilt', async () => {
  const page = await open({ reducedMotion: 'reduce' });
  await pick(page, 'zomvilles');
  await page.mouse.move(1200, 300);
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  assert.equal(await page.locator('.particles').count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('.select-screen').style.getPropertyValue('--tilt-x')), '');
  await page.close();
});

test('the Spanish page is up to date with the English one', () => {
  // build() also throws when a text lacks a translation.
  assert.equal(fs.readFileSync(path.join(ROOT, 'es/index.html'), 'utf8'), build(), 'run: node tools/build-es.js');
});

test('changing language keeps the chosen game, both ways', async () => {
  const page = await open();
  await pick(page, 'zomvilles');
  await page.click('.language');
  await page.waitForURL('**/es/#zomvilles');
  await chosen(page, 'zomvilles');
  assert.equal(await page.getAttribute('html', 'lang'), 'es');
  assert.equal(await page.textContent('h1'), 'Creo juegos en Unity y C#.');
  await page.click('.language');
  await page.waitForURL((url) => url.pathname === '/' && url.hash === '#zomvilles');
  assert.equal(await page.textContent('h1'), 'I build games in Unity and C#.');
  assert.deepEqual(page.failures, []);
  await page.close();
});

test('contact shows the email as text and as a mail link, in both languages', async () => {
  for (const address of ['/', '/es/']) {
    const page = await open({}, address);
    const email = page.locator('.contact a[href^="mailto:"]');
    assert.equal(await email.getAttribute('href'), `mailto:${await email.textContent()}`);
    await page.close();
  }
});

test('without JavaScript every game can be read', async () => {
  const page = await open({ javaScriptEnabled: false });
  assert.equal(await page.locator('.game h2:visible').count(), GAMES.length);
  await page.close();
});

test('the first mobile screen stays under 250 KB and every image declares its size', async () => {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 });
  let bytes = 0, loaded = false;
  page.on('response', async (r) => { if (!loaded) bytes += (await r.body()).length; });
  page.on('load', () => { loaded = true; });
  await page.goto(url, { waitUntil: 'networkidle' });
  assert.ok(bytes > 0 && bytes < 250_000, `${bytes} bytes`);
  assert.equal(await page.locator('img:not([width]), img:not([height])').count(), 0);
  await page.close();
});

test('a missing address shows the 404 page with its styles', async () => {
  const page = await open({}, '/some/deep/address');
  assert.equal(await page.textContent('h1'), 'This level does not exist.');
  assert.equal(page.failures.length, 1, 'only the address itself should fail');
  await page.close();
});

test('private data and excluded games never reach the site', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /kindred|kaiju|yudasari|doomlings|tel:|\+57/i);
});
