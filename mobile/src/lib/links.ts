import { Platform } from 'react-native';

export const PACKAGE = 'app.wardrobe.mobile';

/** The stores' own standard terms cover the subscription. */
export const TERMS = Platform.OS === 'android' ? 'https://play.google.com/about/play-terms/' : 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

export const SUBSCRIPTIONS = Platform.OS === 'android'
  ? `https://play.google.com/store/account/subscriptions?package=${PACKAGE}`
  : 'https://apps.apple.com/account/subscriptions';
