import { useEffect, useMemo } from 'react';
import { create } from 'zustand';

import { deleteImage, frameOf, shape } from './media';
import { useStore } from './store';
import type { Avatar, Garment, Shaped, Wardrobe } from './types';

/** Raised when shaping gets better, so that clothes are shaped again. */
const CUT = 1;
const SHAPES: ReadonlySet<Garment['category']> = new Set(['top', 'bottom', 'dress', 'outer', 'shoes']);

/** Names a garment's photo on one person. */
export const shapeKey = (avatar: Pick<Avatar, 'id'>, g: Pick<Garment, 'image' | 'category'>) => [CUT, avatar.id, g.image, g.category].join('|');

/** One photographed while worn already falls as it should, and a person who was not cut out has no outline. */
export const needsShape = (avatar: Pick<Avatar, 'cut'>, g: Garment) => avatar.cut && !g.worn && !g.flat && SHAPES.has(g.category);

const known = new WeakMap<Garment, { from: Shaped; dressed: Garment }>();

/** The garment as it shows on the person. The same object every time, so nothing is drawn twice. */
export function onBody(g: Garment, avatar: Avatar | undefined, shaped: Shaped | undefined): Garment {
  if (!avatar || !shaped?.image || !needsShape(avatar, g) || shaped.from !== shapeKey(avatar, g)) return g;
  const old = known.get(g);
  if (old?.from === shaped) return old.dressed;
  const dressed = { ...g, image: shaped.image, ratio: shaped.ratio, worn: shaped.worn };
  known.set(g, { from: shaped, dressed });
  return dressed;
}

/** The wardrobe as it shows on the person. */
export function useDressed(): Wardrobe {
  const garments = useStore((s) => s.garments);
  const avatar = useStore((s) => s.avatar);
  const shaped = useStore((s) => s.shaped);
  return useMemo(() => Object.fromEntries(Object.entries(garments).map(([id, g]) => [id, onBody(g, avatar, shaped[id])])), [garments, avatar, shaped]);
}

/** The garment being shaped, if any. */
export const useTailor = create<{ busy: string | null }>(() => ({ busy: null }));

/** What to shape next: first what the person is wearing, then the rest, newest first. */
export function nextToShape({ avatar, garments, shaped, outfit }: Pick<ReturnType<typeof useStore.getState>, 'avatar' | 'garments' | 'shaped' | 'outfit'>, failed: ReadonlySet<string>): Garment | undefined {
  if (!avatar) return undefined;
  const waits = (g: Garment | undefined): g is Garment => !!g && needsShape(avatar, g) && shaped[g.id]?.from !== shapeKey(avatar, g) && !failed.has(shapeKey(avatar, g));
  return Object.values(outfit).map((id) => garments[id]).find(waits) ?? Object.values(garments).sort((a, b) => b.createdAt - a.createdAt).find(waits);
}

const failed = new Set<string>();

/** One garment after the other, while the app is open. */
async function work() {
  if (useTailor.getState().busy) return;
  for (let g = nextToShape(useStore.getState(), failed); g; g = nextToShape(useStore.getState(), failed)) {
    useTailor.setState({ busy: g.id });
    const avatar = useStore.getState().avatar!;
    const from = shapeKey(avatar, g);
    try {
      let { frame } = avatar;
      if (!frame) {
        frame = await frameOf(avatar);
        useStore.setState((s) => (s.avatar?.id === avatar.id ? { avatar: { ...s.avatar, frame } } : {}));
      }
      const made = await shape(g, frame, avatar.body);
      const { avatar: now, garments } = useStore.getState();
      // Somebody new, or a corrected cutout: this one is not needed any more.
      if (now?.id !== avatar.id || !garments[g.id] || shapeKey(avatar, garments[g.id]!) !== from) {
        if (made?.image) deleteImage(made.image);
      } else useStore.getState().keepShaped(g.id, made ? { from, ...made } : { from, ratio: g.ratio, worn: { x: 0, y: 0, w: 0, h: 0 } });
    } catch (error) {
      // It stays as it was, and is tried again the next time the app opens.
      console.warn('Could not shape a garment', error);
      failed.add(from);
    }
  }
  useTailor.setState({ busy: null });
}

/** Keeps every garment shaped on the person. Used once, at the root. */
export function useTailoring(ready: boolean) {
  const avatar = useStore((s) => s.avatar?.id);
  const garments = useStore((s) => s.garments);
  useEffect(() => {
    if (!ready || !avatar) return;
    // Right after the person changes something the screen is busy moving.
    const timer = setTimeout(() => void work(), 250);
    return () => clearTimeout(timer);
  }, [ready, avatar, garments]);
}
