// Run: node --test   (needs Playwright with Chromium; nothing else to install)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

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
const visibleTitles = (page) => page.locator('.game h2:visible').allTextContents();

for (const width of [360, 768, 1280]) {
  test(`no horizontal scroll with any game at ${width}px`, async () => {
    const page = await open({ viewport: { width, height: 780 } });
    for (const game of GAMES) {
      await page.click(`#tab-${game}`);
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
      await page.click(`#tab-${game}`);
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
  await page.click('#tab-zomvilles');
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
    assert.equal(await page.locator('[aria-selected="true"]').getAttribute('data-game'), expected, key);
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

test('reduced motion removes animations and transitions', async () => {
  const page = await open({ reducedMotion: 'reduce' });
  await page.click('#tab-zomvilles');
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await page.close();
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
