import Studio from '@/modules/studio';

import { blobUrl, deleteBlob, getBlob, preloadBlobs, putBlob } from './blobs.web';
import { plainBody, readBody, type Body } from './body';
import { drape, GARMENT_GRID, PERSON_GRID, readFrame, type Frame } from './drape';
import { guessCategory } from './labels';
import type { Cut, Piece, Portrait } from './media';
import { dominantColors } from './palette';
import { SAMPLES } from './samples';
import { sampleFile } from './sampleFile';
import type { Garment, Shaped } from './types';

const fresh = () => `wardrobe-blob:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function imageSource(image: string): number | { uri: string } {
  return image.startsWith('sample:') ? SAMPLES[image.slice(7)]!.source : { uri: blobUrl(image) ?? '' };
}

export async function imageFile(image: string): Promise<string> {
  return image.startsWith('sample:') ? sampleFile(SAMPLES[image.slice(7)]!.source) : getBlob(image);
}

export async function cutout(photo: string): Promise<Cut> {
  const image = fresh();
  const r = await Studio.cutout(photo, image, 'garment');
  const ratio = r.width / r.height;
  return { image, ratio, colors: dominantColors(r.pixels), category: guessCategory(r.labels, ratio), clean: r.method === 'subject' };
}

export async function editCut(source: string, mode: 'keep' | 'erase', points: number[], width: number): Promise<Piece> {
  const image = fresh();
  const r = await Studio.edit(source, image, mode, points, width);
  return { image, ratio: r.width / r.height, colors: dominantColors(r.pixels), box: r.box };
}

export async function portrait(photo: string): Promise<Portrait> {
  const image = fresh();
  const r = await Studio.cutout(photo, image, 'person');
  const ratio = r.width / r.height;
  const cut = r.method === 'subject';
  return { image, ratio, cut, body: cut ? readBody(r.mask, ratio) : plainBody(ratio) };
}

export async function saveMade(base64: string, mime: string, transparent: boolean): Promise<Portrait> {
  const source = `data:${mime};base64,${base64}`;
  if (!transparent) return portrait(source);
  const image = fresh();
  const r = await Studio.edit(source, image, 'erase', [], 0);
  const ratio = r.width / r.height;
  return { image, ratio, cut: true, body: readBody(r.mask, ratio) };
}

export async function keepPhoto(uri: string): Promise<string> {
  const image = fresh();
  await putBlob(image, await (await fetch(uri)).blob());
  return image;
}

/** Where the arms, sides and legs of somebody are, in their cut out picture. */
export async function frameOf(person: { image: string; body: Body }): Promise<Frame> {
  const file = await imageFile(person.image);
  const [{ width, height, mask }, found] = [await Studio.outline(file, PERSON_GRID.w, PERSON_GRID.h), await Studio.joints(file)];
  return readFrame({ ...PERSON_GRID, ratio: width / height, a: mask }, found, person.body);
}

/** The garment as it falls on this person, in a picture of its own. Null when its outline says too little. */
export async function shape(garment: Pick<Garment, 'image' | 'category'>, frame: Frame, body: Body): Promise<Pick<Shaped, 'image' | 'ratio' | 'worn'> | null> {
  const file = await imageFile(garment.image);
  const { width, height, mask } = await Studio.outline(file, GARMENT_GRID.w, GARMENT_GRID.h);
  const mesh = drape({ ...GARMENT_GRID, ratio: width / height, a: mask }, garment.category, frame, body);
  if (!mesh) return null;
  // As many pixels as the photo has, up to what a phone can show.
  const tall = Math.round(Math.min(1300 * mesh.spot.h, 1100));
  const image = fresh();
  await Studio.bend(file, image, { width: Math.max(8, Math.round(tall * mesh.ratio)), height: Math.max(8, tall), points: mesh.points, triangles: mesh.triangles });
  return { image, ratio: mesh.ratio, worn: mesh.spot };
}

export function deleteImage(image: string) {
  if (!image.startsWith('sample:')) void deleteBlob(image);
}

export function sweepImages(_used: Set<string>) {}

export const videoFile = () => `wardrobe-blob:reel-${Date.now()}`;

/** The browser reads pictures from its database before it can show them. */
export const prepareImages = (images: string[]) => preloadBlobs(images.filter((i) => !i.startsWith('sample:')));
