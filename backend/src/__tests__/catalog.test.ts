import { describe, expect, it, vi } from 'vitest';
import {
  ApiErrorSchema,
  CatalogResponseSchema,
  GenresResponseSchema,
  type MovieSummary,
} from '@ml-movie/contracts';
import { createApp } from '../app.js';
import type { CacheLike } from '../services/edge-cache.js';
import { diversifyMoviesByGenre } from '../services/tmdb-client.js';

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

function makeTmdbMoviesPayload(page = 1) {
  return {
    page,
    total_pages: 750,
    total_results: 15000,
    results: [
      {
        id: 1,
        title: 'Sci-Fi Alpha',
        overview: 'First sci-fi overview',
        poster_path: '/scifi1.jpg',
        backdrop_path: '/scifi1-bg.jpg',
        release_date: '2024-03-01',
        vote_average: 8.4,
        genre_ids: [878, 12],
      },
      {
        id: 2,
        title: 'Sci-Fi Beta',
        overview: 'Second sci-fi overview',
        poster_path: '/scifi2.jpg',
        backdrop_path: null,
        release_date: '2023-11-10',
        vote_average: 7.9,
        genre_ids: [878],
      },
      {
        id: 3,
        title: 'Drama Gamma',
        overview: 'Drama overview',
        poster_path: '/drama1.jpg',
        backdrop_path: null,
        release_date: '2022-05-15',
        vote_average: 8.1,
        genre_ids: [18],
      },
      {
        id: 4,
        title: 'Thriller Delta',
        overview: 'Thriller overview',
        poster_path: '/thriller1.jpg',
        backdrop_path: null,
        release_date: '2021-09-20',
        vote_average: 7.5,
        genre_ids: [53],
      },
    ],
  };
}

describe('diversifyMoviesByGenre', () => {
  it('interleaves movies across primary genres without losing or duplicating items', () => {
    const input: MovieSummary[] = [
      {
        id: 1,
        title: 'A1',
        overview: '',
        posterPath: null,
        backdropPath: null,
        releaseDate: '2024-01-01',
        voteAverage: 7,
        genreIds: [28],
      },
      {
        id: 2,
        title: 'A2',
        overview: '',
        posterPath: null,
        backdropPath: null,
        releaseDate: '2024-01-01',
        voteAverage: 7,
        genreIds: [28],
      },
      {
        id: 3,
        title: 'B1',
        overview: '',
        posterPath: null,
        backdropPath: null,
        releaseDate: '2024-01-01',
        voteAverage: 7,
        genreIds: [18],
      },
      {
        id: 4,
        title: 'C1',
        overview: '',
        posterPath: null,
        backdropPath: null,
        releaseDate: '2024-01-01',
        voteAverage: 7,
        genreIds: [878],
      },
    ];

    const diversified = diversifyMoviesByGenre(input, 1);
    expect(diversified.map((m) => m.id)).toEqual([1, 3, 4, 2]);

    const page2 = diversifyMoviesByGenre(input, 2);
    expect(page2).toHaveLength(4);
    expect(new Set(page2.map((m) => m.id))).toEqual(new Set([1, 2, 3, 4]));
  });
});

describe('backend catalog & genres endpoints', () => {
  it('fetches catalog from TMDB on cache miss and serves cached response on repeat request', async () => {
    const cache = createMemoryCache();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(makeTmdbMoviesPayload(1)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const app = createApp({ fetchFn: fetchMock, cache });
    const env = { APP_ENV: 'test', TMDB_READ_TOKEN: 'test-token' };

    const firstRes = await app.request('http://localhost/api/catalog?page=1', undefined, env);
    expect(firstRes.status).toBe(200);
    expect(firstRes.headers.get('X-Cache')).toBe('MISS');

    const firstData = CatalogResponseSchema.parse(await firstRes.json());
    expect(firstData.source).toBe('tmdb');
    expect(firstData.totalPages).toBe(500);
    expect(firstData.results.map((m) => m.id)).toEqual([1, 3, 4, 2]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const secondRes = await app.request('http://localhost/api/catalog?page=1', undefined, env);
    expect(secondRes.status).toBe(200);
    expect(secondRes.headers.get('X-Cache')).toBe('HIT');

    const secondData = CatalogResponseSchema.parse(await secondRes.json());
    expect(secondData.source).toBe('cache');
    expect(secondData.results).toHaveLength(4);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid page query parameters with 400 VALIDATION_ERROR', async () => {
    const app = createApp({ cache: createMemoryCache() });
    const env = { APP_ENV: 'test', TMDB_READ_TOKEN: 'test-token' };

    for (const badQuery of ['page=0', 'page=abc', 'page=501']) {
      const res = await app.request(`http://localhost/api/catalog?${badQuery}`, undefined, env);
      expect(res.status).toBe(400);
      const err = ApiErrorSchema.parse(await res.json());
      expect(err.code).toBe('VALIDATION_ERROR');
    }
  });

  it('returns 503 when TMDB_READ_TOKEN is missing', async () => {
    const app = createApp({ cache: createMemoryCache() });
    const res = await app.request('http://localhost/api/catalog?page=1', undefined, {
      APP_ENV: 'test',
    });

    expect(res.status).toBe(503);
    const err = ApiErrorSchema.parse(await res.json());
    expect(err.code).toBe('HTTP_503');
  });

  it('fetches genres on miss and caches subsequent calls', async () => {
    const cache = createMemoryCache();
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          genres: [
            { id: 28, name: 'Action' },
            { id: 878, name: 'Science Fiction' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const app = createApp({ fetchFn: fetchMock, cache });
    const env = { APP_ENV: 'test', TMDB_READ_TOKEN: 'test-token' };

    const first = await app.request('http://localhost/api/genres', undefined, env);
    expect(first.status).toBe(200);
    expect(first.headers.get('X-Cache')).toBe('MISS');
    const firstPayload = GenresResponseSchema.parse(await first.json());
    expect(firstPayload.source).toBe('tmdb');
    expect(firstPayload.genres).toHaveLength(2);

    const second = await app.request('http://localhost/api/genres', undefined, env);
    expect(second.status).toBe(200);
    expect(second.headers.get('X-Cache')).toBe('HIT');
    const secondPayload = GenresResponseSchema.parse(await second.json());
    expect(secondPayload.source).toBe('cache');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
