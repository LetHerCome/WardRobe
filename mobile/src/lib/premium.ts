import { Platform } from 'react-native';
import Purchases, { INTRO_ELIGIBILITY_STATUS, PACKAGE_TYPE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { create } from 'zustand';

import { ownId } from './ownId';

/** The name of the entitlement in RevenueCat. */
const ENTITLEMENT = 'premium';
const KEY = Platform.select({ ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS, android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID });
/** Test copies let people see Premium without paying. Never set in a store build. */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

export type Plan = {
  id: string;
  period: 'month' | 'year' | 'lifetime';
  price: string;
  perMonth?: string;
  trialDays: number;
  pkg?: PurchasesPackage;
};

export type BuyResult = 'done' | 'cancelled' | 'pending' | 'failed';

type State = { active: boolean; plans: Plan[]; status: 'loading' | 'ready' | 'unavailable' };

export const usePremium = create<State>(() => ({ active: false, plans: [], status: 'loading' }));

const PERIODS: Partial<Record<PACKAGE_TYPE, Plan['period']>> = {
  [PACKAGE_TYPE.MONTHLY]: 'month',
  [PACKAGE_TYPE.ANNUAL]: 'year',
  [PACKAGE_TYPE.LIFETIME]: 'lifetime',
};

const DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

const onInfo = (info: CustomerInfo) => usePremium.setState({ active: !!info.entitlements.active[ENTITLEMENT] });

let started = false;

export async function startPremium() {
  if (DEMO) {
    usePremium.setState({
      status: 'ready',
      plans: [
        { id: 'demo-year', period: 'year', price: '29,99 €', perMonth: '2,50 €', trialDays: 7 },
        { id: 'demo-month', period: 'month', price: '4,99 €', trialDays: 0 },
      ],
    });
    return;
  }
  if (!KEY) return usePremium.setState({ status: 'unavailable' });
  if (!started) {
    started = true;
    Purchases.configure({ apiKey: KEY });
    Purchases.addCustomerInfoUpdateListener(onInfo);
    // Works offline too: the last answer is remembered on the phone.
    Purchases.getCustomerInfo().then(onInfo, () => undefined);
  }
  await loadPlans();
}

export async function loadPlans() {
  if (DEMO || !KEY) return;
  usePremium.setState({ status: 'loading' });
  try {
    const packages = (await Purchases.getOfferings()).current?.availablePackages ?? [];
    const ids = packages.map((p) => p.product.identifier);
    // Apple gives a free trial once per person: do not promise it to somebody who already had it.
    const eligible = Platform.OS === 'ios' && ids.length ? await Purchases.checkTrialOrIntroductoryPriceEligibility(ids) : {};
    const plans = packages.flatMap((pkg): Plan[] => {
      const period = PERIODS[pkg.packageType];
      if (!period) return [];
      const { product } = pkg;
      const intro = product.introPrice;
      const canTry = Platform.OS === 'ios'
        ? eligible[product.identifier]?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE
        : !!product.defaultOption?.freePhase;
      const trialDays = canTry && intro && intro.price === 0 ? intro.periodNumberOfUnits * (DAYS[intro.periodUnit] ?? 0) : 0;
      return [{ id: pkg.identifier, period, price: product.priceString, perMonth: period === 'year' ? (product.pricePerMonthString ?? undefined) : undefined, trialDays, pkg }];
    });
    const order = ['year', 'month', 'lifetime'];
    plans.sort((a, b) => order.indexOf(a.period) - order.indexOf(b.period));
    usePremium.setState({ plans, status: plans.length ? 'ready' : 'unavailable' });
  } catch {
    usePremium.setState({ status: 'unavailable' });
  }
}

export async function buy(plan: Plan): Promise<BuyResult> {
  if (DEMO) {
    usePremium.setState({ active: true });
    return 'done';
  }
  if (!plan.pkg) return 'failed';
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.pkg);
    onInfo(customerInfo);
    return usePremium.getState().active ? 'done' : 'pending';
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
    if (code === Purchases.PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'pending';
    // Bought before, on this or another phone: bring it back instead of calling it an error.
    if (code === Purchases.PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) return (await restorePurchases()) === 'done' ? 'done' : 'failed';
    return 'failed';
  }
}

export async function restorePurchases(): Promise<'done' | 'none' | 'failed'> {
  if (DEMO) return usePremium.getState().active ? 'done' : 'none';
  if (!KEY) return 'none';
  try {
    onInfo(await Purchases.restorePurchases());
    return usePremium.getState().active ? 'done' : 'none';
  } catch {
    return 'failed';
  }
}

/** Who is asking, for the server: the anonymous code RevenueCat gave this phone, or one of our own. */
export async function personId(): Promise<string> {
  if (started) {
    try {
      return await Purchases.getAppUserID();
    } catch {
      // Falls back to our own code.
    }
  }
  return ownId();
}

export const stopDemoPremium = () => DEMO && usePremium.setState({ active: false });
