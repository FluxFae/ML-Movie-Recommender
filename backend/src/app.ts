import { Hono } from 'hono';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { healthRoutes } from './routes/health.js';
import type { AppEnv } from './types/env.js';

export function createApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.onError(errorHandler);

  app.route('/api/health', healthRoutes);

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
