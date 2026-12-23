import { getBlob, putBlob } from '@/lib/blobs.web';

import type { CutoutResult, EditResult, Picture, Studio, StudioScene } from './Studio.types';

/**
 * The same functions for the browser, so the whole app can be tried without a phone.
 * Browsers cannot find a garment in a photo by themselves: here plain backgrounds are removed, unless the page helps.
 */
type Listener = (e: { progress: number }) => void;
const listeners = new Set<Listener>();
let cancelled = false;

async function loadImage(uri: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = uri.startsWith('wardrobe-blob:') ? await getBlob(uri) : uri;
  await img.decode();
  return img;
}

function canvasOf(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true })! };
}

function trim(source: HTMLCanvasElement): { canvas: HTMLCanvasElement; box: EditResult['box'] } | null {
  const { width: w, height: h } = source;
  const { data } = source.getContext('2d')!.getImageData(0, 0, w, h);
  let [minX, minY, maxX, maxY] = [w, h, -1, -1];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3]! <= 12) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX - minX <= 8 || maxY - minY <= 8) return null;
  const { canvas, ctx } = canvasOf(maxX - minX + 1, maxY - minY + 1);
  ctx.drawImage(source, -minX, -minY);
  return { canvas, box: [minX / w, minY / h, canvas.width / w, canvas.height / h] };
}

function describe(source: HTMLCanvasElement): Picture {
  const { ctx } = canvasOf(32, 32);
  ctx.drawImage(source, 0, 0, 32, 32);
  const { data } = ctx.getImageData(0, 0, 32, 32);
  const pixels: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]!;
    pixels.push((data[i]! * a) / 255, (data[i + 1]! * a) / 255, (data[i + 2]! * a) / 255, a);
  }
  const small = canvasOf(48, 96).ctx;
  small.drawImage(source, 0, 0, 48, 96);
  const shape = small.getImageData(0, 0, 48, 96).data;
  const mask = Array.from({ length: 48 * 96 }, (_, i) => shape[i * 4 + 3]!);
  return { width: source.width, height: source.height, pixels, mask };
}

const save = (canvas: HTMLCanvasElement, output: string) =>
  new Promise<void>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? putBlob(output, blob).then(resolve, reject) : reject(new Error('Could not write the picture')))),
  );

/** Clears everything that is joined to the border and close to its colour. */
function clearBackground(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  const image = ctx.getImageData(0, 0, w, h);
  const { data } = image;
  const at = (i: number) => [data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!] as const;
  const seen = new Uint8Array(w * h);
  const queue: number[] = [];
  const push = (i: number) => {
    if (!seen[i]) {
      seen[i] = 1;
      queue.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  const edge = [0, 1, 2].map((c) => queue.reduce((s, i) => s + at(i)[c]!, 0) / queue.length) as [number, number, number];
  let cleared = 0;
  while (queue.length) {
    const i = queue.pop()!;
    const [r, g, b] = at(i);
    data[i * 4 + 3] = 0;
    cleared++;
    const x = i % w;
    for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (n < 0 || n >= w * h || seen[n]) continue;
      const [r2, g2, b2] = at(n);
      const step = Math.abs(r - r2) + Math.abs(g - g2) + Math.abs(b - b2);
      const away = Math.abs(edge[0] - r2) + Math.abs(edge[1] - g2) + Math.abs(edge[2] - b2);
      if (away < 60 || (step < 18 && away < 120)) push(n);
    }
  }
  ctx.putImageData(image, 0, 0);
  const share = cleared / (w * h);
  return share > 0.08 && share < 0.96;
}

declare global {
  interface Window {
    /** How much every pixel belongs to the person or the garment, from 0 to 1. The page of the browser copy may offer it: see `preview`. */
    wardrobeEyes?: (picture: HTMLCanvasElement, what: 'person' | 'garment') => Promise<Float32Array | null>;
  }
}

/** Takes the background away with the help of the page, when it offers any. */
async function look(canvas: HTMLCanvasElement, what: 'person' | 'garment'): Promise<boolean> {
  try {
    const mask = await window.wardrobeEyes?.(canvas, what);
    if (!mask) return false;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    // A steeper slope takes off the thin veil of wall that is left around the edge.
    for (let i = 0; i < mask.length; i++) image.data[i * 4 + 3] = 255 * Math.max(0, Math.min(1, (mask[i]! - 0.45) * 2.6));
    ctx.putImageData(image, 0, 0);
    return true;
  } catch (error) {
    console.warn('Could not look at the photo', error);
    return false;
  }
}

export async function cutout(input: string, output: string, what: 'person' | 'garment' = 'garment'): Promise<CutoutResult> {
  const img = await loadImage(input);
  const k = Math.min(1, (window.wardrobeEyes ? 1300 : 900) / Math.max(img.naturalWidth, img.naturalHeight));
  const { canvas, ctx } = canvasOf(img.naturalWidth * k, img.naturalHeight * k);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const work = canvasOf(canvas.width, canvas.height);
  work.ctx.drawImage(canvas, 0, 0);
  const found = (await look(work.canvas, what)) || clearBackground(work.canvas);
  const subject = found ? trim(work.canvas)?.canvas : null;
  const final = subject ?? canvas;
  await save(final, output);
  return { ...describe(final), method: subject ? 'subject' : 'none', labels: [] };
}

async function edit(input: string, output: string, mode: 'keep' | 'erase', points: number[], width: number): Promise<EditResult> {
  const img = await loadImage(input);
  const { canvas, ctx } = canvasOf(img.naturalWidth, img.naturalHeight);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i + 1 < points.length; i += 2) ctx.lineTo(points[i]! * canvas.width, points[i + 1]! * canvas.height);
  if (mode === 'keep') {
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(img, 0, 0);
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineWidth = width * canvas.width;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-out';
    ctx.drawImage(img, 0, 0);
  }
  const final = trim(canvas);
  if (!final) throw new Error('Nothing left in the picture');
  await save(final.canvas, output);
  return { ...describe(final.canvas), box: final.box };
}

