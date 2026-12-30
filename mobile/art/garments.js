// Drawn sample clothes. `node art/render.js` turns them into the PNG files in assets/samples.
// Each garment is an outline plus fabric, folds and seams; shading is shared so the set looks like one shoot.

const TEXTURES = {
  cotton: { freq: '0.9 0.9', k: 0.05 },
  wool: { freq: '0.5 0.5', k: 0.09 },
  denim: { freq: '0.9 0.16', k: 0.15 },
  silk: { freq: '0.03 0.003', k: 0.05 },
  leather: { freq: '0.7 0.7', k: 0.06 },
  canvas: { freq: '0.8 0.5', k: 0.07 },
};

const dark = (d, o = 0.3, w = 14, b = 7) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round" style="filter:blur(${b}px)"/>`;
const light = (d, o = 0.26, w = 14, b = 8) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round" style="filter:blur(${b}px)"/>`;
const seam = (d, o = 0.34) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="1.5"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o * 0.45}" stroke-width="1.2" transform="translate(1.4 1.4)"/>`;
const stitch = (d, c = '#000', o = 0.35) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="1.6" stroke-dasharray="5 3.4"/>`;
const button = (x, y, r = 5, c = '#2a1d14') =>
  `<circle cx="${x + 0.8}" cy="${y + 1.6}" r="${r}" fill="#000" opacity=".3"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.25}" cy="${y - r * 0.3}" r="${r * 0.55}" fill="#fff" opacity=".22"/><circle cx="${x - 1.4}" cy="${y}" r=".8" fill="#000" opacity=".6"/><circle cx="${x + 1.4}" cy="${y}" r=".8" fill="#000" opacity=".6"/>`;

// Shared outlines -----------------------------------------------------------
const TEE = 'M150 38 Q200 66 250 38 L300 56 Q336 70 352 108 L384 176 Q356 198 318 204 L300 160 Q296 250 304 372 Q200 388 96 372 Q104 250 100 160 L82 204 Q44 198 16 176 L48 108 Q64 70 100 56 Z';
const LONG = 'M154 40 Q200 62 246 40 L296 58 Q326 70 336 112 L374 330 Q352 342 326 342 L298 170 Q294 260 302 372 Q200 388 98 372 Q106 260 102 170 L74 342 Q48 342 26 330 L64 112 Q74 70 104 58 Z';
const longFolds =
  dark('M104 150 Q112 240 106 350', 0.34, 16, 9) + dark('M296 150 Q288 240 294 350', 0.34, 16, 9) +
  dark('M112 120 Q140 150 150 190', 0.2, 10, 7) + dark('M288 120 Q260 150 250 190', 0.2, 10, 7) +
  light('M150 130 Q140 240 150 356', 0.22, 24, 13) + dark('M226 220 Q216 300 228 370', 0.15, 13, 9) +
  dark('M70 180 Q58 260 50 330', 0.24, 10, 6) + light('M84 130 Q66 220 58 320', 0.25, 9, 6) +
  dark('M330 180 Q342 260 350 330', 0.24, 10, 6) + light('M322 140 Q336 230 342 320', 0.14, 9, 6) +
  dark('M104 170 L84 336', 0.3, 7, 4) + dark('M296 170 L316 336', 0.3, 7, 4);
const teeFolds =
  dark('M104 150 Q112 260 104 366', 0.28, 16, 9) + dark('M296 150 Q288 260 296 366', 0.28, 16, 9) +
  dark('M110 110 Q140 140 156 184', 0.17, 10, 7) + dark('M290 110 Q262 140 246 186', 0.17, 10, 7) +
  light('M152 110 Q138 240 150 360', 0.3, 26, 13) + dark('M232 210 Q220 300 236 372', 0.13, 14, 9) +
  dark('M178 300 Q190 336 184 376', 0.1, 10, 7) + dark('M62 120 Q58 160 64 196', 0.16, 9, 6) + dark('M338 120 Q342 160 336 196', 0.18, 9, 6);

const g = [];
const add = (o) => g.push(o);

