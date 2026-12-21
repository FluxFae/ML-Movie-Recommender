import { Hono } from 'hono';
import { ApiErrorSchema, RecommendationsMetricsResponseSchema } from '@ml-movie/contracts';
import { loadRecommenderMetrics } from '../adapters/mlops-recommender-metrics.js';
import { createMlopsClient } from '../services/mlops-client.js';
import { readMlopsConfig } from '../services/mlops-config.js';
import type { AppEnv } from '../types/env.js';

export interface RecommendationsMetricsRouteDeps {
  fetchFn?: typeof fetch;
}

const METRICS_UNAVAILABLE_BODY = {
  error: 'MLOps recommender metrics are not available.',
  code: 'metrics_unavailable',
};

export function createRecommendationsMetricsRoutes(
  deps: RecommendationsMetricsRouteDeps = {},
): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get('/metrics', async (c) => {
    const config = readMlopsConfig(c.env);
    if (!config) {
      return c.json(ApiErrorSchema.parse(METRICS_UNAVAILABLE_BODY), 404);
    }

    const client = createMlopsClient(config, deps.fetchFn);
    const metrics = await loadRecommenderMetrics(client);
    if (!metrics) {
      return c.json(ApiErrorSchema.parse(METRICS_UNAVAILABLE_BODY), 404);
    }

    const payload = RecommendationsMetricsResponseSchema.parse(metrics);
    return c.json(payload, 200);
  });

  return routes;
}
