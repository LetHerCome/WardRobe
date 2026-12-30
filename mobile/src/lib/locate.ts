import * as Location from 'expo-location';

import { nearestCity, type City } from './cities';

const about = (n: number) => Math.round(n * 10) / 10;

/** Roughly where the phone is, to about ten kilometres. Null when the person said no, or the phone does not know. */
export async function locate(): Promise<City | null> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return null;
  try {
    const at = (await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600000 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }));
    // Rounded before anything else: naming the place asks a service of the phone's maker.
    const [latitude, longitude] = [about(at.coords.latitude), about(at.coords.longitude)];
    const name = await Location.reverseGeocodeAsync({ latitude, longitude }).then((r) => r[0]?.city ?? r[0]?.subregion, () => null);
    return { lat: latitude, lon: longitude, name: name ?? nearestCity(latitude, longitude).name };
  } catch {
    return null;
  }
}
