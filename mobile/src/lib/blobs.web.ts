/** Pictures kept by the browser. Names look like `wardrobe-blob:<name>`. */
const urls = new Map<string, string>();

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('wardrobe', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('blobs');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(base.transaction('blobs', mode).objectStore('blobs'));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    base.close();
  }
}

export async function putBlob(name: string, blob: Blob): Promise<void> {
  const old = urls.get(name);
  if (old) URL.revokeObjectURL(old);
  // The address works at once, even where the browser refuses to store anything.
  urls.set(name, URL.createObjectURL(blob));
  await run('readwrite', (s) => s.put(blob, name)).catch(() => undefined);
}

/** An address the page can show. */
export async function getBlob(name: string): Promise<string> {
  const known = urls.get(name);
  if (known) return known;
  const blob = await run<Blob | undefined>('readonly', (s) => s.get(name));
  if (!blob) throw new Error(`Missing picture ${name}`);
  const url = URL.createObjectURL(blob);
  urls.set(name, url);
  return url;
}

export async function deleteBlob(name: string): Promise<void> {
  const url = urls.get(name);
  if (url) URL.revokeObjectURL(url);
  urls.delete(name);
  await run('readwrite', (s) => s.delete(name)).catch(() => undefined);
}

export const blobUrl = (name: string) => urls.get(name);

export async function preloadBlobs(names: string[]): Promise<void> {
  await Promise.all(names.map((n) => getBlob(n).catch(() => undefined)));
}
