import { Hono } from 'hono';
import { z } from 'zod';
import { CatalogResponseSchema } from '@ml-movie/contracts';
import {
  CACHE_TTL_CATALOG_SECONDS,
  getDefaultEdgeCache,
  getExecutionWaitUntil,
  withEdgeCache,
  type CacheLike,
} from '../services/edge-cache.js';
import { createTmdbClient } from '../services/tmdb-client.js';
import type { AppEnv } from '../types/env.js';

const CatalogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export interface CatalogRouteDeps {
  fetchFn?: typeof fetch;
  cache?: CacheLike | null;
}

export function createCatalogRoutes(deps: CatalogRouteDeps = {}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get('/', async (c) => {
    const { page } = CatalogQuerySchema.parse({
      page: c.req.query('page'),
    });

    const cache = deps.cache !== undefined ? deps.cache : getDefaultEdgeCache();
    const client = createTmdbClient(c.env.TMDB_READ_TOKEN, deps.fetchFn);

    const { data, cacheStatus } = await withEdgeCache({
      cache,
      cacheKeyUrl: `https://cache.ml-movie.internal/api/catalog?page=${page}`,
      ttlSeconds: CACHE_TTL_CATALOG_SECONDS,
      fetcher: () => client.fetchCatalogPage(page),
      toCachedValue: (fresh) => ({ ...fresh, source: 'cache' as const }),
      waitUntil: getExecutionWaitUntil(c),
    });

    const payload = CatalogResponseSchema.parse(data);
    c.header('X-Cache', cacheStatus);
    c.header('Cache-Control', 'public, max-age=300');
    return c.json(payload, 200);
  });

  return routes;
}
