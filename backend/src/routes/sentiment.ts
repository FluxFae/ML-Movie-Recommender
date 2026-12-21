import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { SentimentAnalyzeRequestSchema, SentimentAnalyzeResponseSchema } from '@ml-movie/contracts';
import { createMlopsSentimentAdapter } from '../adapters/mlops-sentiment-adapter.js';
import { createStubSentimentAdapter } from '../adapters/stub-sentiment-adapter.js';
import type { SentimentProvider } from '../ports/sentiment-provider.js';
import { createMlopsClient } from '../services/mlops-client.js';
import { readMlopsConfig } from '../services/mlops-config.js';
import type { AppEnv, WorkerBindings } from '../types/env.js';

export interface SentimentRouteDeps {
  fetchFn?: typeof fetch;
  sentimentProvider?: SentimentProvider;
}

function resolveSentimentProvider(env: WorkerBindings, fetchFn?: typeof fetch): SentimentProvider {
  const config = readMlopsConfig(env);
  if (config) {
    return createMlopsSentimentAdapter(createMlopsClient(config, fetchFn));
  }
  return createStubSentimentAdapter();
}

export function createSentimentRoutes(deps: SentimentRouteDeps = {}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.post('/analyze', async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      throw new HTTPException(400, {
        message: 'Invalid JSON request body.',
      });
    }

    const input = SentimentAnalyzeRequestSchema.parse(rawBody);
    const provider = deps.sentimentProvider ?? resolveSentimentProvider(c.env, deps.fetchFn);
    const analysis = await provider.analyze(input);
    const payload = SentimentAnalyzeResponseSchema.parse(analysis);

    return c.json(payload, 200);
  });

  return routes;
}
