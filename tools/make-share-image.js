// Renders tools/share-image.html into img/share.jpg (1200x630).
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`file://${path.join(__dirname, 'share-image.html')}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(__dirname, '../img/share.jpg'), type: 'jpeg', quality: 84 });
  await browser.close();
})();
