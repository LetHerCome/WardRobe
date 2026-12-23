import { Asset } from 'expo-asset';

/** Copies a bundled file to where the native encoder can open it. */
export async function sampleFile(source: number): Promise<string> {
  const asset = await Asset.fromModule(source).downloadAsync();
  return asset.localUri ?? asset.uri;
}
