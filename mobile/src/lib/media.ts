import { Directory, File, Paths } from 'expo-file-system';

import Studio from '@/modules/studio';

import { guessCategory } from './labels';
import { dominantColors } from './palette';
import { SAMPLES } from './samples';
import { sampleFile } from './sampleFile';
import type { Category } from './types';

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
  const r = await Studio.cutout(photo, clothesFile(image).uri);
  const ratio = r.width / r.height;
  return { image, ratio, colors: dominantColors(r.pixels), category: guessCategory(r.labels, ratio), clean: r.method === 'subject' };
}

export async function editCut(source: string, mode: 'keep' | 'erase', points: number[], width: number): Promise<Omit<Cut, 'category' | 'clean'>> {
  const image = fresh();
  const r = await Studio.edit(source, clothesFile(image).uri, mode, points, width);
  return { image, ratio: r.width / r.height, colors: dominantColors(r.pixels) };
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
