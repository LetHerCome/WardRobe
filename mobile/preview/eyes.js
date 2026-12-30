// Lets the browser copy find people and clothes in real photos, as phones do on their own.
// MediaPipe (Apache 2.0) runs inside the page: no photo leaves it.
import { FilesetResolver, ImageSegmenter, InteractiveSegmenter, PoseLandmarker } from './vision_bundle.mjs';

const here = (file) => new URL(file, import.meta.url).href;
const files = { wasmLoaderPath: here('vision_wasm_internal.js'), wasmBinaryPath: here('vision_wasm_internal.wasm') };
/** Models are served as base64 text: see build.sh. */
async function options(model) {
  const answer = await fetch(here(`${model}.txt`));
  if (!answer.ok) throw new Error(`${model}: ${answer.status}`);
  const modelAssetBuffer = Uint8Array.from(atob(await answer.text()), (c) => c.charCodeAt(0));
  return { baseOptions: { modelAssetBuffer, delegate: 'CPU' }, outputConfidenceMasks: true, outputCategoryMask: false };
}
void FilesetResolver;

let people, things, bodies;
const seePeople = () => (people ??= options('selfie_segmenter').then((o) => ImageSegmenter.createFromOptions(files, { ...o, runningMode: 'IMAGE' })));
const seeThings = () => (things ??= options('magic_touch').then((o) => InteractiveSegmenter.createFromOptions(files, o)));

const seeBodies = () => (bodies ??= options('pose_landmarker_lite').then(({ baseOptions }) => PoseLandmarker.createFromOptions(files, { baseOptions, runningMode: 'IMAGE', numPoses: 1 })));

const last = (r) => {
  const masks = r.confidenceMasks;
  return masks[masks.length - 1].getAsFloat32Array().slice();
};
async function touch(canvas, region) {
  const segmenter = await seeThings();
  let mask;
  segmenter.segment(canvas, region, (r) => (mask = last(r)));
  return mask;
}

/** Points inside the person, from the head to the feet: in every row, the middle of its widest stretch. */
function spine(mask, w, h) {
  const points = [];
  for (let i = 1; i < 20; i++) {
    const y = Math.floor((h * i) / 20);
    let [from, best, at] = [-1, 0, 0];
    for (let x = 0; x <= w; x++) {
      const on = x < w && mask[y * w + x] > 0.8;
      if (on && from < 0) from = x;
      if (on || from < 0) continue;
      if (x - from > best) [best, at] = [x - from, (x + from) / 2];
      from = -1;
    }
    if (best > w * 0.03) points.push({ x: at / w, y: y / h });
  }
  return points;
}

const share = (mask) => mask.reduce((n, v) => n + (v > 0.5), 0) / mask.length;

window.wardrobeEyes = async (canvas, what) => {
  const { width: w, height: h } = canvas;
  if (what === 'garment') {
    const mask = await touch(canvas, { scribble: [0.3, 0.4, 0.5].map((y) => ({ x: 0.5, y })) });
    const part = share(mask);
    return part > 0.02 && part < 0.97 ? mask : null;
  }
  const rough = last((await seePeople()).segment(canvas));
  const part = share(rough);
  if (part < 0.02) return null;
  const points = spine(rough, w, h);
  if (points.length < 3) return rough;
  const fine = await touch(canvas, { scribble: points });
  let [both, either] = [0, 0];
  for (let i = 0; i < fine.length; i++) {
    const [a, b] = [fine[i] > 0.5, rough[i] > 0.5];
    both += a && b;
    either += a || b;
  }
  // The finer outline is used when it is about the same person, and not only their shirt.
  return both / either > 0.72 ? fine : rough;
};
/** Shoulders, elbows, wrists, hips, knees, ankles: left and right of each, as x, y and how sure. */
window.wardrobeJoints = async (canvas) => {
  const [body] = (await seeBodies()).detect(canvas).landmarks;
  return body ? [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].flatMap((n) => [body[n].x, body[n].y, body[n].visibility ?? 1]) : [];
};
// Ready before the first photo.
setTimeout(() => void Promise.all([seePeople(), seeThings(), seeBodies()]).catch(() => undefined), 1500);
