import { describe, expect, it } from 'vitest';
import { ApiErrorSchema, HealthResponseSchema } from '@ml-movie/contracts';
import { createApp } from '../app.js';

describe('backend BFF health and error handling', () => {
  it('returns 200 and tmdbConfigured=false when TMDB_READ_TOKEN is absent', async () => {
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
