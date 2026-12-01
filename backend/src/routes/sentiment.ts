import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { SentimentAnalyzeRequestSchema, SentimentAnalyzeResponseSchema } from '@ml-movie/contracts';
import { createStubSentimentAdapter } from '../adapters/stub-sentiment-adapter.js';
import type { SentimentProvider } from '../ports/sentiment-provider.js';
import type { AppEnv } from '../types/env.js';

export interface SentimentRouteDeps {
  sentimentProvider?: SentimentProvider;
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
    const provider = deps.sentimentProvider ?? createStubSentimentAdapter();
    const analysis = await provider.analyze(input);
    const payload = SentimentAnalyzeResponseSchema.parse(analysis);

    return c.json(payload, 200);
  });

  return routes;
}
