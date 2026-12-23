import type { Kind } from '@/lib/agenda';

import type { IconName } from './Icon';

export const KIND_ICON: Record<Kind, IconName> = {
  dinner: 'dinner', lunch: 'dinner', drinks: 'drinks', date: 'looks', party: 'party', ceremony: 'star', show: 'show', work: 'work', study: 'study',
  sport: 'sport', health: 'health', beauty: 'star', travel: 'travel', shopping: 'shopping', family: 'family', other: 'agenda',
};
