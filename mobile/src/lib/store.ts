import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { inOrder, type Appointment } from './agenda';
import { DEFAULT_AMBIENT } from './ambients';
import type { City } from './cities';
import { dayKey } from './days';
import { sanitize } from './layout';
import { fillBody } from './style';
import { deleteImage } from './media';
import { isSample, sampleGarments, sampleLooks } from './samples';
import { CATEGORIES } from './types';
import type { Avatar, Category, Garment, Look, Made, Outfit, Shaped, Style, Wardrobe, Wear } from './types';
import type { Hour } from './sky';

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
  /** Whether the first steps are over. */
  welcomed: boolean;
  style?: Style;
  avatar?: Avatar;
  /** Photos of the person already made, by avatar and outfit. */
  made: Record<string, Made>;
  /** Clothes shaped on the person, by garment. */
  shaped: Record<string, Shaped>;
  appointments: Appointment[];
  /** Where to look at the sky, rounded to about ten kilometres. */
  place?: City;
  forecast?: { hours: Hour[]; for: string; at: number };
  /** Show the phone's own calendar too, and copy new appointments there. */
  phoneCalendar: boolean;
  reminders: boolean;
};

type Actions = {
  setOutfit: (outfit: Outfit) => void;
  setSlot: (slot: Category, id: string | undefined) => void;
  /** Leaves a part of the body as it is in the photo. */
  takeOff: (slot: Category) => void;
  setAmbient: (id: string) => void;
  addGarments: (items: Garment[]) => void;
  updateGarment: (id: string, change: Partial<Omit<Garment, 'id'>>) => void;
  removeGarment: (id: string) => void;
  /** Drawn clothes, for trying a copy that is not for the stores. */
  addSamples: () => void;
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
  set: (change: Partial<Pick<Data, 'language' | 'south' | 'haptics' | 'welcomed' | 'style' | 'place' | 'phoneCalendar' | 'reminders'>>) => void;
  keepForecast: (forecast: Data['forecast']) => void;
  setAvatar: (avatar: Avatar | undefined) => void;
  keepMade: (key: string, made: Made) => void;
  keepShaped: (id: string, shaped: Shaped) => void;
  putAppointment: (a: Appointment) => void;
  removeAppointment: (id: string) => void;
  restore: (data: Pick<Data, 'garments' | 'looks' | 'wears' | 'plan' | 'appointments'>) => void;
  reset: () => void;
};

export type Store = Data & Actions;

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

/** Photos of the person take room: beyond these, the oldest that no look uses go away. */
const KEEP_MADE = 120;

function initial(): Data {
  const locale = getLocales()[0];
  const language: Language = locale?.languageCode === 'it' ? 'it' : 'en';
  return {
    garments: {},
    looks: [],
    wears: [],
    plan: {},
    outfit: {},
    ambient: DEFAULT_AMBIENT.id,
    challengeDays: [],
    language,
    south: ['AU', 'NZ', 'AR', 'CL', 'UY', 'ZA', 'BR', 'PY'].includes(locale?.regionCode ?? ''),
    haptics: true,
    reels: 0,
    hints: [],
    welcomed: false,
    style: undefined,
    avatar: undefined,
    made: {},
    shaped: {},
    appointments: [],
    place: undefined,
    forecast: undefined,
    phoneCalendar: false,
    reminders: true,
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

/** Every picture the app still needs. */
export const picturesOf = (d: Pick<Data, 'garments' | 'avatar' | 'made' | 'shaped'>): string[] => [
  ...Object.values(d.garments).map((g) => g.image),
  ...(d.avatar ? [d.avatar.image, d.avatar.photo] : []),
  ...Object.values(d.made).map((m) => m.image),
  ...Object.values(d.shaped).flatMap((s) => s.image ?? []),
];

/** Names one outfit on one avatar. The pictures are part of it: a corrected cutout asks for a new photo. */
export const madeKey = (avatar: string, outfit: Outfit, garments: Wardrobe): string =>
  [avatar, ...CATEGORIES.map((c) => (outfit[c] ? (garments[outfit[c]]?.image ?? '') : ''))].join('|');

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
      takeOff: (slot) =>
        set((s) => {
          const outfit = { ...s.outfit };
          delete outfit[slot];
          return { outfit };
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
        const { [id]: gone, ...shaped } = get().shaped;
        set({ shaped });
        if (gone?.image) deleteImage(gone.image);
      },
      addSamples: () =>
        set((s) => {
          const [now, looks] = [Date.now(), sampleLooks(s.language, Date.now())];
          return {
            garments: { ...s.garments, ...Object.fromEntries(sampleGarments(s.language, now).map((g) => [g.id, g])) },
            looks: [...looks, ...s.looks.filter((l) => !looks.some((x) => x.id === l.id))],
            outfit: looks[0]!.outfit,
          };
        }),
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
      keepForecast: (forecast) => set({ forecast }),
      setAvatar: (avatar) => {
        const { avatar: old, made, shaped } = get();
        set({ avatar, made: {}, shaped: {} });
        for (const m of [...Object.values(made), ...Object.values(shaped)]) if (m.image) deleteImage(m.image);
        if (!old) return;
        if (old.image !== avatar?.image) deleteImage(old.image);
        if (old.photo !== avatar?.photo) deleteImage(old.photo);
      },
      keepMade: (key, one) =>
        set((s) => {
          const made = { ...s.made, [key]: one };
          const used = new Set(s.looks.map((l) => madeKey(s.avatar?.id ?? '', l.outfit, s.garments)));
          const old = Object.entries(made).sort((a, b) => a[1].at - b[1].at).filter(([k]) => k !== key && !used.has(k));
          for (const [k, m] of old.slice(0, Math.max(0, Object.keys(made).length - KEEP_MADE))) {
            deleteImage(m.image);
            delete made[k];
          }
          return { made };
        }),
      keepShaped: (id, one) => {
        const { shaped, garments } = get();
        // The garment may have gone away in the meantime.
        if (!garments[id]) return void (one.image && deleteImage(one.image));
        set({ shaped: { ...shaped, [id]: one } });
        const old = shaped[id]?.image;
        // Whatever still shows the old picture has time to let it go.
        if (old && old !== one.image) setTimeout(() => deleteImage(old), 3000);
      },
      putAppointment: (a) => set((s) => ({ appointments: [...s.appointments.filter((x) => x.id !== a.id), a].sort(inOrder) })),
      removeAppointment: (id) => set((s) => ({ appointments: s.appointments.filter((a) => a.id !== id) })),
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
            appointments: [...s.appointments.filter((a) => !data.appointments.some((x) => x.id === a.id)), ...data.appointments].sort(inOrder),
          };
        }),
      reset: () => {
        for (const image of picturesOf(get())) deleteImage(image);
        set({ ...initial(), language: get().language, hints: get().hints });
      },
    }),
    {
      name: 'wardrobe',
      version: 2,
      storage: createJSONStorage(() => storage),
      migrate: (saved, version) => {
        const old = { ...initial(), ...(saved as Partial<Store>) } as Store;
        // The first trial copies came with drawn clothes. What people added themselves is never thrown away.
        return version < 2 ? { ...old, ...without(old, isSample) } : old;
      },
      onRehydrateStorage: () => (_state, error) => useDisk.setState({ unreadable: !!error }),
    },
  ),
);
