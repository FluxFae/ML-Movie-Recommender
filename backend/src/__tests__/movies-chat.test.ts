import { describe, expect, it, vi } from 'vitest';
import {
  ApiErrorSchema,
  ChatResponseSchema,
  MovieDetailSchema,
  RecommendationsResponseSchema,
} from '@ml-movie/contracts';
import { createApp } from '../app.js';
import type { CacheLike } from '../services/edge-cache.js';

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

function makeTmdbMovieDetailPayload(id = 693134) {
  return {
    id,
    title: 'Dune: Part Two',
    overview: 'Follow the mythic journey of Paul Atreides.',
    poster_path: '/dune-poster.jpg',
    backdrop_path: '/dune-backdrop.jpg',
    release_date: '2024-02-27',
    vote_average: 8.3,
    tagline: 'Long live the fighters.',
    runtime: 166,
    genres: [
      { id: 878, name: 'Science Fiction' },
      { id: 12, name: 'Adventure' },
    ],
    original_language: 'en',
    vote_count: 5400,
  };
}

function makeTmdbRecommendationsPayload(count = 14) {
  return {
    page: 1,
    total_pages: 2,
    total_results: count,
    results: Array.from({ length: count }, (_, idx) => ({
      id: 1000 + idx,
      title: `Recommended Film ${idx + 1}`,
      overview: `Overview for recommended film ${idx + 1}`,
      poster_path: `/rec-${idx + 1}.jpg`,
      backdrop_path: null,
      release_date: '2023-05-01',
      vote_average: 7.8,
      genre_ids: [878],
    })),
  };
}

describe('backend movies & chat endpoints', () => {
  it('fetches movie detail on cache miss and serves cached response on repeat request', async () => {
    const cache = createMemoryCache();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(makeTmdbMovieDetailPayload(693134)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const app = createApp({ fetchFn: fetchMock, cache });
    const env = { APP_ENV: 'test', TMDB_READ_TOKEN: 'test-token' };

    const firstRes = await app.request('http://localhost/api/movies/693134', undefined, env);
    expect(firstRes.status).toBe(200);
    expect(firstRes.headers.get('X-Cache')).toBe('MISS');

    const detail = MovieDetailSchema.parse(await firstRes.json());
    expect(detail.title).toBe('Dune: Part Two');
    expect(detail.runtime).toBe(166);
    expect(detail.genres).toHaveLength(2);
    expect(detail.genreIds).toEqual([878, 12]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const secondRes = await app.request('http://localhost/api/movies/693134', undefined, env);
    expect(secondRes.status).toBe(200);
    expect(secondRes.headers.get('X-Cache')).toBe('HIT');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns 404 when TMDB responds with 404 and 400 on invalid movie IDs', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(JSON.stringify({ status_message: 'Not found' }), { status: 404 }),
      );

    const app = createApp({ fetchFn: fetchMock, cache: createMemoryCache() });
    const env = { APP_ENV: 'test', TMDB_READ_TOKEN: 'test-token' };

    const notFoundRes = await app.request('http://localhost/api/movies/99999999', undefined, env);
    expect(notFoundRes.status).toBe(404);

    for (const badId of ['abc', '0']) {
      const invalidRes = await app.request(`http://localhost/api/movies/${badId}`, undefined, env);
      expect(invalidRes.status).toBe(400);
      const err = ApiErrorSchema.parse(await invalidRes.json());
      expect(err.code).toBe('VALIDATION_ERROR');
    }
  });

  it('caps TMDB recommendations to 10 items, caches repeat calls, and supports custom ML providers', async () => {
    const cache = createMemoryCache();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(makeTmdbRecommendationsPayload(14)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const app = createApp({ fetchFn: fetchMock, cache });
    const env = { APP_ENV: 'test', TMDB_READ_TOKEN: 'test-token' };

    const first = await app.request(
      'http://localhost/api/movies/693134/recommendations',
      undefined,
      env,
    );
    expect(first.status).toBe(200);
    expect(first.headers.get('X-Cache')).toBe('MISS');
    const parsed = RecommendationsResponseSchema.parse(await first.json());
    expect(parsed.provider).toBe('tmdb');
    expect(parsed.results).toHaveLength(10);

    const second = await app.request(
      'http://localhost/api/movies/693134/recommendations',
      undefined,
      env,
    );
    expect(second.status).toBe(200);
    expect(second.headers.get('X-Cache')).toBe('HIT');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const mlApp = createApp({
      cache: null,
      recommendationProviderFactory: () => ({
        async getRecommendations(movieId: number) {
          return {
            movieId,
            provider: 'ml-model',
            results: [],
          };
        },
      }),
    });

    const mlRes = await mlApp.request(
      'http://localhost/api/movies/693134/recommendations',
      undefined,
      env,
    );
    expect(mlRes.status).toBe(200);
    const mlPayload = RecommendationsResponseSchema.parse(await mlRes.json());
    expect(mlPayload.provider).toBe('ml-model');
  });

  it('handles POST /api/chat with RAG chunk retrieval and rejects invalid payloads', async () => {
    const app = createApp();
    const env = { APP_ENV: 'test' };

    const validRes = await app.request(
      'http://localhost/api/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieId: 693134,
          topK: 5,
          messages: [{ role: 'user', content: 'Explain the ending of Dune and Paul Atreides?' }],
        }),
      },
      env,
    );

    expect(validRes.status).toBe(200);
    const chat = ChatResponseSchema.parse(await validRes.json());
    expect(chat.provider).toBe('stub');
    expect(chat.retrievedChunks).toHaveLength(5);
    expect(chat.retrievedChunks[0]?.tmdbId).toBe(693134);
    expect(chat.retrievedChunks[0]?.similarityScore).toBeGreaterThanOrEqual(
      chat.retrievedChunks[1]?.similarityScore ?? 0,
    );
    expect(chat.retrieval?.joinKey).toBe('tmdb_id');
    expect(chat.retrieval?.topK).toBe(5);

    const invalidPayloadRes = await app.request(
      'http://localhost/api/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [] }),
      },
      env,
    );
    expect(invalidPayloadRes.status).toBe(400);
    expect(ApiErrorSchema.parse(await invalidPayloadRes.json()).code).toBe('VALIDATION_ERROR');

    const malformedJsonRes = await app.request(
      'http://localhost/api/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      },
      env,
    );
    expect(malformedJsonRes.status).toBe(400);
    expect(ApiErrorSchema.parse(await malformedJsonRes.json()).code).toBe('HTTP_400');
  });
});
