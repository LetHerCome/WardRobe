import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { DEFAULT_AMBIENT } from './ambients';
import { dayKey } from './days';
import { sanitize } from './layout';
import { fillBody } from './style';
import { deleteImage } from './media';
import { isSample, sampleGarments, sampleLooks } from './samples';
import type { Category, Garment, Look, Outfit, Wardrobe, Wear } from './types';

export type Language = 'it' | 'en';

export type Data = {
  garments: Wardrobe;
  looks: Look[];
  wears: Wear[];
  /** Local day to look id. */
  plan: Record<string, string>;
  outfit: Outfit;
  ambient: string;
  challengeDays: string[];
  language: Language;
  south: boolean;
  haptics: boolean;
  reels: number;
  /** Hints already understood, so they are shown once. */
  hints: string[];
};

type Actions = {
  setOutfit: (outfit: Outfit) => void;
  setSlot: (slot: Category, id: string | undefined) => void;
  setAmbient: (id: string) => void;
  addGarments: (items: Garment[]) => void;
  updateGarment: (id: string, change: Partial<Omit<Garment, 'id'>>) => void;
  removeGarment: (id: string) => void;
  removeSamples: () => void;
  addLook: (look: Look) => void;
  updateLook: (id: string, change: Partial<Omit<Look, 'id'>>) => void;
  removeLook: (id: string) => void;
  planLook: (day: string, id: string | undefined) => void;
  wear: (outfit: Outfit, date: Date) => void;
  unwear: (day: string) => void;
  winChallenge: (day: string) => void;
  countReel: () => void;
  learn: (hint: string) => void;
  set: (change: Partial<Pick<Data, 'language' | 'south' | 'haptics'>>) => void;
  restore: (data: Pick<Data, 'garments' | 'looks' | 'wears' | 'plan'>) => void;
  reset: () => void;
};

export type Store = Data & Actions;

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

function initial(): Data {
  const now = Date.now();
  const locale = getLocales()[0];
  const language: Language = locale?.languageCode === 'it' ? 'it' : 'en';
  const looks = sampleLooks(language, now);
  return {
    garments: Object.fromEntries(sampleGarments(language, now).map((g) => [g.id, g])),
    looks,
    wears: [],
    plan: {},
    outfit: looks[0]!.outfit,
    ambient: DEFAULT_AMBIENT.id,
    challengeDays: [],
    language,
    south: ['AU', 'NZ', 'AR', 'CL', 'UY', 'ZA', 'BR', 'PY'].includes(locale?.regionCode ?? ''),
    haptics: true,
    reels: 0,
    hints: [],
  };
}

/** Takes away clothes that are gone from every look, plan and the dressing room. */
function without(state: Data, gone: (g: Garment) => boolean): Partial<Data> {
  const garments = Object.fromEntries(Object.entries(state.garments).filter(([, g]) => !gone(g)));
  const looks = state.looks
    .map((l) => ({ ...l, outfit: sanitize(l.outfit, garments) }))
    .filter((l) => Object.keys(l.outfit).length > 0);
  const ids = new Set(looks.map((l) => l.id));
  return {
    garments,
    looks,
    outfit: fillBody(sanitize(state.outfit, garments), garments),
    plan: Object.fromEntries(Object.entries(state.plan).filter(([, id]) => ids.has(id))),
  };
}

/** What happened when the wardrobe was read at start, and whether the last change reached the disk. */
export const useDisk = create<{ found: boolean; unreadable: boolean; saveFailed: number }>(() => ({ found: false, unreadable: false, saveFailed: 0 }));

