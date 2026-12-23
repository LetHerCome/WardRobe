import type { Purpose } from './photos';

/** Photos taken just before Android closed the app, on their way to the screen that asked for them. */
export const leftBehind: { purpose: Purpose; photos: string[] } = { purpose: 'laid', photos: [] };

export function takeLeftBehind(...purposes: Purpose[]): { purpose: Purpose; photos: string[] } | null {
  if (!leftBehind.photos.length || !purposes.includes(leftBehind.purpose)) return null;
  return { purpose: leftBehind.purpose, photos: leftBehind.photos.splice(0) };
}
