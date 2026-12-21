import { describe, expect, it } from 'vitest';
import { RecommendationsResponseSchema } from '@ml-movie/contracts';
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

interface CapturedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

function tmdbDetail(id: number) {
  return {
    id,
    title: `Hydrated Film ${id}`,
    overview: `Overview for ${id}`,
    poster_path: `/poster-${id}.jpg`,
    backdrop_path: `/backdrop-${id}.jpg`,
    release_date: '2023-05-01',
    vote_average: 7.8,
    genres: [{ id: 878, name: 'Science Fiction' }],
    original_language: 'en',
    vote_count: 100,
  };
}

function tmdbRecommendations() {
  return {
    page: 1,
    total_pages: 1,
    total_results: 2,
    results: [1, 2].map((id) => ({
      id: 9000 + id,
      title: `TMDB Fallback ${id}`,
      overview: 'fallback overview',
      poster_path: null,
      backdrop_path: null,
      release_date: '2020-01-01',
      vote_average: 6.5,
      genre_ids: [28],
    })),
  };
}

function makeFetch(
  options: {
    strategy?: string;
    failId?: number;
    recommendationsFailure?: 'http500' | 'malformed' | 'network' | undefined;
  } = {},
) {
  const calls: CapturedCall[] = [];
  const strategy = options.strategy ?? 'neighbours';
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, method: init?.method ?? 'GET', headers });

    if (url.includes('/v1/recommendations/')) {
      if (options.recommendationsFailure === 'network') {
        throw new TypeError('fetch failed');
      }
      if (options.recommendationsFailure === 'http500') {
        return new Response('upstream error', { status: 500 });
      }
      if (options.recommendationsFailure === 'malformed') {
        return new Response(JSON.stringify({ unexpected: true }), { status: 200 });
      }
      const rows =
        strategy === 'none'
          ? []
          : [
              { tmdb_id: 11, rank: 1, similarity_score: 0.91 },
              { tmdb_id: 12, rank: 2, similarity_score: 0.77 },
              { tmdb_id: 13, rank: 3, similarity_score: 0.55 },
            ];
      return new Response(
        JSON.stringify({
          movie_id: 161,
          strategy,
          model_version:
            strategy === 'none' ? null : strategy === 'neighbours' ? 'mmd-rec-v1' : 'mmd-v1',
          results: rows,
        }),
        { status: 200 },
      );
    }

    if (url.includes('/movie/161/recommendations')) {
      return new Response(JSON.stringify(tmdbRecommendations()), { status: 200 });
    }

    const detailMatch = /\/movie\/(\d+)\?language=en-US$/.exec(url);
    if (detailMatch) {
      const id = Number(detailMatch[1]);
      if (options.failId === id) {
        return new Response('upstream error', { status: 500 });
      }
      return new Response(JSON.stringify(tmdbDetail(id)), { status: 200 });
    }

    return new Response('not found', { status: 404 });
  }) as typeof fetch;
  return { fetchFn, calls };
}

const BASE_ENV: Record<string, string> = {
  APP_ENV: 'test',
  TMDB_READ_TOKEN: 'tmdb-token',
};

function mlopsEnv(): Record<string, string> {
  return {
    ...BASE_ENV,
    MLOPS_BASE_URL: 'https://mlops-rec.example.test',
    MLOPS_API_KEY: 'app-bearer-token',
    MLOPS_CF_ACCESS_CLIENT_ID: 'access-client-id',
    MLOPS_CF_ACCESS_CLIENT_SECRET: 'access-client-secret',
  };
}

async function requestRecommendations(
  app: ReturnType<typeof createApp>,
  movieId: number,
  env: Record<string, string>,
) {
  const res = await app.request(
    `http://localhost/api/movies/${movieId}/recommendations`,
    undefined,
    env,
  );
  return { res, body: RecommendationsResponseSchema.parse(await res.json()) };
}

