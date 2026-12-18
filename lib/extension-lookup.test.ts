import { describe, expect, it, vi } from 'vitest';
import { STORES, extensionNameFromHtml, isExtensionId, parseExtensionIds } from './extension-lookup';
import { StoreUnavailableError, lookupExtension } from './extension-lookup-server';
import { GET } from '../app/api/extension-lookup/route';

const ID = 'gbmgphmejlcoihgedabhgjdkcahacjlj';
const page = (title: string, status = 200) => new Response(`<html><head><title>${title}</title></head></html>`, { status });
const stores = (chrome: () => Response | Promise<Response>, edge: () => Response | Promise<Response>) =>
  vi.fn(async (url: string | URL | Request) => (String(url).includes('chromewebstore') ? chrome() : edge())) as unknown as typeof fetch;

describe('extension ids', () => {
  it('accepts only 32 letters a to p', () => {
    expect(isExtensionId(ID)).toBe(true);
    expect(isExtensionId(ID.toUpperCase())).toBe(false);
    expect(isExtensionId(ID + 'a')).toBe(false);
    expect(isExtensionId('z'.repeat(32))).toBe(false);
  });

  it('pulls distinct ids out of pasted text, capped', () => {
    const other = 'a'.repeat(32);
    expect(parseExtensionIds(`${ID}, junk\n${other} ${ID}`)).toEqual([ID, other]);
    expect(parseExtensionIds(`${ID} ${other}`, 1)).toEqual([ID]);
  });
});

describe('store titles', () => {
  const [chrome, edge] = STORES;
  it('takes the name before the store suffix and decodes entities', () => {
    expect(extensionNameFromHtml('<title>Tom &amp; Jerry&#39;s - Chrome Web Store</title>', chrome)).toBe("Tom & Jerry's");
  });
  it('treats the store own title as not found', () => {
    expect(extensionNameFromHtml('<title>Chrome Web Store</title>', chrome)).toBeNull();
    expect(extensionNameFromHtml('<title>Microsoft Edge Addons</title>', edge)).toBeNull();
    expect(extensionNameFromHtml('<p>no title</p>', edge)).toBeNull();
  });
});

describe('lookupExtension', () => {
  it('prefers Chrome and falls back to Edge', async () => {
    const both = await lookupExtension(ID, stores(() => page('Dark Mode - Chrome Web Store'), () => page('Dark Mode Edge - Microsoft Edge Addons')), 5);
    expect(both).toMatchObject({ found: true, name: 'Dark Mode', store: 'Chrome', checkedAt: 5 });
    const edgeOnly = await lookupExtension(ID, stores(() => page('Chrome Web Store'), () => page('Edge Only - Microsoft Edge Addons')));
    expect(edgeOnly).toMatchObject({ found: true, name: 'Edge Only', store: 'Edge' });
  });

  it('reports not found when both stores say so', async () => {
    const info = await lookupExtension(ID, stores(() => page('x', 404), () => page('Microsoft Edge Addons')));
    expect(info.found).toBe(false);
  });

  it('throws, rather than answer not found, when a store cannot be asked', async () => {
    await expect(lookupExtension(ID, stores(() => page('x', 500), () => page('x', 404)))).rejects.toBeInstanceOf(StoreUnavailableError);
    await expect(lookupExtension(ID, stores(() => Promise.reject(new Error('timeout')), () => page('x', 404)))).rejects.toThrow('timeout');
  });
});

describe('GET /api/extension-lookup', () => {
  it('rejects anything but an extension id before any fetch', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');
    const response = await GET(new Request('http://x/api/extension-lookup?id=../../etc/passwd'));
    expect(response.status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('lets the CDN keep an answer and never keeps an error', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      stores(() => page('Dark Mode - Chrome Web Store'), () => page('x', 404)),
    );
    const ok = await GET(new Request(`http://x/api/extension-lookup?id=${ID}`));
    expect(ok.headers.get('cache-control')).toContain('s-maxage=2592000');
    expect((await ok.json()).name).toBe('Dark Mode');
    spy.mockImplementation(stores(() => page('x', 503), () => page('x', 404)));
    const bad = await GET(new Request(`http://x/api/extension-lookup?id=${ID}`));
    expect(bad.status).toBe(502);
    expect(bad.headers.get('cache-control')).toBe('no-store');
    spy.mockRestore();
  });
});

describe('shared store', () => {
  it('reads and writes one key per id through the Redis REST api', async () => {
    const { redisStore, configuredStore } = await import('./extension-lookup-store');
    const calls: unknown[] = [];
    const fake = (async (_u: unknown, init: RequestInit) => {
      const command = JSON.parse(String(init.body));
      calls.push(command);
      return Response.json({ result: command[0] === 'GET' ? JSON.stringify({ id: ID, found: true, name: 'A', store: 'Chrome', url: '', checkedAt: 1 }) : 'OK' });
    }) as unknown as typeof fetch;
    const store = redisStore('https://r.example', 'tok', fake);
    expect((await store.get(ID))?.name).toBe('A');
    await store.set({ id: ID, found: false, name: '', store: null, url: '', checkedAt: 2 }, 60);
    expect(calls[1]).toEqual(['SET', `extension-lookup:v1:${ID}`, expect.any(String), 'EX', 60]);
    expect(configuredStore({})).toBeNull();
    expect(configuredStore({ KV_REST_API_URL: 'u', KV_REST_API_TOKEN: 't' })).not.toBeNull();
  });
});
