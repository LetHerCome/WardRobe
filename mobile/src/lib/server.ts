import { Platform } from 'react-native';

import { personId } from './premium';

/** The address of `server/`. Without it the app works, but nobody can redraw the photo or tell the weather. */
const BASE = process.env.EXPO_PUBLIC_SERVER?.replace(/\/$/, '');
export const hasServer = !!BASE;

/** What went wrong, in the words the screens use. */
export type Trouble = 'off' | 'offline' | 'busy' | 'quota' | 'refused' | 'nobody' | 'many' | 'cropped' | 'young' | 'unsafe';

export class ServerError extends Error {
  readonly trouble: Trouble;
  constructor(trouble: Trouble) {
    super(trouble);
    this.trouble = trouble;
  }
}

const TROUBLES: Record<string, Trouble> = { off: 'off', quota: 'quota', refused: 'refused' };

type Request = {
  body?: object;
  timeout?: number;
  /** Leaves out the phone's anonymous code, for answers that are the same for everybody. */
  nameless?: boolean;
};

export async function call<T>(path: string, { body, timeout = 20000, nameless }: Request = {}): Promise<T> {
  if (!BASE) throw new ServerError('off');
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);
  let status = 0;
  try {
    const r = await fetch(`${BASE}/v1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { ...(!nameless && { 'x-wardrobe-id': await personId(), 'x-wardrobe-phone': Platform.OS }), ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: stop.signal,
    });
    status = r.status;
    const answer = (await r.json()) as T & { error?: string; problem?: Trouble };
    if (r.ok) return answer;
    throw new ServerError(answer.problem ?? TROUBLES[answer.error ?? ''] ?? 'busy');
  } catch (error) {
    if (error instanceof ServerError) throw error;
    // No answer at all is the connection; a broken one is the server.
    throw new ServerError(status || stop.signal.aborted ? 'busy' : 'offline');
  } finally {
    clearTimeout(timer);
  }
}