describe('MLOps recommendations adapter', () => {
  it('hydrates neighbour rows through TMDB and projects provider, model version and scores', async () => {
    const { fetchFn, calls } = makeFetch();
    const app = createApp({ fetchFn, cache: null });

    const { res, body } = await requestRecommendations(app, 161, mlopsEnv());

    expect(res.status).toBe(200);
    expect(body).toEqual({
      movieId: 161,
      provider: 'ml-model',
      modelVersion: 'mmd-rec-v1',
      results: [
        {
          id: 11,
          title: 'Hydrated Film 11',
          overview: 'Overview for 11',
          posterPath: '/poster-11.jpg',
          backdropPath: '/backdrop-11.jpg',
          releaseDate: '2023-05-01',
          voteAverage: 7.8,
          genreIds: [878],
          score: 0.91,
        },
        {
          id: 12,
          title: 'Hydrated Film 12',
          overview: 'Overview for 12',
          posterPath: '/poster-12.jpg',
          backdropPath: '/backdrop-12.jpg',
          releaseDate: '2023-05-01',
          voteAverage: 7.8,
          genreIds: [878],
          score: 0.77,
        },
        {
          id: 13,
          title: 'Hydrated Film 13',
          overview: 'Overview for 13',
          posterPath: '/poster-13.jpg',
          backdropPath: '/backdrop-13.jpg',
          releaseDate: '2023-05-01',
          voteAverage: 7.8,
          genreIds: [878],
          score: 0.55,
        },
      ],
    });

    const mlopsCall = calls.find((call) => call.url.includes('/v1/recommendations/'))!;
    expect(mlopsCall.url).toBe('https://mlops-rec.example.test/v1/recommendations/161?limit=10');
    expect(mlopsCall.headers['authorization']).toBe('Bearer app-bearer-token');
    expect(mlopsCall.headers['cf-access-client-id']).toBe('access-client-id');
    expect(mlopsCall.headers['cf-access-client-secret']).toBe('access-client-secret');
  });

  it('labels the plot_similarity fallback as ml-model with its own model version', async () => {
    const { fetchFn } = makeFetch({ strategy: 'plot_similarity' });
    const app = createApp({ fetchFn, cache: null });

    const { body } = await requestRecommendations(app, 161, mlopsEnv());

    expect(body.provider).toBe('ml-model');
    expect(body.modelVersion).toBe('mmd-v1');
    expect(body.results).toHaveLength(3);
  });

  it('skips the rows whose TMDB hydration fails and keeps the rest in rank order', async () => {
    const { fetchFn } = makeFetch({ failId: 12 });
    const app = createApp({ fetchFn, cache: null });

    const { res, body } = await requestRecommendations(app, 161, mlopsEnv());

    expect(res.status).toBe(200);
    expect(body.results.map((movie) => movie.id)).toEqual([11, 13]);
  });

  it('falls back to the TMDB provider when the cascade answers strategy none', async () => {
    const { fetchFn, calls } = makeFetch({ strategy: 'none' });
    const app = createApp({ fetchFn, cache: null });

    const { res, body } = await requestRecommendations(app, 161, mlopsEnv());

    expect(res.status).toBe(200);
    expect(body.provider).toBe('tmdb');
    expect(body.modelVersion).toBeUndefined();
    expect(body.results.map((movie) => movie.title)).toEqual([
      'TMDB Fallback 1',
      'TMDB Fallback 2',
    ]);
    expect(calls.some((call) => call.url.includes('/movie/161/recommendations'))).toBe(true);
  });

  it('falls back to the TMDB provider when the MLOps service fails or answers malformed data', async () => {
    for (const failure of ['http500', 'malformed', 'network'] as const) {
      const { fetchFn, calls } = makeFetch({ recommendationsFailure: failure });
      const app = createApp({ fetchFn, cache: null });

      const { res, body } = await requestRecommendations(app, 161, mlopsEnv());

      expect(res.status).toBe(200);
      expect(body.provider).toBe('tmdb');
      expect(body.modelVersion).toBeUndefined();
      expect(body.results.map((movie) => movie.title)).toEqual([
        'TMDB Fallback 1',
        'TMDB Fallback 2',
      ]);
      expect(calls.some((call) => call.url.includes('/movie/161/recommendations'))).toBe(true);
    }
  });

  it('keys the recommendations cache by provider mode so a stale TMDB entry never outlives the MLOps configuration', async () => {
    const { fetchFn } = makeFetch();
    const cache = createMemoryCache();
    const app = createApp({ fetchFn, cache });

    const unconfigured = await requestRecommendations(app, 161, BASE_ENV);
    expect(unconfigured.res.headers.get('X-Cache')).toBe('MISS');
    expect(unconfigured.body.provider).toBe('tmdb');

    const configured = await requestRecommendations(app, 161, mlopsEnv());
    expect(configured.res.headers.get('X-Cache')).toBe('MISS');
    expect(configured.body.provider).toBe('ml-model');

    const configuredAgain = await requestRecommendations(app, 161, mlopsEnv());
    expect(configuredAgain.res.headers.get('X-Cache')).toBe('HIT');
    expect(configuredAgain.body.provider).toBe('ml-model');
  });

  it('does not cache a TMDB fallback while MLOps is live, so recovery is immediate', async () => {
    const options: {
      recommendationsFailure?: 'http500' | 'malformed' | 'network' | undefined;
    } = { recommendationsFailure: 'http500' };
    const { fetchFn } = makeFetch(options);
    const cache = createMemoryCache();
    const app = createApp({ fetchFn, cache });

    const degraded = await requestRecommendations(app, 161, mlopsEnv());
    expect(degraded.body.provider).toBe('tmdb');

    options.recommendationsFailure = undefined;
    const recovered = await requestRecommendations(app, 161, mlopsEnv());
    expect(recovered.body.provider).toBe('ml-model');
    expect(recovered.body.modelVersion).toBe('mmd-rec-v1');
  });

  it('keeps the TMDB adapter when the MLOps service is not configured', async () => {
    const { fetchFn, calls } = makeFetch();
    const app = createApp({ fetchFn, cache: null });

    const { body } = await requestRecommendations(app, 161, BASE_ENV);

    expect(body.provider).toBe('tmdb');
    expect(calls.some((call) => call.url.includes('/v1/recommendations/'))).toBe(false);
  });
});
