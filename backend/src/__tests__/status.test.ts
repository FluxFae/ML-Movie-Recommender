import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiErrorSchema, StatusResponseSchema } from '@ml-movie/contracts';
import { createApp } from '../app.js';
import type { CacheLike } from '../services/edge-cache.js';

function mlopsEnv(): Record<string, string> {
  return {
    APP_ENV: 'test',
    MLOPS_BASE_URL: 'https://mlops-status.example.test',
    MLOPS_API_KEY: 'app-bearer-token',
    MLOPS_CF_ACCESS_CLIENT_ID: 'access-client-id',
    MLOPS_CF_ACCESS_CLIENT_SECRET: 'access-client-secret',
  };
}

function createMemoryCache(): CacheLike {
  const store = new Map<string, Response>();
  return {
    async match(request: Request) {
      const hit = store.get(request.url);
      return hit ? hit.clone() : undefined;
    },
    async put(request: Request, response: Response) {
      store.set(request.url, response.clone());
    },
  };
}

function makeMlopsStatus() {
  return {
    service: 'ml-movie-mlops',
    version: '0.1.0',
    capabilities: {
      sentiment: { configured: true, proven: true },
      recommendations: { configured: true, proven: false },
      chat: { configured: true, proven: false },
    },
    pending: ['recommendations', 'chat'],
    pins: {
      chat: { source: 'deepseek', model: 'deepseek-flash' },
      rag_index: { generation: 'mmd-v1', alias: 'mmd-prod' },
    },
    freshness: {
      recommender_metrics: { generated_at: '2026-12-04T11:07:01Z', pin_agreement: true },
    },
    live: { rag: { alias: 'mmd-prod', alias_generation: 'mmd-v1', drift: false } },
  };
}

