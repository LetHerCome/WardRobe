import { File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { isImageName, parseBackup, writeBackup, type Backup } from './backupData';
import { dayKey } from './days';
import { clothesFile } from './media';
import { SAMPLES } from './samples';
import type { Data } from './store';
import { readTarHeader, TAR_BLOCK, tarEnd, tarHeader, tarPadding } from './tar';

export const canBackup = true;

/** One file with every picture and every look. Written piece by piece, so size does not matter. */
export async function exportWardrobe(data: Data): Promise<void> {
  const file = new File(Paths.cache, `WardRobe-${dayKey(new Date())}.tar`);
  if (file.exists) file.delete();
  file.create();
  const handle = file.open(FileMode.WriteOnly);
  try {
    const add = async (name: string, bytes: Uint8Array) => {
      await handle.writeBytes(tarHeader(name, bytes.length));
      await handle.writeBytes(bytes);
      const padding = tarPadding(bytes.length);
      if (padding.length) await handle.writeBytes(padding);
    };
    await add('wardrobe.json', new TextEncoder().encode(writeBackup(data)));
    for (const g of Object.values(data.garments)) {
      if (g.image.startsWith('sample:')) continue;
      const picture = clothesFile(g.image);
      if (picture.exists) await add(`clothes/${g.image}`, await picture.bytes());
    }
    await handle.writeBytes(tarEnd());
  } finally {
    handle.close();
  }
  await Sharing.shareAsync(file.uri, { mimeType: 'application/x-tar', UTI: 'public.tar-archive' });
}

/** Null when the person changed their mind. */
export async function importWardrobe(): Promise<Backup | null> {
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return null;
  const handle = picked.result.open(FileMode.ReadOnly);
  let data: Backup | null = null;
  const found = new Set<string>();
  try {
    for (;;) {
      const header = readTarHeader(await handle.readBytes(TAR_BLOCK));
      if (!header) break;
      if (header.size > 60_000_000) throw new Error('Not a WardRobe backup');
      const bytes = header.size ? await handle.readBytes(header.size) : new Uint8Array();
      if (bytes.length < header.size) throw new Error('The backup is incomplete');
      const rest = tarPadding(header.size).length;
      if (rest) await handle.readBytes(rest);
      const image = header.name.replace('clothes/', '');
      if (header.name === 'wardrobe.json') data = parseBackup(new TextDecoder().decode(bytes), (id) => id in SAMPLES);
      else if (header.name.startsWith('clothes/') && isImageName(image) && data) {
        await clothesFile(image).write(bytes);
        found.add(image);
      }
    }
  } finally {
    handle.close();
  }
  if (!data) throw new Error('Not a WardRobe backup');
  // A garment without its picture would show as a hole.
  const whole = Object.fromEntries(Object.entries(data.garments).filter(([, g]) => g.image.startsWith('sample:') || found.has(g.image)));
  return parseBackup(writeBackup({ ...data, garments: whole }), (id) => id in SAMPLES);
}
