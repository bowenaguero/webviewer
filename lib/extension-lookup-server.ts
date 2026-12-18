import {
  type ExtensionInfo,
  STORES,
  type StoreConfig,
  extensionNameFromHtml,
  notFound,
} from './extension-lookup';

export class StoreUnavailableError extends Error {}

type Fetcher = typeof fetch;

const TIMEOUT_MS = 8000;

async function lookupInStore(
  id: string,
  config: StoreConfig,
  fetcher: Fetcher,
  now: number,
): Promise<ExtensionInfo | null> {
  const url = config.url + id;
  const response = await fetcher(url, {
    redirect: 'follow',
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; Backtrack extension lookup)', 'accept-language': 'en-US,en;q=0.9' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // A 404 is the store saying "no such extension". Anything else that is not OK means we
  // could not ask, which must not be remembered as "not found".
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) throw new StoreUnavailableError(`${config.store} answered ${response.status}`);
  const name = extensionNameFromHtml(await response.text(), config);
  return name ? { id, found: true, name, store: config.store, url, checkedAt: now } : null;
}

// Asks both stores. Chrome wins when an ID is listed in both. When one store cannot be
// reached and the other has no match, the answer is unknown and the error is thrown, so
// the route does not cache it.
export async function lookupExtension(
  id: string,
  fetcher: Fetcher = fetch,
  now = Date.now(),
): Promise<ExtensionInfo> {
  const settled = await Promise.allSettled(STORES.map((config) => lookupInStore(id, config, fetcher, now)));
  for (const result of settled) {
    if (result.status === 'fulfilled' && result.value) return result.value;
  }
  const failed = settled.find((result) => result.status === 'rejected');
  if (failed) throw new StoreUnavailableError((failed as PromiseRejectedResult).reason?.message ?? 'Store unreachable');
  return notFound(id, now);
}
