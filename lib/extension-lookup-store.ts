import type { ExtensionInfo } from './extension-lookup';

// The shared cache behind the lookup route: one record per extension ID, so an extension
// is asked of the stores once for everyone. It speaks Upstash Redis over its REST API, which
// is what Vercel's Upstash integration provides (free tier). Without those variables there
// is no store and the route still works, backed by Vercel's CDN cache alone.

export interface ExtensionStore {
  get(id: string): Promise<ExtensionInfo | null>;
  set(info: ExtensionInfo, ttlSeconds: number): Promise<void>;
}

const PREFIX = 'extension-lookup:v1:';
const TIMEOUT_MS = 2000;

export function redisStore(url: string, token: string, fetcher: typeof fetch = fetch): ExtensionStore {
  const run = async (command: (string | number)[]) => {
    const response = await fetcher(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Cache answered ${response.status}`);
    return ((await response.json()) as { result: unknown }).result;
  };
  return {
    async get(id) {
      const raw = await run(['GET', PREFIX + id]);
      return typeof raw === 'string' ? (JSON.parse(raw) as ExtensionInfo) : null;
    },
    async set(info, ttlSeconds) {
      await run(['SET', PREFIX + info.id, JSON.stringify(info), 'EX', ttlSeconds]);
    },
  };
}

export function configuredStore(env: Record<string, string | undefined> = process.env): ExtensionStore | null {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  return url && token ? redisStore(url, token) : null;
}
