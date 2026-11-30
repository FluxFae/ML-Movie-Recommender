import { Hono } from 'hono';
import { GenresResponseSchema } from '@ml-movie/contracts';
import {
  CACHE_TTL_GENRES_SECONDS,
  getDefaultEdgeCache,
  getExecutionWaitUntil,
  withEdgeCache,
  type CacheLike,
} from '../services/edge-cache.js';
import { createTmdbClient } from '../services/tmdb-client.js';
import type { AppEnv } from '../types/env.js';

export interface GenresRouteDeps {
  fetchFn?: typeof fetch;
  cache?: CacheLike | null;
}

export function createGenresRoutes(deps: GenresRouteDeps = {}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get('/', async (c) => {
    const cache = deps.cache !== undefined ? deps.cache : getDefaultEdgeCache();
    const client = createTmdbClient(c.env.TMDB_READ_TOKEN, deps.fetchFn);

    const { data, cacheStatus } = await withEdgeCache({
      cache,
      cacheKeyUrl: 'https://cache.ml-movie.internal/api/genres',
      ttlSeconds: CACHE_TTL_GENRES_SECONDS,
      fetcher: () => client.fetchGenres(),
      toCachedValue: (fresh) => ({ ...fresh, source: 'cache' as const }),
      waitUntil: getExecutionWaitUntil(c),
    });

    const payload = GenresResponseSchema.parse(data);
    c.header('X-Cache', cacheStatus);
    c.header('Cache-Control', 'public, max-age=3600');
    return c.json(payload, 200);
  });

  return routes;
}