// Tops ------------------------------------------------------------------------
add({
  id: 'knit-stripe', w: 400, h: 400, color: '#E2502C', tex: 'wool', body: LONG, folds: longFolds,
  under: [0, 1, 2, 3, 4].map((i) => `<path d="M88 ${168 + i * 34} Q200 ${180 + i * 34} 312 ${168 + i * 34}" stroke="#F7E3D2" stroke-width="13" fill="none"/>`).join('') +
    [0, 1, 2, 3].map((i) => `<path d="M${62 - i * 6} ${190 + i * 34} L${100 - i * 5.4} ${196 + i * 34}" stroke="#F7E3D2" stroke-width="13"/><path d="M${338 + i * 6} ${190 + i * 34} L${300 + i * 5.4} ${196 + i * 34}" stroke="#F7E3D2" stroke-width="13"/>`).join(''),
  sole: `<path d="M152 40 Q200 70 248 40 L244 18 Q200 40 156 18 Z" fill="#C9431F"/>` + ribs(158, 244, 30, 52, 5) + `<path d="M156 18 Q200 40 244 18 Q200 8 156 18Z" fill="#8E2C12"/>` + seam('M152 41 Q200 70 248 41'),
  over: ribs(100, 300, 352, 386) + seam('M102 170 Q92 110 106 60 M298 170 Q308 110 294 60', 0.24),
});
function ribs(x0, x1, y0, y1, step = 6) {
  let s = '';
  for (let x = x0; x <= x1; x += step) s += `<path d="M${x} ${y0} L${x} ${y1}" stroke="#000" stroke-opacity=".17" stroke-width="2"/>`;
  return s;
}
add({
  id: 'tee-white', w: 400, h: 400, color: '#F6F3EC', tex: 'cotton', body: TEE, folds: teeFolds, soft: 0.75,
  over: `<path d="M150 38 Q200 66 250 38 L242 33 Q200 52 158 33 Z" fill="#CFC9BD"/>` + seam('M144 41 Q200 80 256 41', 0.2) + stitch('M97 362 Q200 378 303 362', '#6b6455', 0.35) + stitch('M24 170 Q50 190 80 195 M376 170 Q350 190 320 195', '#6b6455', 0.35) + seam('M100 160 Q90 100 104 56 M300 160 Q310 100 296 56', 0.16),
});
add({
  id: 'tee-ochre', w: 400, h: 400, color: '#DFAE3B', tex: 'cotton', body: TEE, folds: teeFolds,
  over: `<path d="M150 38 Q200 66 250 38 L242 33 Q200 52 158 33 Z" fill="#8f6a18"/>` + seam('M144 41 Q200 80 256 41') + stitch('M97 362 Q200 378 303 362') + stitch('M24 170 Q50 190 80 195 M376 170 Q350 190 320 195') + seam('M100 160 Q90 100 104 56 M300 160 Q310 100 296 56', 0.24),
});
add({
  id: 'shirt-blue', w: 400, h: 400, color: '#A9C6E8', tex: 'cotton', body: LONG, folds: longFolds,
  under: Array.from({ length: 34 }, (_, i) => `<path d="M${20 + i * 11} 20 L${20 + i * 11} 390" stroke="#fff" stroke-width="3.6" opacity=".55"/>`).join(''),
  over: seam('M193 70 L193 380 M207 70 L207 381', 0.24) + [104, 150, 196, 242, 288, 334].map((y) => button(200, y, 4.4, '#F5F2EA')).join('') +
    `<path d="M156 40 Q178 66 200 74 L176 104 L142 48 Q148 36 160 26 Z" fill="#B7D0EE"/><path d="M244 40 Q222 66 200 74 L224 104 L258 48 Q252 36 240 26 Z" fill="#B2CCEB"/><path d="M160 26 Q200 40 240 26 Q236 52 200 74 Q164 52 160 26Z" fill="#7f9fc6"/>` + seam('M142 48 L176 104 L200 74 L224 104 L258 48', 0.4) +
    `<path d="M228 150 H272 V192 L250 204 L228 192 Z" fill="#fff" opacity=".1"/>` + seam('M228 150 H272 V192 L250 204 L228 192 Z', 0.3) + seam('M30 306 L78 318 M370 306 L322 318', 0.4) + seam('M102 170 Q92 110 108 60 M298 170 Q308 110 292 60', 0.24),
});