/** Draws one frame. Shared with the preview tests. */
export async function painter(scene: StudioScene, ctx: CanvasRenderingContext2D) {
  const scale = scene.width / scene.designWidth;
  const images = new Map<string, HTMLImageElement>();
  await Promise.all(
    [...new Set(scene.sprites.flatMap((s) => (s.uri ? [s.uri] : [])))].map(async (uri) => images.set(uri, await loadImage(uri))),
  );
  await document.fonts.ready;
  return (frame: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = scene.background[frame]!;
    ctx.fillRect(0, 0, scene.width, scene.height);
    for (const s of scene.sprites) {
      const [x, y, k, rot, alpha] = s.track.slice(frame * 5, frame * 5 + 5) as [number, number, number, number, number];
      if (alpha <= 0.002 || k <= 0.002) continue;
      const a = (rot * Math.PI) / 180;
      const z = k * scale;
      ctx.setTransform(Math.cos(a) * z, Math.sin(a) * z, -Math.sin(a) * z, Math.cos(a) * z, x * scale, y * scale);
      ctx.globalAlpha = alpha;
      const [w, h] = [s.w ?? 0, s.h ?? 0];
      if (s.kind === 'image') ctx.drawImage(images.get(s.uri!)!, -w / 2, -h / 2, w, h);
      else if (s.kind === 'rect') {
        ctx.fillStyle = s.color!;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, s.radius ?? 0);
        ctx.fill();
      } else {
        ctx.fillStyle = s.color!;
        ctx.font = `${s.size}px ${s.fontUri}`;
        ctx.textAlign = s.anchor ?? 'center';
        const m = ctx.measureText(s.text!);
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(s.text!, 0, (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
      }
    }
  };
}

async function renderVideo(scene: StudioScene, output: string): Promise<void> {
  cancelled = false;
  const { canvas, ctx } = canvasOf(scene.width, scene.height);
  const paint = await painter(scene, ctx);
  const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(canvas.captureStream(scene.fps), { mimeType: type, videoBitsPerSecond: 9_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const done = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));
  paint(0);
  recorder.start();
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const frame = Math.floor(((performance.now() - start) / 1000) * scene.fps);
      if (cancelled || frame >= scene.frames) return resolve();
      paint(frame);
      listeners.forEach((l) => l({ progress: frame / scene.frames }));
      requestAnimationFrame(tick);
    };
    tick();
  });
  recorder.stop();
  await done;
  if (!cancelled) await putBlob(output, new Blob(chunks, { type: recorder.mimeType }));
}

const studio: Studio = {
  cutout,
  edit,
  renderVideo,
  cancelVideo: () => {
    cancelled = true;
  },
  saveToGallery: async () => 'unsupported',
  addListener: (_event, listener) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  },
};

export default studio;
