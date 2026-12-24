import { create } from 'zustand';

import { imageFile, saveMade } from './media';
import { call, hasServer, ServerError, type Trouble } from './server';
import { shrink } from './shrink';
import { madeKey, uid, useStore } from './store';
import { outfitItems } from './style';
import type { Outfit } from './types';

type Answer = { image: string; mime: string; transparent: boolean; left: number };

type State = {
  /** The outfit being photographed. */
  drawing: string | null;
  trouble: { key: string; why: Trouble } | null;
  /** Photos left, once the server has said it. */
  left: number | null;
};

/** Real photos of the person in an outfit, made by the photo service. An extra: everything else works without it. */
export const useTryOn = create<State>(() => ({ drawing: null, trouble: null, left: null }));

/** Off unless the copy is built for it: the same server also answers about the weather. */
export const canTryOn = hasServer && process.env.EXPO_PUBLIC_PHOTOS === '1';
const why = (error: unknown): Trouble => (error instanceof ServerError ? error.trouble : 'busy');

/** One at a time: every photo costs, so a second tap never asks twice. */
export async function photograph(outfit: Outfit): Promise<void> {
  const { avatar, garments, style = 'woman' } = useStore.getState();
  const pieces = outfitItems(outfit, garments);
  if (!avatar || !pieces.length || useTryOn.getState().drawing) return;
  const key = madeKey(avatar.id, outfit, garments);
  if (useStore.getState().made[key]) return;
  useTryOn.setState({ drawing: key, trouble: null });
  try {
    const [person, ...images] = await Promise.all([
      imageFile(avatar.image).then((f) => shrink(f, 1280, avatar.cut ? 'clear' : 'solid')),
      ...pieces.map((g) => imageFile(g.image).then((f) => shrink(f, 720, 'clear'))),
    ]);
    const answer = await call<Answer>('dress', {
      body: { adult: true, style, person: person!.base64, pieces: pieces.map((g, i) => ({ slot: g.category, image: images[i]!.base64 })) },
      timeout: 120000,
    });
    const { image, ratio, cut } = await saveMade(answer.image, answer.mime, answer.transparent);
    useStore.getState().keepMade(key, { image, ratio, cut, at: Date.now() });
    useTryOn.setState({ left: answer.left });
  } catch (error) {
    console.warn('No photo', error);
    useTryOn.setState((s) => ({ trouble: { key, why: why(error) }, left: why(error) === 'quota' ? 0 : s.left }));
  } finally {
    useTryOn.setState({ drawing: null });
  }
}

/** Has the service redraw the person's photo as a studio portrait. Returns what went wrong, or null. */
export async function redraw(): Promise<Trouble | null> {
  const { avatar, style = 'woman' } = useStore.getState();
  if (!avatar) return 'nobody';
  try {
    const photo = await shrink(await imageFile(avatar.photo), 1600, 'solid');
    const answer = await call<Answer>('avatar', { body: { adult: true, style, photo: photo.base64 }, timeout: 120000 });
    const made = await saveMade(answer.image, answer.mime, answer.transparent);
    useStore.getState().setAvatar({ ...made, id: uid(), photo: avatar.photo, redrawn: true });
    return null;
  } catch (error) {
    console.warn('No portrait', error);
    return why(error);
  }
}

export async function askLeft(): Promise<void> {
  if (!canTryOn) return;
  await call<{ left: number }>('left').then(({ left }) => useTryOn.setState({ left }), () => undefined);
}
