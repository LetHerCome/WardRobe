// Renders art/garments.js to assets/samples/*.webp. Needs Playwright: `npx playwright install chromium`.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { garments, svg } = require('./garments');

(async () => {
  const out = path.join(__dirname, '..', 'assets', 'samples');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  for (const item of garments) {
    await page.setViewportSize({ width: item.w, height: item.h });
    await page.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(item)}`);
    const png = (await page.screenshot({ omitBackground: true })).toString('base64');
    const webp = await page.evaluate(async (base64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${base64}`;
      await img.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      // Crop to the visible part, as the app does with real photos.
      const { data } = ctx.getImageData(0, 0, img.width, img.height);
      let [x0, y0, x1, y1] = [img.width, img.height, 0, 0];
      for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
          if (data[(y * img.width + x) * 4 + 3] <= 12) continue;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
      }
      canvas.width = x1 - x0 + 1;
      canvas.height = y1 - y0 + 1;
      ctx.drawImage(img, -x0, -y0);
      return { data: canvas.toDataURL('image/webp', 0.9).split(',')[1], ratio: canvas.width / canvas.height };
    }, png);
    fs.writeFileSync(path.join(out, `${item.id}.webp`), Buffer.from(webp.data, 'base64'));
    console.log(item.id, webp.ratio.toFixed(3));
  }
  await page.setViewportSize({ width: 1500, height: 1250 });
  await page.setContent(`<style>*{margin:0}body{background:#C9D8E6;display:flex;flex-wrap:wrap;gap:20px;padding:20px}div{width:220px;height:280px;display:grid;place-items:center}svg{max-width:220px;max-height:280px;width:auto;height:auto}</style>${garments.map((g) => `<div>${svg(g)}</div>`).join('')}`);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await browser.close();
})();
