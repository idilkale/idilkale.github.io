// Re-capture the hero preview image (the frozen first 3D frame, transparent).
//   node tools/hello/poster.cjs      (needs the site on http://localhost:8000)
// Prints the capture frame; hero3d.js's CAP must match it (it does this for you).
const puppeteer = require(process.cwd() + '/node_modules/puppeteer');
const fs = require('fs');
const { execFileSync } = require('child_process');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('theme', 'light'); } catch (e) {} });
  await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1.5 });
  await p.goto('http://localhost:8000/index.html?poster', { waitUntil: 'load' });
  // measure the stage, write it into hero3d.js, reload so the frozen frame uses it
  let r = await p.evaluate(() => { const a = document.querySelector('.hero-hello').getBoundingClientRect(); return { x: a.left, y: a.top + scrollY, width: a.width, height: a.height }; });
  let js = fs.readFileSync('hero3d.js', 'utf8');
  js = js.replace(/const CAP = \{ w: [\d.]+, h: [\d.]+ \};[^\n]*/, `const CAP = { w: ${r.width}, h: ${r.height} };   // preview capture frame (tools/hello/poster.cjs)`);
  fs.writeFileSync('hero3d.js', js);
  await p.goto('http://localhost:8000/index.html?poster&r=' + Date.now(), { waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelector('.hero').classList.contains('is-live'), { timeout: 30000 });
  await p.evaluate(() => {
    for (const el of [document.documentElement, document.body, document.querySelector('.hero')]) el.style.background = 'transparent';
    document.querySelector('.hello-poster').style.display = 'none';
    document.querySelector('.hero-3d').style.transition = 'none';
  });
  await new Promise(res => setTimeout(res, 600));
  r = await p.evaluate(() => { const a = document.querySelector('.hero-hello').getBoundingClientRect(); return { x: a.left, y: a.top + scrollY, width: a.width, height: a.height }; });
  await p.screenshot({ path: '/tmp/hello-poster.png', clip: r, omitBackground: true });
  await b.close();
  // crop tightly around the word, symmetric about the stage centre (the live
  // layout centres the word there), and write the crop size into hero3d.js
  const out = execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open('/tmp/hello-poster.png').convert('RGBA')
W, H = im.size; l, t, r, b = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
cx, cy = W / 2, H / 2; pad = 0.012 * W
hw = max(cx - l, r - cx) + pad; hh = max(cy - t, b - cy) + pad
box = (round(cx - hw), round(cy - hh), round(cx + hw), round(cy + hh))
crop = Image.new('RGBA', (box[2] - box[0], box[3] - box[1])); crop.paste(im.crop((max(box[0],0), max(box[1],0), min(box[2],W), min(box[3],H))), (max(-box[0],0), max(-box[1],0)))
crop.save('assets/hello/poster-wide.webp', 'WEBP', quality=84, method=6, alpha_quality=90)
print(crop.size[0], crop.size[1])`]).toString().trim().split(/\s+/).map(Number);
  const dpr = 1.5, cw = +(out[0] / dpr).toFixed(2), ch = +(out[1] / dpr).toFixed(2);
  let js2 = fs.readFileSync('hero3d.js', 'utf8');
  js2 = js2.replace(/const CAP = \{ w: [\d.]+, h: [\d.]+ \};[^\n]*/, `const CAP = { w: ${cw}, h: ${ch} };   // preview crop, in CSS px (tools/hello/poster.cjs)`);
  js2 = js2.replace(/const STAGE = \{ w: [\d.]+, h: [\d.]+ \};[^\n]*/, `const STAGE = { w: ${r.width}, h: ${r.height} };   // stage the preview was captured on`);
  fs.writeFileSync('hero3d.js', js2);
  console.log('stage', r.width, r.height, 'crop', cw, ch);
})();
