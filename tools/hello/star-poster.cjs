// Re-capture the hero star preview (its frozen first frame, transparent background).
//   node tools/hello/star-poster.cjs     (needs the site on http://localhost:8000)
const puppeteer = require(process.cwd() + '/node_modules/puppeteer');
const { execFileSync } = require('child_process');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
  for (const theme of ['light', 'dark']) {
  const p = await b.newPage();
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.evaluateOnNewDocument(t => { try { localStorage.setItem('theme', t); } catch (e) {} }, theme);
  await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  await p.goto('http://localhost:8000/index.html?poster', { waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelector('.hero').classList.contains('is-live'), { timeout: 30000 });
  await p.evaluate(() => {
    for (const el of [document.documentElement, document.body, document.querySelector('.hero')]) el.style.background = 'transparent';
    document.querySelectorAll('.star-poster').forEach(i => i.style.display = 'none');
    document.querySelector('.hero-3d').style.transition = 'none';
  });
  await new Promise(r => setTimeout(r, 600));
  const r = await p.evaluate(() => { const a = document.querySelector('.hero-star').getBoundingClientRect(); return { x: a.left, y: a.top + scrollY, width: a.width, height: a.height }; });
  await p.screenshot({ path: '/tmp/star-poster.png', clip: r, omitBackground: true });
  const out = theme === 'light' ? 'assets/hello/star-poster.webp' : 'assets/hello/star-poster-dark.webp';
  execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('/tmp/star-poster.png').convert('RGBA'); im.save('${out}','WEBP',quality=88,method=6,alpha_quality=92); print('${theme}', im.size)`], { stdio: 'inherit' });
  await p.close();
  }
  await b.close();
})();
