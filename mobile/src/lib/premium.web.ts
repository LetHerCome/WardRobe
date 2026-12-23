import { create } from 'zustand';

import { ownId } from './ownId';
import type { BuyResult, Plan } from './premium';

/** The browser version is only for trying the app: nothing can be bought here. */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

export const usePremium = create<{ active: boolean; plans: Plan[]; status: 'loading' | 'ready' | 'unavailable' }>(() => ({
  active: false,
  status: DEMO ? 'ready' : 'unavailable',
  plans: DEMO
    ? [
        { id: 'demo-year', period: 'year', price: '29,99 €', perMonth: '2,50 €', trialDays: 7 },
        { id: 'demo-month', period: 'month', price: '4,99 €', trialDays: 0 },
      ]
    : [],
}));

export async function startPremium() {}
export async function loadPlans() {}
export async function buy(_plan: Plan): Promise<BuyResult> {
  if (!DEMO) return 'failed';
  usePremium.setState({ active: true });
  return 'done';
}
export async function restorePurchases(): Promise<'done' | 'none' | 'failed'> {
  return usePremium.getState().active ? 'done' : 'none';
}
export const personId = ownId;
export const stopDemoPremium = () => DEMO && usePremium.setState({ active: false });
