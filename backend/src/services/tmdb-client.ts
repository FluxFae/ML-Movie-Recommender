import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import {
  GenreSchema,
  type CatalogResponse,
  type GenresResponse,
  type MovieDetail,
  type MovieSummary,
} from '@ml-movie/contracts';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_MAX_PAGE = 500;

const TmdbMovieSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1),
  overview: z.string().default(''),
  poster_path: z.string().nullable().default(null),
  backdrop_path: z.string().nullable().default(null),
  release_date: z.string().default(''),
  vote_average: z.number().min(0).max(10).default(0),
  genre_ids: z.array(z.number().int()).default([]),
});

const TmdbMovieDetailSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1),
  overview: z.string().default(''),
  poster_path: z.string().nullable().default(null),
  backdrop_path: z.string().nullable().default(null),
  release_date: z.string().default(''),
  vote_average: z.number().min(0).max(10).default(0),
  tagline: z.string().nullable().optional(),
  runtime: z.number().int().nonnegative().nullable().default(null),
  genres: z.array(GenreSchema).default([]),
  original_language: z.string().default('en'),
  vote_count: z.number().int().nonnegative().default(0),
});

const TmdbDiscoverResponseSchema = z.object({
  page: z.number().int().positive(),
  total_pages: z.number().int().nonnegative(),
  total_results: z.number().int().nonnegative(),
  results: z.array(TmdbMovieSchema),
});

const TmdbGenresResponseSchema = z.object({
  genres: z.array(GenreSchema),
});

function mapTmdbMovieSummary(item: z.infer<typeof TmdbMovieSchema>): MovieSummary {
  return {
    id: item.id,
    title: item.title,
    overview: item.overview,
    posterPath: item.poster_path,
    backdropPath: item.backdrop_path,
    releaseDate: item.release_date,
    voteAverage: item.vote_average,
    genreIds: item.genre_ids,
  };
}

/**
 * Interleaves movies across their primary genre bucket using round-robin
 * with a page-derived starting offset so each page displays category variety
 * from a single TMDB request.
 */
export function diversifyMoviesByGenre(movies: MovieSummary[], page: number): MovieSummary[] {
  if (movies.length <= 1) {
    return [...movies];
  }

  const buckets = new Map<number, MovieSummary[]>();
  for (const movie of movies) {
    const primaryGenre = movie.genreIds[0] ?? 0;
    const bucket = buckets.get(primaryGenre);
    if (bucket) {
      bucket.push(movie);
    } else {
      buckets.set(primaryGenre, [movie]);
    }
  }

  const keys = Array.from(buckets.keys());
  const offset = keys.length > 0 ? Math.max(0, page - 1) % keys.length : 0;
  const rotatedKeys = [...keys.slice(offset), ...keys.slice(0, offset)];

  const diversified: MovieSummary[] = [];
  let remaining = movies.length;

  while (remaining > 0) {
    for (const key of rotatedKeys) {
      const bucket = buckets.get(key);
      const nextMovie = bucket?.shift();
      if (nextMovie) {
        diversified.push(nextMovie);
        remaining -= 1;
      }
    }
  }

  return diversified;
}

export interface TmdbClient {
  fetchCatalogPage(page: number): Promise<CatalogResponse>;
  fetchGenres(): Promise<GenresResponse>;
  fetchMovieDetail(movieId: number): Promise<MovieDetail>;
  fetchMovieRecommendations(movieId: number, limit?: number): Promise<MovieSummary[]>;
}

export function createTmdbClient(
  token: string | undefined,
  fetchFn: typeof fetch = fetch,
): TmdbClient {
  const trimmedToken = token?.trim();

  async function requestTmdb<T>(
    path: string,
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  ): Promise<T> {
    if (!trimmedToken) {
      throw new HTTPException(503, {
        message: 'TMDB API token is not configured on the server.',
      });
    }

    const response = await fetchFn(`${TMDB_BASE_URL}${path}`, {
      headers: {
        Authorization: `Bearer ${trimmedToken}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new HTTPException(502, {
          message: 'Upstream TMDB authentication failed.',
        });
      }
      if (response.status === 404) {
        throw new HTTPException(404, {
          message: 'Requested TMDB resource was not found.',
        });
      }
      if (response.status === 429) {
        throw new HTTPException(429, {
          message: 'TMDB rate limit exceeded. Please try again shortly.',
        });
      }
      throw new HTTPException(502, {
        message: `TMDB request failed with status ${response.status}.`,
      });
    }

    const raw: unknown = await response.json();
    return schema.parse(raw);
  }

  return {
    async fetchCatalogPage(page: number): Promise<CatalogResponse> {
      const params = new URLSearchParams({
        language: 'en-US',
        include_adult: 'false',
        include_video: 'false',
        sort_by: 'popularity.desc',
        'vote_count.gte': '150',
        page: String(page),
      });

      const raw = await requestTmdb(
        `/discover/movie?${params.toString()}`,
        TmdbDiscoverResponseSchema,
      );

      const mapped = raw.results.map(mapTmdbMovieSummary);

      return {
        page: raw.page,
        totalPages: Math.max(1, Math.min(raw.total_pages, TMDB_MAX_PAGE)),
        totalResults: raw.total_results,
        results: diversifyMoviesByGenre(mapped, page),
        source: 'tmdb',
      };
    },

    async fetchGenres(): Promise<GenresResponse> {
      const raw = await requestTmdb('/genre/movie/list?language=en-US', TmdbGenresResponseSchema);
      return {
        genres: raw.genres,
        source: 'tmdb',
      };
    },

    async fetchMovieDetail(movieId: number): Promise<MovieDetail> {
      const raw = await requestTmdb(`/movie/${movieId}?language=en-US`, TmdbMovieDetailSchema);

      return {
        id: raw.id,
        title: raw.title,
        overview: raw.overview,
        posterPath: raw.poster_path,
        backdropPath: raw.backdrop_path,
        releaseDate: raw.release_date,
        voteAverage: raw.vote_average,
        genreIds: raw.genres.map((genre) => genre.id),
        tagline: raw.tagline?.trim() ? raw.tagline : undefined,
        runtime: raw.runtime,
        genres: raw.genres,
        originalLanguage: raw.original_language,
        voteCount: raw.vote_count,
      };
    },

    async fetchMovieRecommendations(movieId: number, limit = 10): Promise<MovieSummary[]> {
      const raw = await requestTmdb(
        `/movie/${movieId}/recommendations?language=en-US&page=1`,
        TmdbDiscoverResponseSchema,
      );

      return raw.results.slice(0, Math.max(1, limit)).map(mapTmdbMovieSummary);
    },
  };
}
