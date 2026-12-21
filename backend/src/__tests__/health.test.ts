import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiErrorSchema, HealthResponseSchema } from '@ml-movie/contracts';
import { createApp } from '../app.js';

function mlopsEnv(): Record<string, string> {
  return {
    APP_ENV: 'test',
    MLOPS_BASE_URL: 'https://mlops-health.example.test',
    MLOPS_API_KEY: 'app-bearer-token',
    MLOPS_CF_ACCESS_CLIENT_ID: 'access-client-id',
    MLOPS_CF_ACCESS_CLIENT_SECRET: 'access-client-secret',
  };
}

describe('backend BFF health and error handling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns 200 and tmdbConfigured=false when TMDB_READ_TOKEN is absent', async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp();
    const res = await app.request('http://localhost/api/health', undefined, {
      APP_ENV: 'test',
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    const parsed = HealthResponseSchema.parse(json);

    expect(parsed.status).toBe('ok');
    expect(parsed.environment).toBe('test');
    expect(parsed.tmdbConfigured).toBe(false);
    expect(parsed.mlops).toEqual({ configured: false });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reports mlops ready when the configured service answers /ready 200', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async (input) => {
      expect(String(input)).toBe('https://mlops-health.example.test/ready');
      return new Response(JSON.stringify({ status: 'ready', pending: [] }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp();
    const res = await app.request('http://localhost/api/health', undefined, mlopsEnv());

    expect(res.status).toBe(200);
    const parsed = HealthResponseSchema.parse(await res.json());
    expect(parsed.mlops).toEqual({ configured: true, ready: true, pending: [] });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const init = fetchSpy.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer app-bearer-token');
    expect(new Headers(init?.headers).get('cf-access-client-id')).toBe('access-client-id');
  });

  it('reports mlops not ready with pending components when /ready answers 503', async () => {
    const fetchSpy = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ status: 'not_ready', pending: ['generator', 'embedding'] }), {
          status: 503,
        }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp();
    const res = await app.request('http://localhost/api/health', undefined, mlopsEnv());

    expect(res.status).toBe(200);
    const parsed = HealthResponseSchema.parse(await res.json());
    expect(parsed.mlops).toEqual({
      configured: true,
      ready: false,
      pending: ['generator', 'embedding'],
    });
  });

  it('reports mlops not ready and still answers 200 when the service is unreachable', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      throw new Error('connect ECONNREFUSED');
    });
    vi.stubGlobal('fetch', fetchSpy);
    const app = createApp();
    const res = await app.request('http://localhost/api/health', undefined, mlopsEnv());

    expect(res.status).toBe(200);
    const parsed = HealthResponseSchema.parse(await res.json());
    expect(parsed.mlops).toEqual({ configured: true, ready: false });
  });

  it('returns tmdbConfigured=true when TMDB_READ_TOKEN is present', async () => {
    const app = createApp();
    const res = await app.request('http://localhost/api/health', undefined, {
      APP_ENV: 'production',
      TMDB_READ_TOKEN: 'test-token-value',
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    const parsed = HealthResponseSchema.parse(json);

    expect(parsed.tmdbConfigured).toBe(true);
    expect(parsed.environment).toBe('production');
  });

  it('returns structured 404 ApiError JSON for unknown /api/* routes', async () => {
    const app = createApp();
    const res = await app.request('http://localhost/api/nonexistent', undefined, {
      APP_ENV: 'test',
    });

    expect(res.status).toBe(404);
    const json = await res.json();
    const parsed = ApiErrorSchema.parse(json);

    expect(parsed.code).toBe('NOT_FOUND');
    expect(parsed.error).toContain('/api/nonexistent');
  });
});