// Bottoms ---------------------------------------------------------------------
const WIDE = 'M92 24 Q160 34 228 24 L250 150 L274 556 Q226 568 178 558 L160 200 L142 558 Q94 568 46 556 L70 150 Z';
const pantFolds =
  dark('M160 60 L160 210', 0.26, 10, 6) + dark('M156 200 L138 556', 0.36, 12, 7) + dark('M164 200 L182 556', 0.4, 12, 7) +
  light('M100 130 Q92 340 84 550', 0.22, 26, 14) + light('M222 130 Q232 340 238 550', 0.17, 24, 14) + dark('M116 90 Q140 130 156 190', 0.18, 10, 7) + dark('M206 90 Q184 130 166 190', 0.18, 10, 7) +
  dark('M112 330 Q104 450 110 556', 0.14, 12, 9) + dark('M214 330 Q222 450 212 556', 0.14, 12, 9);
add({
  id: 'jeans-wide', w: 320, h: 580, color: '#34558A', tex: 'denim', body: WIDE,
  under: `<ellipse cx="102" cy="240" rx="24" ry="110" fill="#9DBBE0" opacity=".42" style="filter:blur(16px)"/><ellipse cx="222" cy="240" rx="24" ry="110" fill="#9DBBE0" opacity=".42" style="filter:blur(16px)"/>`, folds: pantFolds,
  over: seam('M89 48 Q160 58 232 48', 0.5) + stitch('M88 54 Q160 64 233 54', '#D99A4E', 0.9) + stitch('M164 60 L164 150 Q164 176 158 186 M178 62 Q180 140 162 176', '#D99A4E', 0.8) + stitch('M96 56 Q98 96 72 116 M224 56 Q222 96 248 116', '#D99A4E', 0.85) + seam('M99 56 Q101 99 74 120 M221 56 Q219 99 246 120', 0.4) + stitch('M48 544 Q94 556 142 546 M178 546 Q226 556 272 544', '#D99A4E', 0.8) + [104, 136, 186, 216].map((x) => `<rect x="${x - 4}" y="25" width="9" height="30" rx="2" fill="#2c4a7a" stroke="#000" stroke-opacity=".3"/>`).join('') + button(160, 40, 6, '#C08A4A'),
});
add({
  id: 'trousers-sand', w: 320, h: 580, color: '#CDB899', tex: 'canvas', body: WIDE, folds: pantFolds,
  over: seam('M89 48 Q160 58 232 48', 0.36) + seam('M96 54 L82 118 M224 54 L238 118', 0.34) + dark('M120 60 L104 548', 0.24, 3, 1.6) + light('M117 60 L101 548', 0.4, 3, 1.4) + dark('M200 60 L216 548', 0.24, 3, 1.6) + light('M197 60 L213 548', 0.34, 3, 1.4) + seam('M162 58 L162 180', 0.3) + [108, 140, 182, 214].map((x) => `<rect x="${x - 3}" y="24" width="7" height="30" rx="2" fill="#bda683" stroke="#000" stroke-opacity=".25"/>`).join('') + button(160, 38, 4.4, '#7a5e3c'),
});
const SKIRT = 'M96 22 Q160 32 224 22 L230 52 Q276 210 296 392 Q246 412 160 412 Q74 412 24 392 Q44 210 90 52 Z';
add({
  id: 'skirt-pleat', w: 320, h: 430, color: '#26252C', tex: 'wool', body: SKIRT, lift: 1.5,
  folds: Array.from({ length: 11 }, (_, i) => { const a = 100 + i * 12, b = 40 + i * 24; return dark(`M${a} 56 Q${(a + b) / 2 - 2} 200 ${b} 408`, 0.6, 5, 2.4) + light(`M${a + 5} 56 Q${(a + b) / 2 + 9} 200 ${b + 13} 408`, 0.2, 7, 4); }).join(''),
  over: `<path d="M96 22 Q160 32 224 22 L230 52 Q160 62 90 52 Z" fill="#1c1b21"/>` + seam('M90 52 Q160 62 230 52', 0.6) + light('M100 32 Q160 42 220 32', 0.16, 4, 2),
});
add({
  id: 'skirt-satin', w: 320, h: 520, color: '#B9C7A0', tex: 'silk', body: 'M100 20 Q160 30 220 20 L226 44 Q266 190 282 490 Q220 508 160 506 Q100 508 38 490 Q54 190 94 44 Z',
  folds: dark('M120 60 Q88 240 80 494', 0.28, 16, 10) + light('M136 60 Q118 240 116 500', 0.5, 16, 9) + dark('M170 60 Q160 260 158 504', 0.26, 14, 9) + light('M190 60 Q196 240 198 500', 0.44, 13, 8) + dark('M208 60 Q234 240 240 496', 0.28, 16, 10) + light('M220 90 Q254 260 264 480', 0.24, 8, 5) + light('M100 90 Q66 260 56 480', 0.24, 8, 5),
  over: seam('M94 44 Q160 54 226 44', 0.32) + `<path d="M100 20 Q160 30 220 20 L226 44 Q160 54 94 44 Z" fill="#fff" opacity=".12"/>`,
});