const storage: StateStorage = {
  getItem: async (k) => {
    try {
      const text = await AsyncStorage.getItem(k);
      useDisk.setState({ found: text !== null });
      return text;
    } catch (error) {
      // Private browsing forbids storage, and the app must still open. On a phone this is a fault:
      // starting over would write an empty wardrobe on top of the real one.
      if (Platform.OS === 'web') return null;
      throw error;
    }
  },
  setItem: (k, v) =>
    AsyncStorage.setItem(k, v).catch((error) => {
      console.warn('Could not save', error);
      useDisk.setState((s) => ({ saveFailed: s.saveFailed + 1 }));
    }),
  removeItem: (k) => AsyncStorage.removeItem(k),
};

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...initial(),
      setOutfit: (outfit) => set((s) => ({ outfit: fillBody(sanitize(outfit, s.garments), s.garments) })),
      setSlot: (slot, id) =>
        set((s) => {
          const outfit = { ...s.outfit, [slot]: id };
          if (!id) delete outfit[slot];
          if (id && slot === 'dress') {
            delete outfit.top;
            delete outfit.bottom;
          }
          if (id && (slot === 'top' || slot === 'bottom')) delete outfit.dress;
          return { outfit: fillBody(outfit, s.garments) };
        }),
      setAmbient: (ambient) => set({ ambient }),
      addGarments: (items) =>
        set((s) => {
          const garments = { ...s.garments, ...Object.fromEntries(items.map((g) => [g.id, g])) };
          return { garments, outfit: fillBody(s.outfit, garments) };
        }),
      updateGarment: (id, change) =>
        set((s) => {
          const old = s.garments[id];
          if (!old) return {};
          const garments = { ...s.garments, [id]: { ...old, ...change } };
          // A new category moves it to another place on the body, so looks that used it there lose it.
          if (!change.category || change.category === old.category) return { garments };
          return without({ ...s, garments }, () => false);
        }),
      removeGarment: (id) => {
        const g = get().garments[id];
        if (!g) return;
        set((s) => without(s, (x) => x.id === id));
        deleteImage(g.image);
      },
      removeSamples: () => set((s) => without(s, isSample)),
      addLook: (look) => set((s) => ({ looks: [look, ...s.looks] })),
      updateLook: (id, change) => set((s) => ({ looks: s.looks.map((l) => (l.id === id ? { ...l, ...change } : l)) })),
      removeLook: (id) =>
        set((s) => ({
          looks: s.looks.filter((l) => l.id !== id),
          plan: Object.fromEntries(Object.entries(s.plan).filter(([, look]) => look !== id)),
        })),
      planLook: (day, id) =>
        set((s) => {
          const plan = { ...s.plan };
          if (id) plan[day] = id;
          else delete plan[day];
          return { plan };
        }),
      wear: (outfit, date) =>
        set((s) => {
          const day = dayKey(date);
          return { wears: [...s.wears.filter((w) => w.date !== day), { date: day, outfit }] };
        }),
      unwear: (day) => set((s) => ({ wears: s.wears.filter((w) => w.date !== day) })),
      winChallenge: (day) => set((s) => (s.challengeDays.includes(day) ? {} : { challengeDays: [...s.challengeDays, day] })),
      countReel: () => set((s) => ({ reels: s.reels + 1 })),
      learn: (hint) => set((s) => (s.hints.includes(hint) ? {} : { hints: [...s.hints, hint] })),
      set: (change) => set(change),
      restore: (data) =>
        set((s) => {
          const garments = { ...s.garments, ...data.garments };
          const kept = s.looks.filter((l) => !data.looks.some((x) => x.id === l.id));
          const days = new Set(data.wears.map((w) => w.date));
          return {
            garments,
            outfit: fillBody(sanitize(s.outfit, garments), garments),
            looks: [...data.looks, ...kept],
            wears: [...data.wears, ...s.wears.filter((w) => !days.has(w.date))],
            plan: { ...s.plan, ...data.plan },
          };
        }),
      reset: () => {
        for (const g of Object.values(get().garments)) deleteImage(g.image);
        set({ ...initial(), language: get().language, hints: get().hints });
      },
    }),
    {
      name: 'wardrobe',
      version: 1,
      storage: createJSONStorage(() => storage),
      // A wardrobe from another version is merged as it is: never thrown away.
      migrate: (saved) => saved as Store,
      onRehydrateStorage: () => (_state, error) => useDisk.setState({ unreadable: !!error }),
    },
  ),
);