describe('backend BFF monitoring status proxy', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reports mlops unconfigured without calling fetch and still answers 200', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const res = await app.request('http://localhost/api/status', undefined, { APP_ENV: 'test' });

    expect(res.status).toBe(200);
    const parsed = StatusResponseSchema.parse(await res.json());
    expect(parsed.app.service).toBe('ml-movie-bff');
    expect(parsed.app.environment).toBe('test');
    expect(parsed.app.tmdbConfigured).toBe(false);
    expect(parsed.mlops).toEqual({
      configured: false,
      reachable: false,
      status: null,
      error: null,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('proxies GET /v1/status with the bearer and Access service-token headers', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async (input) => {
      expect(String(input)).toBe('https://mlops-status.example.test/v1/status');
      return new Response(JSON.stringify(makeMlopsStatus()), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const res = await app.request('http://localhost/api/status', undefined, {
      ...mlopsEnv(),
      TMDB_READ_TOKEN: 'tmdb-token',
    });

    expect(res.status).toBe(200);
    const parsed = StatusResponseSchema.parse(await res.json());
    expect(parsed.app.tmdbConfigured).toBe(true);
    expect(parsed.mlops.configured).toBe(true);
    expect(parsed.mlops.reachable).toBe(true);
    expect(parsed.mlops.error).toBeNull();
    expect(parsed.mlops.status?.pending).toEqual(['recommendations', 'chat']);
    expect(parsed.mlops.status?.pins).toEqual(makeMlopsStatus().pins);

    const headers = new Headers(fetchSpy.mock.calls[0]?.[1]?.headers);
    expect(headers.get('authorization')).toBe('Bearer app-bearer-token');
    expect(headers.get('cf-access-client-id')).toBe('access-client-id');
    expect(headers.get('cf-access-client-secret')).toBe('access-client-secret');
  });

  it('screens upstream MLOps error detail behind a generic client error when /v1/status fails', async () => {
    const fetchSpy = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            error: { code: 'unauthorized', message: 'a valid bearer token is required' },
          }),
          { status: 401 },
        ),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const res = await app.request('http://localhost/api/status', undefined, mlopsEnv());

    expect(res.status).toBe(200);
    const parsed = StatusResponseSchema.parse(await res.json());
    expect(parsed.mlops).toEqual({
      configured: true,
      reachable: false,
      status: null,
      error: { code: 'mlops_upstream_error', message: 'MLOps status probe failed.' },
    });
    expect(JSON.stringify(parsed.mlops)).not.toContain('bearer');
  });

  it('keeps the transport failure code with a fixed message when the MLOps probe cannot connect', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed for https://internal.example/v1/status');
    });
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const res = await app.request('http://localhost/api/status', undefined, mlopsEnv());

    expect(res.status).toBe(200);
    const parsed = StatusResponseSchema.parse(await res.json());
    expect(parsed.mlops).toEqual({
      configured: true,
      reachable: false,
      status: null,
      error: {
        code: 'mlops_unreachable',
        message: 'MLOps request failed before reaching the service.',
      },
    });
    expect(JSON.stringify(parsed.mlops)).not.toContain('internal.example');
  });

  it('reports mlops_invalid_response without echoing payload details when the upstream status shape is invalid', async () => {
    const fetchSpy = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ service: 'x' }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const res = await app.request('http://localhost/api/status', undefined, mlopsEnv());

    expect(res.status).toBe(200);
    const parsed = StatusResponseSchema.parse(await res.json());
    expect(parsed.mlops.configured).toBe(true);
    expect(parsed.mlops.reachable).toBe(false);
    expect(parsed.mlops.status).toBeNull();
    expect(parsed.mlops.error).toEqual({
      code: 'mlops_invalid_response',
      message: 'MLOps status payload did not match the expected report shape.',
    });
  });

  it('returns a fixed unexpected error message when a non-MlopsError failure escapes the upstream read', async () => {
    const fetchSpy = vi.fn<typeof fetch>(
      async () =>
        ({
          ok: true,
          status: 200,
          text: async () => {
            throw new TypeError('fetch failed for https://internal.example');
          },
        }) as unknown as Response,
    );
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const res = await app.request('http://localhost/api/status', undefined, mlopsEnv());

    expect(res.status).toBe(200);
    const parsed = StatusResponseSchema.parse(await res.json());
    expect(parsed.mlops.reachable).toBe(false);
    expect(parsed.mlops.status).toBeNull();
    expect(parsed.mlops.error).toEqual({
      code: 'mlops_unexpected_error',
      message: 'Unexpected MLOps status failure.',
    });
    expect(JSON.stringify(parsed.mlops)).not.toContain('internal.example');
  });

  it('coalesces concurrent cold-cache requests into a single upstream MLOps probe', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      await gate;
      return new Response(JSON.stringify(makeMlopsStatus()), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const first = app.request('http://localhost/api/status', undefined, mlopsEnv());
    const second = app.request('http://localhost/api/status', undefined, mlopsEnv());
    await new Promise((resolve) => setTimeout(resolve, 0));
    release();
    const [firstRes, secondRes] = await Promise.all([first, second]);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(firstRes.status).toBe(200);
    expect(secondRes.status).toBe(200);
    const firstBody = StatusResponseSchema.parse(await firstRes.json());
    const secondBody = StatusResponseSchema.parse(await secondRes.json());
    expect(firstBody.mlops.status).toEqual(makeMlopsStatus());
    expect(secondBody.mlops.status).toEqual(firstBody.mlops.status);
  });

  it('requires an Access credential for GET /api/status in production without calling MLOps', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const prodRes = await app.request('http://localhost/api/status', undefined, {
      ...mlopsEnv(),
      APP_ENV: 'production',
      CF_ACCESS_TEAM_DOMAIN: 'https://fluxfae.cloudflareaccess.com',
      CF_ACCESS_AUD: 'aud-ml-movie-test-tag',
    });

    expect(prodRes.status).toBe(401);
    expect(ApiErrorSchema.parse(await prodRes.json()).code).toBe('HTTP_401');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rebuilds the app block from each caller bindings while sharing one in-flight probe', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      await gate;
      return new Response(JSON.stringify(makeMlopsStatus()), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const withToken = app.request('http://localhost/api/status', undefined, {
      ...mlopsEnv(),
      APP_ENV: 'staging',
      TMDB_READ_TOKEN: 'tmdb-token',
    });
    const withoutToken = app.request('http://localhost/api/status', undefined, mlopsEnv());
    await new Promise((resolve) => setTimeout(resolve, 0));
    release();
    const [tokenRes, plainRes] = await Promise.all([withToken, withoutToken]);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const tokenBody = StatusResponseSchema.parse(await tokenRes.json());
    const plainBody = StatusResponseSchema.parse(await plainRes.json());
    expect(tokenBody.app).toEqual({
      service: 'ml-movie-bff',
      version: '0.1.0',
      environment: 'staging',
      tmdbConfigured: true,
    });
    expect(plainBody.app).toEqual({
      service: 'ml-movie-bff',
      version: '0.1.0',
      environment: 'test',
      tmdbConfigured: false,
    });
  });

  it('serves the cached status for a repeat request within the TTL', async () => {
    const fetchSpy = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify(makeMlopsStatus()), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp({ cache: createMemoryCache() });

    const first = await app.request('http://localhost/api/status', undefined, mlopsEnv());
    const second = await app.request('http://localhost/api/status', undefined, mlopsEnv());

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.headers.get('x-cache')).toBe('HIT');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
