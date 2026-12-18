import { isExtensionId } from '@/lib/extension-lookup';
import { configuredStore } from '@/lib/extension-lookup-store';
import { StoreUnavailableError, lookupExtension } from '@/lib/extension-lookup-server';

// Resolves one extension ID to a name. It is a GET with the ID in the URL on purpose: the
// answer never depends on who asks, so Vercel's CDN keeps it and serves every later user
// from that copy without running the function. When Upstash Redis is connected, every ID is
// also kept there, so an extension is asked of the stores once for everyone, across regions
// and after the CDN copy expires.
//
// The route receives an extension ID and nothing else. No history, URLs or file names.

export const runtime = 'nodejs';

const DAY = 60 * 60 * 24;
const FOUND_TTL = 30 * DAY;
const MISSING_TTL = DAY;

function cacheControl(ttl: number) {
  return `public, max-age=3600, s-maxage=${ttl}, stale-while-revalidate=${ttl}`;
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id')?.trim().toLowerCase() ?? '';
  if (!isExtensionId(id)) {
    return Response.json({ error: 'Send a 32 letter extension ID (a to p).' }, { status: 400 });
  }
  try {
    const store = configuredStore();
    // A cache that is down must never break a lookup: fall through to the stores.
    let info = (await store?.get(id).catch(() => null)) ?? null;
    if (!info) {
      info = await lookupExtension(id);
      await store?.set(info, info.found ? FOUND_TTL : MISSING_TTL).catch(() => {});
    }
    return Response.json(info, { headers: { 'cache-control': cacheControl(info.found ? FOUND_TTL : MISSING_TTL) } });
  } catch (error) {
    const message = error instanceof StoreUnavailableError ? error.message : 'Lookup failed';
    return Response.json({ error: message }, { status: 502, headers: { 'cache-control': 'no-store' } });
  }
}
