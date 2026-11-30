import { Hono } from 'hono';
import { HealthResponseSchema } from '@ml-movie/contracts';
import type { AppEnv } from '../types/env.js';

export const healthRoutes = new Hono<AppEnv>();

healthRoutes.get('/', (c) => {
  const payload = HealthResponseSchema.parse({
    status: 'ok',
    service: 'ml-movie-bff',
    version: '0.1.0',
    environment: c.env.APP_ENV ?? 'development',
    tmdbConfigured: Boolean(c.env.TMDB_READ_TOKEN?.trim()),
    timestamp: new Date().toISOString(),
  });

  return c.json(payload, 200);
});
