import { Hono } from 'hono';
import { createCloudflareAccessMiddleware } from './middleware/cloudflare-access.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import type { ChatProvider } from './ports/chat-provider.js';
import type { RecommendationProvider } from './ports/recommendation-provider.js';
import type { SentimentProvider } from './ports/sentiment-provider.js';
import type { UserRepository } from './ports/user-repository.js';
import { createCatalogRoutes } from './routes/catalog.js';
import { createChatRoutes } from './routes/chat.js';
import { createGenresRoutes } from './routes/genres.js';
import { healthRoutes } from './routes/health.js';
import { createMoviesRoutes } from './routes/movies.js';
import { createRecommendationsMetricsRoutes } from './routes/recommendations-metrics.js';
import { createSentimentRoutes } from './routes/sentiment.js';
import { createStatusRoutes } from './routes/status.js';
import { createUserRoutes } from './routes/user.js';
import type { CacheLike } from './services/edge-cache.js';
import type { TmdbClient } from './services/tmdb-client.js';
import type { AppEnv } from './types/env.js';

export interface AppDependencies {
  fetchFn?: typeof fetch;
  nowFn?: () => number;
  cache?: CacheLike | null;
  recommendationProviderFactory?: (client: TmdbClient) => RecommendationProvider;
  chatProvider?: ChatProvider;
  sentimentProvider?: SentimentProvider;
  userRepository?: UserRepository;
}

export function createApp(deps: AppDependencies = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.onError(errorHandler);
  app.use(
    '/api/*',
    createCloudflareAccessMiddleware({
      fetchFn: deps.fetchFn,
      nowFn: deps.nowFn,
    }),
  );

  app.route('/api/health', healthRoutes);
  app.route('/api/catalog', createCatalogRoutes(deps));
  app.route('/api/genres', createGenresRoutes(deps));
  app.route('/api/movies', createMoviesRoutes(deps));
  app.route('/api/chat', createChatRoutes(deps));
  app.route('/api/recommendations', createRecommendationsMetricsRoutes(deps));
  app.route('/api/sentiment', createSentimentRoutes(deps));
  app.route('/api/status', createStatusRoutes(deps));
  app.route('/api/user', createUserRoutes(deps));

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