// Dresses ---------------------------------------------------------------------
add({
  id: 'dress-slip', w: 340, h: 640, color: '#A3172E', tex: 'silk',
  body: 'M108 92 Q132 118 170 128 Q208 118 232 92 Q240 130 236 176 Q244 240 252 300 Q284 450 298 604 Q236 624 170 622 Q104 624 42 604 Q56 450 88 300 Q96 240 104 176 Q100 130 108 92 Z',
  back: `<path d="M110 96 Q116 50 132 16 M230 96 Q224 50 208 16" fill="none" stroke="#7d0f21" stroke-width="5"/>`,
  folds: dark('M112 180 Q130 230 112 300 Q88 440 82 610', 0.3, 16, 10) + light('M140 150 Q150 250 136 330 Q118 460 118 616', 0.38, 16, 9) + dark('M172 140 Q180 260 168 360 Q160 480 158 620', 0.28, 14, 9) + light('M200 160 Q198 260 206 340 Q222 470 220 616', 0.3, 14, 9) + dark('M228 180 Q214 230 232 300 Q256 440 260 606', 0.34, 16, 10) + dark('M118 118 Q140 142 168 146', 0.24, 8, 5) + dark('M222 118 Q200 142 172 146', 0.24, 8, 5),
  over: seam('M108 92 Q132 118 170 128 Q208 118 232 92', 0.4) + stitch('M44 594 Q104 614 170 612 Q236 614 296 594', '#000', 0.3),
});
add({
  id: 'dress-dots', w: 400, h: 620, color: '#1F2B4D', tex: 'cotton', lift: 1.3,
  body: 'M146 36 Q200 92 254 36 L298 52 Q330 66 344 106 L366 168 Q338 188 304 190 L288 156 Q282 210 278 250 Q326 410 340 582 Q270 602 200 600 Q130 602 60 582 Q74 410 122 250 Q118 210 112 156 L96 190 Q62 188 34 168 L56 106 Q70 66 102 52 Z',
  under: Array.from({ length: 15 }, (_, r) => Array.from({ length: 11 }, (_, c) => `<circle cx="${22 + c * 37 + (r % 2) * 18}" cy="${40 + r * 40}" r="6.4" fill="#F4EFE4"/>`).join('')).join(''),
  folds: dark('M118 170 Q134 220 124 256 Q92 420 88 590', 0.32, 15, 9) + dark('M282 170 Q266 220 276 256 Q308 420 312 590', 0.34, 15, 9) + light('M164 110 Q158 200 158 260 Q142 430 140 596', 0.2, 18, 11) + dark('M206 270 Q204 420 208 598', 0.26, 14, 9) + dark('M160 262 Q140 420 128 592', 0.22, 10, 7) + dark('M246 262 Q258 420 266 592', 0.24, 10, 7),
  over: `<path d="M118 236 Q200 252 282 236 L280 258 Q200 274 120 258 Z" fill="#17203b"/>` + seam('M118 236 Q200 252 282 236 M120 258 Q200 274 280 258', 0.5) + `<path d="M146 36 Q200 92 254 36 L246 31 Q200 72 154 31 Z" fill="#0f1730"/>` + seam('M112 156 Q100 100 106 52 M288 156 Q300 100 294 52', 0.4),
});

