// Quick screenshots of the homepage: node tools/hello/shot.cjs [theme] [outdir]
const puppeteer = require(process.cwd() + '/node_modules/puppeteer');
const theme = process.argv[2] || 'light', out = process.argv[3] || '/tmp';
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
  for (const [n, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['l', { width: 1920, height: 1080 }]]) {
    const p = await b.newPage();
    p.on('pageerror', e => console.log('pageerror', e.message));
    await p.evaluateOnNewDocument(t => { try { localStorage.setItem('theme', t); } catch (e) {} }, theme);
    await p.setViewport(vp);
    await p.goto('http://localhost:8000/index.html', { waitUntil: 'load' });
    await p.waitForFunction(() => document.querySelector('.hero').classList.contains('is-live'), { timeout: 30000 });
    await new Promise(r => setTimeout(r, 900));
    await p.screenshot({ path: `${out}/home-${theme}-${n}.png` });
    await p.close();
  }
  await b.close();
})();
