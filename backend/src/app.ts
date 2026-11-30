import { Hono } from 'hono';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createCatalogRoutes } from './routes/catalog.js';
import { createGenresRoutes } from './routes/genres.js';
import { healthRoutes } from './routes/health.js';
import type { CacheLike } from './services/edge-cache.js';
import type { AppEnv } from './types/env.js';

export interface AppDependencies {
  fetchFn?: typeof fetch;
  cache?: CacheLike | null;
}

export function createApp(deps: AppDependencies = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.onError(errorHandler);

  app.route('/api/health', healthRoutes);
  app.route('/api/catalog', createCatalogRoutes(deps));
  app.route('/api/genres', createGenresRoutes(deps));

  app.all('/api/*', notFoundHandler);
  app.all('/api', notFoundHandler);

  app.get('*', async (c) => {
    if (c.env.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }

    return c.json(
      {
        error: 'Frontend assets binding is unavailable in this environment.',
        code: 'ASSETS_UNAVAILABLE',
      },
      503,
    );
  });

  app.notFound(notFoundHandler);

  return app;
}
