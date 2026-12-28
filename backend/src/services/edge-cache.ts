import type { Context } from 'hono';
import type { AppEnv } from '../types/env.js';

export const CACHE_TTL_CATALOG_SECONDS = 3600;
export const CACHE_TTL_GENRES_SECONDS = 86400;
export const CACHE_TTL_MOVIE_DETAIL_SECONDS = 21600;
export const CACHE_TTL_RECOMMENDATIONS_SECONDS = 7200;
export const CACHE_TTL_STATUS_SECONDS = 20;

export interface CacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

export interface EdgeCacheOptions<T> {
  cache: CacheLike | null;
  cacheKeyUrl: string;
  ttlSeconds: number;
  fetcher: () => Promise<T>;
  toCachedValue?: (fresh: T) => T;
  shouldCache?: (fresh: T) => boolean;
  waitUntil?: (promise: Promise<unknown>) => void;
}

export interface EdgeCacheResult<T> {
  data: T;
  cacheStatus: 'HIT' | 'MISS';
}

export function getDefaultEdgeCache(): CacheLike | null {
  if (typeof caches === 'undefined') {
    return null;
  }
  const storage = caches as CacheStorage & { default?: CacheLike };
  return storage.default ?? null;
}

export function getExecutionWaitUntil(
  c: Context<AppEnv>,
): ((promise: Promise<unknown>) => void) | undefined {
  try {
    const ctx = c.executionCtx;
    return (promise) => ctx.waitUntil(promise);
  } catch {
    return undefined;
  }
}

export async function withEdgeCache<T>(options: EdgeCacheOptions<T>): Promise<EdgeCacheResult<T>> {
  const { cache, cacheKeyUrl, ttlSeconds, fetcher, toCachedValue, shouldCache, waitUntil } =
    options;
  const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });

  if (cache) {
    const cachedResponse = await cache.match(cacheKey);
    if (cachedResponse) {
      const data = (await cachedResponse.json()) as T;
      return { data, cacheStatus: 'HIT' };
    }
  }

  const fresh = await fetcher();

  if (cache && (!shouldCache || shouldCache(fresh))) {
    const payloadToCache = toCachedValue ? toCachedValue(fresh) : fresh;
    const responseToCache = new Response(JSON.stringify(payloadToCache), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${ttlSeconds}`,
      },
    });
    const putPromise = cache.put(cacheKey, responseToCache);
    if (waitUntil) {
      waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }

  return { data: fresh, cacheStatus: 'MISS' };
}