// Outerwear -------------------------------------------------------------------
const lapels = (c, c2, y) =>
  `<path d="M152 26 L200 ${y} L248 26 Q200 14 152 26Z" fill="#191512"/><path d="M160 26 Q200 40 240 26 L236 60 Q200 74 164 60Z" fill="#2c241e" opacity=".8"/>` +
  `<path d="M152 26 L122 96 L150 106 L138 124 L198 ${y + 8} L200 ${y - 4} Q168 80 158 26 Z" fill="${c}"/><path d="M248 26 L278 96 L250 106 L262 124 L202 ${y + 8} L200 ${y - 4} Q232 80 242 26 Z" fill="${c2}"/>` +
  seam(`M152 26 L122 96 L150 106 L138 124 L198 ${y + 8}`, 0.5) + seam(`M248 26 L278 96 L250 106 L262 124 L202 ${y + 8}`, 0.5) + light(`M140 60 L130 94`, 0.24, 5, 3);
const BLAZER = 'M150 28 L250 28 L300 50 Q330 62 340 106 L372 344 Q348 358 322 356 L298 180 Q300 280 312 408 Q258 424 204 416 L196 416 Q142 424 88 408 Q100 280 102 180 L78 356 Q52 358 28 344 L60 106 Q70 62 100 50 Z';
add({
  id: 'blazer-green', w: 400, h: 440, color: '#2B4A3D', tex: 'wool', body: BLAZER, folds: longFolds, lift: 1.4,
  over: lapels('#34584A', '#2f5144', 214) + seam('M200 222 L200 416', 0.6) + dark('M206 224 L208 414', 0.4, 8, 4) + seam('M112 296 H164 V308 H112 Z M236 296 H288 V308 H236 Z', 0.5) + seam('M236 170 H272', 0.5) + button(210, 240, 6, '#1a120c') + button(210, 290, 6, '#1a120c') + [320, 332, 344].map((y) => button(44 + (344 - y) * 0.1, y, 3, '#1a120c') + button(356 - (344 - y) * 0.1, y, 3, '#1a120c')).join('') + seam('M102 180 Q92 110 104 50 M298 180 Q308 110 296 50', 0.36),
});
add({
  id: 'coat-camel', w: 400, h: 640, color: '#BE8C58', tex: 'wool',
  body: 'M150 28 L250 28 L302 50 Q332 62 342 106 L376 376 Q350 390 322 388 L300 190 Q304 400 322 606 Q262 624 204 616 L196 616 Q138 624 78 606 Q96 400 100 190 L78 388 Q50 390 24 376 L58 106 Q68 62 98 50 Z',
  folds: longFolds + dark('M112 340 Q104 480 100 606', 0.24, 16, 10) + dark('M288 340 Q296 480 300 606', 0.26, 16, 10) + light('M150 330 Q142 480 144 610', 0.24, 22, 12) + dark('M236 360 Q240 500 248 610', 0.16, 13, 9),
  over: lapels('#C99A67', '#c29260', 236) + seam('M200 244 L200 616', 0.5) + dark('M206 246 L210 612', 0.34, 9, 5) + seam('M104 370 L152 360 L156 376 L107 386 Z M296 370 L248 360 L244 376 L293 386 Z', 0.44) + [262, 322].map((y) => button(184, y, 7, '#5b3a1c') + button(222, y, 7, '#5b3a1c')).join('') + seam('M28 350 L82 360 M372 350 L318 360', 0.4) + seam('M100 190 Q90 110 102 50 M300 190 Q310 110 298 50', 0.3),
});
add({
  id: 'jacket-leather', w: 400, h: 400, color: '#232126', tex: 'leather', lift: 2.1,
  body: 'M150 30 L250 30 L300 52 Q330 64 340 108 L372 332 Q348 344 322 342 L298 176 Q298 260 306 360 Q256 374 204 368 L196 368 Q144 374 94 360 Q102 260 102 176 L78 342 Q52 344 28 332 L60 108 Q70 64 100 52 Z',
  folds: longFolds + light('M124 130 Q130 200 122 340', 0.3, 6, 3) + light('M276 130 Q268 200 280 340', 0.26, 6, 3) + light('M54 210 Q62 220 72 214 M50 246 Q60 256 70 250 M330 212 Q340 222 348 214 M334 250 Q344 258 354 250', 0.32, 4, 2),
  over: lapels('#302d34', '#2b2930', 178) + `<path d="M188 188 L236 366" stroke="#C9CCD2" stroke-width="5" stroke-dasharray="2 2"/><path d="M188 188 L236 366" stroke="#000" stroke-opacity=".5" stroke-width="1"/>` + `<path d="M116 250 L158 236 M286 232 L254 244 M292 276 L262 290" stroke="#C9CCD2" stroke-width="4" stroke-dasharray="2 2"/>` + seam('M94 342 Q200 356 306 342', 0.8) + `<rect x="100" y="334" width="26" height="14" rx="2" fill="none" stroke="#C9CCD2" stroke-width="3"/>` + light('M112 60 Q150 70 144 90', 0.24, 5, 3) + seam('M102 176 Q92 110 104 52 M298 176 Q308 110 296 52', 0.6),
});

