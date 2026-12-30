// Draws the app icon, splash and favicon. `node art/icon.js`
const path = require('path');
const { chromium } = require('playwright');

const PAPER = '#F3F3F1';
const LEATHER = '#741B2F';
// A W that is also a hanger, with the thick and thin strokes of the app's titles.
const mark = (ink) => `
  <g fill="${ink}">
    <path d="M176 392 h196 v18 h-54 l122 296 130 -314 -8 0 v-0 h20 l-148 366 h-26 L232 410 h-56 Z"/>
    <path d="M414 392 h196 v18 h-54 l122 296 124 -296 h-56 v-18 h136 v18 h-56 L678 758 h-26 L470 410 h-56 Z"/>
    <path d="M500 402 V304 a64 64 0 1 0 -64 -64" fill="none" stroke="${ink}" stroke-width="23" stroke-linecap="round"/>
  </g>`;
const svg = (body, bg, size = 1000) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 ${size} ${size}">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''}${body}</svg>`;
const inset = (k, body) => `<g transform="translate(${500 * (1 - k)} ${500 * (1 - k) + 15 * k}) scale(${k})">${body}</g>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  const shot = async (name, content, size = 1024) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${content}`);
    await page.screenshot({ path: path.join(__dirname, '..', 'assets', name), omitBackground: true });
  };
  await shot('icon.png', svg(inset(0.86, mark(PAPER)), LEATHER));
  await shot('icon-front.png', svg(inset(0.6, mark(PAPER))));
  await shot('icon-mono.png', svg(inset(0.6, mark('#000'))));
  // Android draws notification signs in one colour, from their outline.
  await shot('notice.png', svg(inset(0.94, mark('#FFF'))), 96);
  await shot('splash.png', svg(mark(LEATHER)), 512);
  await shot('favicon.png', svg(inset(0.94, mark(PAPER)), LEATHER), 64);
  await browser.close();
})();
