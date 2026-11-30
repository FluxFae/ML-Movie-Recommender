import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ZodError } from 'zod';
import { ApiErrorSchema } from '@ml-movie/contracts';
import type { AppEnv } from '../types/env.js';

export function errorHandler(err: Error, c: Context<AppEnv>): Response {
  if (err instanceof HTTPException) {
    const body = ApiErrorSchema.parse({
      error: err.message,
      code: `HTTP_${err.status}`,
    });
    return c.json(body, err.status);
  }

  if (err instanceof ZodError) {
    const body = ApiErrorSchema.parse({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.flatten(),
    });
    return c.json(body, 400 as ContentfulStatusCode);
  }

  const body = ApiErrorSchema.parse({
    error: 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
  return c.json(body, 500 as ContentfulStatusCode);
}

export function notFoundHandler(c: Context<AppEnv>): Response {
  const body = ApiErrorSchema.parse({
    error: `Route not found: ${c.req.method} ${c.req.path}`,
    code: 'NOT_FOUND',
  });
  return c.json(body, 404);
}
