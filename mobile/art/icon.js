// Draws the app icon, splash and favicon. `node art/icon.js`
const path = require('path');
const { chromium } = require('playwright');

const INK = '#14231D';
// A W that is also a hanger: two garments' worth of fabric under one hook.
const mark = (ink, accent) => `
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M500 300 V262 a58 58 0 1 0 -58 -58" stroke="${ink}" stroke-width="44"/>
    <path d="M500 300 L176 520 L330 770 L500 560 L670 770 L824 520 Z" fill="${accent}" stroke="${ink}" stroke-width="44"/>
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
  await shot('icon.png', svg(inset(0.92, mark(INK, '#E4512B')), '#C9D8E6'));
  await shot('icon-front.png', svg(inset(0.6, mark(INK, '#E4512B'))));
  await shot('icon-mono.png', svg(inset(0.6, mark('#000', 'none'))));
  await shot('splash.png', svg(mark(INK, '#E4512B')), 512);
  await shot('favicon.png', svg(inset(0.94, mark(INK, '#E4512B')), '#C9D8E6'), 64);
  await browser.close();
})();
