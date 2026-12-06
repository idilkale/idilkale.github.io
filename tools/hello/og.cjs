// Share image (assets/og.jpg) from the live homepage hero. Needs http://localhost:8000.
const puppeteer = require(process.cwd() + '/node_modules/puppeteer');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 760, deviceScaleFactor: 1 });
  await p.goto('http://localhost:8000/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelector('.hero').classList.contains('is-live'), { timeout: 30000 });
  await p.evaluate(() => { document.querySelector('.nav').style.display = 'none'; document.querySelectorAll('main > :not(.hero), footer').forEach(e => e.style.display = 'none'); });
  await new Promise(r => setTimeout(r, 900));
  const h = await p.evaluate(() => document.querySelector('.hero').getBoundingClientRect().height);
  await p.screenshot({ path: process.cwd() + '/assets/og.jpg', type: 'jpeg', quality: 85, clip: { x: 0, y: Math.max(0, (h - 630) / 2) - Math.max(0, (630 - h) / 2), width: 1200, height: 630 } });
  await b.close();
})();