// Shoes -----------------------------------------------------------------------
const pair = (one, dx = 150, dy = 26) => `<g transform="translate(${dx} 0)">${one}</g><g transform="translate(0 ${dy})">${one}</g>`;
add({
  id: 'loafers', w: 420, h: 210, color: '#5C1F1C', tex: 'leather', lift: 1.5, pair: [150, 26],
  body: 'M22 60 Q60 72 104 50 Q134 84 190 92 Q250 100 252 134 L252 142 L14 142 Q4 96 22 60 Z',
  folds: light('M124 78 Q170 100 224 108', 0.55, 8, 5) + light('M30 78 Q34 110 28 134', 0.3, 7, 5) + dark('M20 138 L250 138', 0.5, 12, 6) + dark('M104 56 Q96 100 100 140', 0.3, 8, 5),
  over: `<path d="M22 60 Q60 72 104 50 Q92 62 60 78 Q36 78 22 60Z" fill="#2a0d0b"/>` + seam('M106 54 Q136 86 196 96 Q176 118 126 104 Q106 92 100 60', 0.6) + `<path d="M118 74 Q150 84 160 104 L146 110 Q132 92 110 84 Z" fill="#722a26"/>` + seam('M118 74 Q150 84 160 104 L146 110 Q132 92 110 84 Z', 0.5) + `<path d="M126 84 L146 98" stroke="#E0B862" stroke-width="5" stroke-linecap="round"/>`,
  sole: `<path d="M12 141 H254 Q256 154 246 154 H92 L90 162 H18 Q10 152 12 141Z" fill="#160d0a"/><path d="M14 144 H252" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>`,
});
add({
  id: 'sneakers', w: 420, h: 215, color: '#F1EFE9', tex: 'leather', soft: 0.8, pair: [146, 28],
  body: 'M18 46 Q56 64 100 34 Q116 38 122 54 Q142 86 200 94 Q250 100 254 130 L254 138 L12 138 Q4 88 18 46 Z',
  folds: light('M130 76 Q176 100 226 106', 0.7, 8, 5) + dark('M16 136 L250 136', 0.28, 12, 7) + dark('M94 44 Q86 96 92 136', 0.18, 8, 5) + dark('M196 96 Q190 120 200 136', 0.2, 6, 4),
  over: `<path d="M18 46 Q56 64 100 34 Q88 54 56 68 Q30 66 18 46Z" fill="#B9B4A9"/>` + `<path d="M12 76 Q34 84 54 74 L52 116 Q28 116 9 110Z" fill="#2E6B4F"/>` + seam('M110 46 Q100 76 116 102 Q150 124 210 120 M54 70 Q58 110 52 136', 0.34) + [0, 1, 2, 3].map((i) => `<path d="M${112 + i * 15} ${62 + i * 9} L${132 + i * 15} ${50 + i * 10}" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M${112 + i * 15} ${66 + i * 9} L${132 + i * 15} ${54 + i * 10}" stroke="#000" stroke-opacity=".16" stroke-width="2"/>`).join('') + [0, 1, 2].map((i) => `<circle cx="${214 + i * 10}" cy="${112 + i * 4}" r="1.7" fill="#000" opacity=".28"/>`).join(''),
  sole: `<path d="M8 136 H256 Q262 160 246 162 H18 Q6 160 8 136Z" fill="#FBFAF6"/><path d="M9 142 H257" stroke="#000" stroke-opacity=".14" stroke-width="2"/><path d="M12 159 H250" stroke="#000" stroke-opacity=".22" stroke-width="4"/>`,
});
add({
  id: 'boots-black', w: 400, h: 345, color: '#1E1C20', tex: 'leather', lift: 2, pair: [138, 24],
  body: 'M30 18 Q76 30 122 18 L124 150 Q134 190 190 206 Q234 216 236 250 L236 256 L24 256 Q18 200 30 150 Z',
  folds: light('M48 36 Q50 130 42 240', 0.4, 9, 6) + light('M132 180 Q170 212 216 222', 0.5, 7, 4) + dark('M116 40 Q112 130 122 200', 0.5, 12, 7) + light('M84 168 Q100 176 118 166 M86 186 Q104 196 126 186', 0.28, 5, 3),
  over: `<path d="M30 18 Q76 30 122 18 Q76 10 30 18Z" fill="#000"/><path d="M88 60 L92 150 L62 150 L66 60 Z" fill="#111" opacity=".8"/>` + seam('M88 60 L92 150 L62 150 L66 60 Z', 0.7) + seam('M124 150 Q104 190 60 196 Q40 198 26 192', 0.7),
  sole: `<path d="M22 254 H238 Q242 272 230 272 H94 L92 292 H24 Q18 274 22 254Z" fill="#0c0b0d"/><path d="M24 258 H236" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>`,
});

