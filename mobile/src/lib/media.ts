import { Directory, File, Paths } from 'expo-file-system';

import Studio from '@/modules/studio';

import { plainBody, readBody, type Body } from './body';
import { guessCategory } from './labels';
import { dominantColors } from './palette';
import { SAMPLES } from './samples';
import { sampleFile } from './sampleFile';
import type { Category } from './types';

/** `cut` is false when the background is still there. */
export type Portrait = { image: string; ratio: number; cut: boolean; body: Body };
/** `box` is where a corrected cutout was in the one before. */
export type Piece = { image: string; ratio: number; colors: string[]; box: [number, number, number, number] };
export type Cut = { image: string; ratio: number; colors: string[]; category?: Category; clean: boolean };

const folder = () => {
  const dir = new Directory(Paths.document, 'clothes');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};

const fresh = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.png`;

/** Only the file name is stored: iOS moves the app's folder at every update. */
export const clothesFile = (image: string) => new File(folder(), image);

export function imageSource(image: string): number | { uri: string } {
  return image.startsWith('sample:') ? SAMPLES[image.slice(7)]!.source : { uri: clothesFile(image).uri };
}

/** A real file, which the video encoder and the editor need. */
export async function imageFile(image: string): Promise<string> {
  return image.startsWith('sample:') ? sampleFile(SAMPLES[image.slice(7)]!.source) : clothesFile(image).uri;
}

export async function cutout(photo: string): Promise<Cut> {
  const image = fresh();
  const r = await Studio.cutout(photo, clothesFile(image).uri, 'garment');
  const ratio = r.width / r.height;
  return { image, ratio, colors: dominantColors(r.pixels), category: guessCategory(r.labels, ratio), clean: r.method === 'subject' };
}

export async function editCut(source: string, mode: 'keep' | 'erase', points: number[], width: number): Promise<Piece> {
  const image = fresh();
  const r = await Studio.edit(source, clothesFile(image).uri, mode, points, width);
  return { image, ratio: r.width / r.height, colors: dominantColors(r.pixels), box: r.box };
}

/** Keeps a picture that already has no background, without the empty space around it. */
async function keep(source: string): Promise<Portrait> {
  const image = fresh();
  const r = await Studio.edit(source, clothesFile(image).uri, 'erase', [], 0);
  const ratio = r.width / r.height;
  return { image, ratio, cut: true, body: readBody(r.mask, ratio) };
}

/** A person, cut out of their photo. When the phone cannot tell them from the room, the whole photo stays. */
export async function portrait(photo: string): Promise<Portrait> {
  const image = fresh();
  const r = await Studio.cutout(photo, clothesFile(image).uri, 'person');
  const ratio = r.width / r.height;
  const cut = r.method === 'subject';
  return { image, ratio, cut, body: cut ? readBody(r.mask, ratio) : plainBody(ratio) };
}

/** Saves a photo made by the server. */
export async function saveMade(base64: string, mime: string, transparent: boolean): Promise<Portrait> {
  const file = new File(Paths.cache, `made-${Date.now()}.${mime.split('/')[1]}`);
  file.create({ overwrite: true });
  await file.write(base64, { encoding: 'base64' });
  try {
    return await (transparent ? keep(file.uri) : portrait(file.uri));
  } finally {
    if (file.exists) file.delete();
  }
}

/** Copies a photo among the app's own pictures. */
export async function keepPhoto(uri: string): Promise<string> {
  const image = fresh();
  await new File(uri).copy(clothesFile(image));
  return image;
}

export function deleteImage(image: string) {
  if (image.startsWith('sample:')) return;
  const file = clothesFile(image);
  if (file.exists) file.delete();
}

/** Pictures left behind when the app was closed halfway through adding clothes. */
export function sweepImages(used: Set<string>) {
  for (const entry of folder().list()) if (entry instanceof File && !used.has(entry.name)) entry.delete();
}

export const videoFile = () => {
  const dir = new Directory(Paths.cache, 'reels');
  if (dir.exists) dir.delete();
  dir.create({ intermediates: true });
  return new File(dir, `wardrobe-${Date.now()}.mp4`).uri;
};

export const prepareImages = async (_images: string[]): Promise<void> => undefined;
