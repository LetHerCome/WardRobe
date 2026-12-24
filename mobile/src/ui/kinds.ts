import type { Kind } from '@/lib/agenda';

import type { IconName } from './Icon';

export const KIND_ICON: Record<Kind, IconName> = {
  dinner: 'dinner', lunch: 'dinner', drinks: 'drinks', date: 'looks', party: 'party', ceremony: 'star', show: 'show', work: 'work', study: 'study',
  sport: 'sport', health: 'health', beauty: 'star', travel: 'travel', shopping: 'shopping', family: 'family', other: 'agenda',
};

/** Each kind of appointment has its colour, deep enough for a white sign on it. */
export const KIND_COLOR: Record<Kind, string> = {
  dinner: '#D9661F', lunch: '#D9661F', drinks: '#C2467E', date: '#D0304F', party: '#8A4FD0', ceremony: '#A98236', show: '#6A55D8', work: '#2F6FD6', study: '#3F57C4',
  sport: '#2A9A4B', health: '#D23B3B', beauty: '#B8559B', travel: '#1C8FA8', shopping: '#B0702A', family: '#5F8A2E', other: '#5B6472',
};