// Bags and accessories --------------------------------------------------------
add({
  id: 'bag-black', w: 300, h: 310, color: '#211E20', tex: 'leather', lift: 1.9,
  back: `<path d="M84 142 Q78 24 150 24 Q222 24 216 142" fill="none" stroke="#141214" stroke-width="13"/><path d="M90 140 Q86 32 150 31 Q210 32 209 100" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="3"/>`,
  body: 'M44 128 Q150 116 256 128 L278 280 Q150 298 22 280 Z',
  folds: light('M60 140 Q150 128 230 138', 0.4, 8, 5) + dark('M30 276 Q150 292 270 276', 0.6, 14, 8) + light('M54 170 Q46 220 42 268', 0.3, 7, 5) + dark('M250 140 Q262 210 268 274', 0.5, 12, 8),
  over: `<path d="M44 128 Q150 116 256 128 L252 158 Q150 236 48 158 Z" fill="#2d292c"/>` + seam('M48 158 Q150 236 252 158', 0.8) + light('M56 160 Q150 230 244 160', 0.24, 3, 1.5) + `<rect x="136" y="182" width="28" height="22" rx="5" fill="#E3BC6A"/><rect x="138" y="184" width="24" height="7" rx="3" fill="#fff" opacity=".5"/>` + ['84 136', '216 136'].map((p) => `<circle cx="${p.split(' ')[0]}" cy="${p.split(' ')[1]}" r="7" fill="#E3BC6A"/>`).join(''),
});
add({
  id: 'bag-lime', w: 340, h: 300, color: '#C6DB4A', tex: 'leather',
  back: `<path d="M46 140 Q90 14 170 14 Q250 14 294 140" fill="none" stroke="#A3B733" stroke-width="16"/><path d="M52 134 Q96 22 170 21 Q240 22 280 110" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="3"/>`,
  body: 'M34 132 Q170 156 306 132 Q330 210 288 262 Q170 292 52 262 Q10 210 34 132 Z',
  folds: dark('M34 140 Q170 166 306 140', 0.34, 10, 6) + light('M60 170 Q70 230 120 262', 0.5, 14, 9) + dark('M286 160 Q300 220 262 262', 0.34, 16, 10) + dark('M52 256 Q170 286 288 256', 0.4, 14, 9) + dark('M120 168 Q140 210 126 250', 0.14, 10, 7) + dark('M214 168 Q200 214 218 256', 0.16, 10, 7),
  over: `<path d="M38 146 Q170 170 302 146" stroke="#8c9d25" stroke-width="5" fill="none"/><path d="M38 146 Q170 170 302 146" stroke="#E9EDC4" stroke-width="2.4" stroke-dasharray="2 2" fill="none"/>` + `<rect x="288" y="138" width="8" height="24" rx="3" fill="#D8DBDF"/>`,
});
add({
  id: 'cap', w: 340, h: 230, color: '#2F5FD0', tex: 'canvas',
  body: 'M46 150 Q44 34 158 28 Q262 30 272 142 Q326 150 326 178 Q320 192 292 184 Q190 158 92 176 Q52 180 46 150 Z',
  folds: light('M88 70 Q74 110 78 150', 0.4, 14, 9) + dark('M246 70 Q262 110 262 142', 0.3, 14, 8) + dark('M60 160 Q160 134 272 146', 0.4, 9, 5) + light('M190 160 Q260 160 306 176', 0.35, 6, 4),
  over: seam('M158 28 Q138 90 140 148 M158 28 Q214 70 226 142', 0.4) + seam('M52 154 Q160 128 272 142', 0.6) + stitch('M196 164 Q262 164 316 180 M206 156 Q262 156 318 172') + `<ellipse cx="158" cy="28" rx="10" ry="5" fill="#244cab"/>` + `<circle cx="106" cy="76" r="3.4" fill="#17337a"/><circle cx="192" cy="72" r="3.4" fill="#17337a"/>`,
});
add({
  id: 'sunglasses', w: 340, h: 150, color: '#17151A', tex: 'none', lift: 1.6,
  body: 'M20 34 Q30 22 90 24 Q146 26 158 44 Q170 38 182 44 Q194 26 250 24 Q310 22 320 34 Q326 44 312 52 Q312 124 252 126 Q196 126 186 62 Q170 54 154 62 Q144 126 88 126 Q28 124 28 52 Q14 44 20 34 Z',
  folds: light('M34 34 Q86 28 146 42', 0.6, 4, 2) + light('M194 42 Q250 28 306 34', 0.6, 4, 2),
  over: `<path d="M44 48 Q90 38 138 56 Q132 110 88 110 Q46 110 44 48Z" fill="#6b3a1d"/><path d="M296 48 Q250 38 202 56 Q208 110 252 110 Q294 110 296 48Z" fill="#6b3a1d"/><path d="M56 56 Q76 50 92 52 L66 96 Q54 84 56 56Z" fill="#fff" opacity=".22"/><path d="M216 60 Q236 52 252 54 L226 98 Q214 84 216 60Z" fill="#fff" opacity=".22"/>`,
});

