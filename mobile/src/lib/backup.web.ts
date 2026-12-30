import type { Backup } from './backupData';
import type { Data } from './store';

export const canBackup = false;
export async function exportWardrobe(_data: Data): Promise<void> {}
export async function importWardrobe(): Promise<Backup | null> {
  return null;
}
