import db from './db';
import { type ExtensionInfo, isExtensionId } from './extension-lookup';

const DAY = 24 * 60 * 60 * 1000;
const FOUND_FRESH_MS = 30 * DAY;
const MISSING_FRESH_MS = DAY;

export function isFresh(info: ExtensionInfo, now = Date.now()) {
  return now - info.checkedAt < (info.found ? FOUND_FRESH_MS : MISSING_FRESH_MS);
}

export async function cachedExtension(id: string): Promise<ExtensionInfo | null> {
  try {
    const info = await db.extensions.get(id);
    return info && isFresh(info) ? info : null;
  } catch {
    return null;
  }
}

// Reads the browser's own copy first, then asks the server, which asks the stores. The
// request carries the ID in the URL and nothing else.
export async function resolveExtension(id: string, fetcher: typeof fetch = fetch): Promise<ExtensionInfo> {
  const key = id.trim().toLowerCase();
  if (!isExtensionId(key)) throw new Error('Not an extension ID');
  const cached = await cachedExtension(key);
  if (cached) return cached;
  const response = await fetcher(`/api/extension-lookup?id=${key}`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(response.status === 502 ? 'The extension stores could not be reached' : 'Lookup failed');
  const info = (await response.json()) as ExtensionInfo;
  try {
    await db.extensions.put(info);
  } catch {
    // Private windows can refuse IndexedDB. The answer is still good for this view.
  }
  return info;
}
