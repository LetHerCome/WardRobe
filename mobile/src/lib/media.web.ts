import Studio from '@/modules/studio';

import { blobUrl, deleteBlob, getBlob, preloadBlobs } from './blobs.web';
import { guessCategory } from './labels';
import type { Cut } from './media';
import { dominantColors } from './palette';
import { SAMPLES } from './samples';
import { sampleFile } from './sampleFile';

const fresh = () => `wardrobe-blob:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function imageSource(image: string): number | { uri: string } {
  return image.startsWith('sample:') ? SAMPLES[image.slice(7)]!.source : { uri: blobUrl(image) ?? '' };
}

export async function imageFile(image: string): Promise<string> {
  return image.startsWith('sample:') ? sampleFile(SAMPLES[image.slice(7)]!.source) : getBlob(image);
}

export async function cutout(photo: string): Promise<Cut> {
  const image = fresh();
  const r = await Studio.cutout(photo, image);
  const ratio = r.width / r.height;
  return { image, ratio, colors: dominantColors(r.pixels), category: guessCategory(r.labels, ratio), clean: r.method === 'subject' };
}

export async function editCut(source: string, mode: 'keep' | 'erase', points: number[], width: number) {
  const image = fresh();
  const r = await Studio.edit(source, image, mode, points, width);
  return { image, ratio: r.width / r.height, colors: dominantColors(r.pixels) };
}

export function deleteImage(image: string) {
  if (!image.startsWith('sample:')) void deleteBlob(image);
}

export function sweepImages(_used: Set<string>) {}

export const videoFile = () => `wardrobe-blob:reel-${Date.now()}`;

/** The browser reads pictures from its database before it can show them. */
export const prepareImages = (images: string[]) => preloadBlobs(images.filter((i) => !i.startsWith('sample:')));
