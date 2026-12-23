import { Asset } from 'expo-asset';

/** Copies a bundled file to where the native encoder can open it. */
export async function sampleFile(source: number): Promise<string> {
  const asset = Asset.fromModule(source);
  // In an Android store build a bundled picture is only a resource name, not a file, until it is copied out.
  if (asset.localUri && !asset.localUri.includes(':')) {
    asset.localUri = null;
    asset.downloaded = false;
  }
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}