function svg(it) {
  const t = TEXTURES[it.tex];
  const id = it.id;
  const lift = it.lift || 1;
  const soft = it.soft || 1;
  const one = `
    <g>${it.back || ''}</g>
    <g clip-path="url(#c-${id})">
      <rect x="-20" y="-20" width="${it.w + 40}" height="${it.h + 40}" fill="${it.color}"/>
      ${it.under || ''}
      ${t ? `<rect x="-20" y="-20" width="${it.w + 40}" height="${it.h + 40}" filter="url(#t-${id})" style="mix-blend-mode:${lift > 1.2 ? 'soft-light' : 'multiply'}"/>` : ''}
      <g opacity="${soft}">${it.folds || ''}</g>
      <rect x="-20" y="-20" width="${it.w + 40}" height="${it.h + 40}" fill="url(#l-${id})"/>
    </g>
    <g clip-path="url(#c-${id})">${it.over || ''}
      <path d="${it.body}" fill="none" stroke="#000" stroke-opacity="${0.42 * soft}" stroke-width="16" style="filter:blur(8px)"/>
      <path d="${it.body}" fill="none" stroke="#fff" stroke-opacity="${0.16 * lift}" stroke-width="3" style="filter:blur(1.4px)"/>
    </g>${it.sole || ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${it.w}" height="${it.h}" viewBox="0 0 ${it.w} ${it.h}">
    <defs><clipPath id="c-${id}"><path d="${it.body}"/></clipPath>
    <linearGradient id="l-${id}" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#fff" stop-opacity="${0.2 * lift}"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
    ${t ? `<filter id="t-${id}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="${t.freq}" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${t.k * 5} 0 0 0 ${-t.k * 1.7}"/></filter>` : ''}
    <filter id="w-${id}" x="-.05" y="-.05" width="1.1" height="1.1"><feTurbulence type="fractalNoise" baseFrequency=".009" numOctaves="1" seed="9"/><feDisplacementMap in="SourceGraphic" scale="${it.pair || it.tex === 'none' || it.tex === 'leather' ? 2 : 12}" xChannelSelector="R" yChannelSelector="G"/></filter></defs>
    <g filter="url(#w-${id})">${it.pair ? pair(one, it.pair[0], it.pair[1]) : one}</g></svg>`;
}

module.exports = { garments: g, svg };
