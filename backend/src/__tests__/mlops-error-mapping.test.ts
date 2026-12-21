import { describe, expect, it } from 'vitest';
import { ApiErrorSchema } from '@ml-movie/contracts';
import { createApp } from '../app.js';
import { MlopsError } from '../services/mlops-client.js';

const BASE_ENV: Record<string, string> = { APP_ENV: 'test' };

function mlopsEnv(): Record<string, string> {
  return {
    ...BASE_ENV,
    MLOPS_BASE_URL: 'https://mlops-errors.example.test',
    MLOPS_API_KEY: 'app-bearer-token',
    MLOPS_CF_ACCESS_CLIENT_ID: 'access-client-id',
    MLOPS_CF_ACCESS_CLIENT_SECRET: 'access-client-secret',
  };
}

async function postChat(app: ReturnType<typeof createApp>, env: Record<string, string>) {
  const res = await app.request(
    'http://localhost/api/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Tell me about Inception.' }] }),
    },
    env,
  );
  return { res, json: (await res.json()) as Record<string, unknown> };
}

describe('MLOps error degradation through the HTTP error handler', () => {
  it('maps a transient upstream 503 chat failure to a 503 ApiError with the upstream code and message', async () => {
    const fetchFn = (async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 'generation_unavailable',
            message: 'The generator is temporarily unavailable.',
          },
        }),
        { status: 503 },
      )) as typeof fetch;
    const app = createApp({ fetchFn });

    const { res, json } = await postChat(app, mlopsEnv());

    expect(res.status).toBe(503);
    const parsed = ApiErrorSchema.parse(json);
    expect(parsed).toEqual({
      error: 'The generator is temporarily unavailable.',
      code: 'generation_unavailable',
    });
  });

  it('maps an upstream 401 envelope to 502 with the upstream code and message', async () => {
    const fetchFn = (async () =>
      new Response(
        JSON.stringify({
          error: { code: 'unauthorized', message: 'Missing or invalid bearer token.' },
        }),
        { status: 401 },
      )) as typeof fetch;
    const app = createApp({ fetchFn });

    const { res, json } = await postChat(app, mlopsEnv());

    expect(res.status).toBe(502);
    const parsed = ApiErrorSchema.parse(json);
    expect(parsed).toEqual({
      error: 'Missing or invalid bearer token.',
      code: 'unauthorized',
    });
  });

  it('maps a transport timeout to 504 MLOPS_TIMEOUT', async () => {
    const app = createApp({
      chatProvider: {
        async reply() {
          throw new MlopsError(
            'mlops_timeout',
            'MLOps request POST /v1/chat timed out after 10000 ms.',
            0,
          );
        },
      },
    });

    const { res, json } = await postChat(app, BASE_ENV);

    expect(res.status).toBe(504);
    const parsed = ApiErrorSchema.parse(json);
    expect(parsed.code).toBe('MLOPS_TIMEOUT');
    expect(parsed.error).toContain('timed out');
  });

  it('maps an unreachable transport failure to 503 MLOPS_UNREACHABLE', async () => {
    const fetchFn = (async () => {
      throw new Error('connect ECONNREFUSED');
    }) as typeof fetch;
    const app = createApp({ fetchFn });

    const { res, json } = await postChat(app, mlopsEnv());

    expect(res.status).toBe(503);
    const parsed = ApiErrorSchema.parse(json);
    expect(parsed.code).toBe('MLOPS_UNREACHABLE');
    expect(parsed.error).toContain('MLOps request failed');
  });

  it('maps an invalid upstream payload to 502 MLOPS_INVALID_RESPONSE', async () => {
    const fetchFn = (async () =>
      new Response(JSON.stringify({ reply: 'partial' }), { status: 200 })) as typeof fetch;
    const app = createApp({ fetchFn });

    const { res, json } = await postChat(app, mlopsEnv());

    expect(res.status).toBe(502);
    const parsed = ApiErrorSchema.parse(json);
    expect(parsed.code).toBe('MLOPS_INVALID_RESPONSE');
  });

  it('keeps the existing validation, HTTPException and not-found behavior', async () => {
    const app = createApp({ fetchFn: (async () => new Response('{}')) as typeof fetch });

    const validationRes = await app.request(
      'http://localhost/api/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [] }),
      },
      BASE_ENV,
    );
    expect(validationRes.status).toBe(400);
    expect(ApiErrorSchema.parse(await validationRes.json()).code).toBe('VALIDATION_ERROR');

    const malformedRes = await app.request(
      'http://localhost/api/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      },
      BASE_ENV,
    );
    expect(malformedRes.status).toBe(400);
    expect(ApiErrorSchema.parse(await malformedRes.json()).code).toBe('HTTP_400');

    const notFoundRes = await app.request('http://localhost/api/missing', undefined, BASE_ENV);
    expect(notFoundRes.status).toBe(404);
    expect(ApiErrorSchema.parse(await notFoundRes.json()).code).toBe('NOT_FOUND');
  });
});
