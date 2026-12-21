import { Hono } from 'hono';
import { z } from 'zod';
import { MovieDetailSchema, RecommendationsResponseSchema } from '@ml-movie/contracts';
import { createMlopsRecommendationAdapter } from '../adapters/mlops-recommendation-adapter.js';
import { createTmdbRecommendationAdapter } from '../adapters/tmdb-recommendation-adapter.js';
import type { RecommendationProvider } from '../ports/recommendation-provider.js';
import {
  CACHE_TTL_MOVIE_DETAIL_SECONDS,
  CACHE_TTL_RECOMMENDATIONS_SECONDS,
  getDefaultEdgeCache,
  getExecutionWaitUntil,
  withEdgeCache,
  type CacheLike,
} from '../services/edge-cache.js';
import { createMlopsClient } from '../services/mlops-client.js';
import { readMlopsConfig } from '../services/mlops-config.js';
import { createTmdbClient, type TmdbClient } from '../services/tmdb-client.js';
import type { AppEnv, WorkerBindings } from '../types/env.js';

const MovieIdParamSchema = z.coerce.number().int().positive();

export interface MoviesRouteDeps {
  fetchFn?: typeof fetch;
  cache?: CacheLike | null;
  recommendationProviderFactory?: (client: TmdbClient) => RecommendationProvider;
}

function resolveRecommendationProvider(
  env: WorkerBindings,
  client: TmdbClient,
  fetchFn?: typeof fetch,
): RecommendationProvider {
  const config = readMlopsConfig(env);
  if (config) {
    const tmdbFallback = createTmdbRecommendationAdapter(client, 10);
    return createMlopsRecommendationAdapter(createMlopsClient(config, fetchFn), client, {
      fallback: tmdbFallback,
    });
  }
  return createTmdbRecommendationAdapter(client, 10);
}

export function createMoviesRoutes(deps: MoviesRouteDeps = {}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get('/:id', async (c) => {
    const movieId = MovieIdParamSchema.parse(c.req.param('id'));
    const cache = deps.cache !== undefined ? deps.cache : getDefaultEdgeCache();
    const client = createTmdbClient(c.env.TMDB_READ_TOKEN, deps.fetchFn);

    const { data, cacheStatus } = await withEdgeCache({
      cache,
      cacheKeyUrl: `https://cache.ml-movie.internal/api/movies/${movieId}`,
      ttlSeconds: CACHE_TTL_MOVIE_DETAIL_SECONDS,
      fetcher: () => client.fetchMovieDetail(movieId),
      waitUntil: getExecutionWaitUntil(c),
    });

    const payload = MovieDetailSchema.parse(data);
    c.header('X-Cache', cacheStatus);
    c.header('Cache-Control', 'public, max-age=600');
    return c.json(payload, 200);
  });

  routes.get('/:id/recommendations', async (c) => {
    const movieId = MovieIdParamSchema.parse(c.req.param('id'));
    const cache = deps.cache !== undefined ? deps.cache : getDefaultEdgeCache();
    const client = createTmdbClient(c.env.TMDB_READ_TOKEN, deps.fetchFn);
    const mlopsConfigured = readMlopsConfig(c.env) !== null;
    const provider = deps.recommendationProviderFactory
      ? deps.recommendationProviderFactory(client)
      : resolveRecommendationProvider(c.env, client, deps.fetchFn);
    const cacheMode = deps.recommendationProviderFactory
      ? 'custom'
      : mlopsConfigured
        ? 'mlops'
        : 'tmdb';

    const { data, cacheStatus } = await withEdgeCache({
      cache,
      cacheKeyUrl: `https://cache.ml-movie.internal/api/movies/${movieId}/recommendations?provider=${cacheMode}`,
      ttlSeconds: CACHE_TTL_RECOMMENDATIONS_SECONDS,
      fetcher: () => provider.getRecommendations(movieId),
      // While MLOps is live, a TMDB answer is the fallback (cascade `none` or upstream failure):
      // never pin it in the edge cache, so recovery and the first ML answer are immediate.
      shouldCache: (fresh) => !(mlopsConfigured && fresh.provider === 'tmdb'),
      waitUntil: getExecutionWaitUntil(c),
    });

    const payload = RecommendationsResponseSchema.parse(data);
    c.header('X-Cache', cacheStatus);
    c.header('Cache-Control', 'public, max-age=600');
    return c.json(payload, 200);
  });

  return routes;
}
