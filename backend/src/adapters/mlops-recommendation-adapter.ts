import { z } from 'zod';
import type { MovieDetail, RecommendedMovie, RecommendationsResponse } from '@ml-movie/contracts';
import type { RecommendationProvider } from '../ports/recommendation-provider.js';
import { MlopsError, type MlopsClient } from '../services/mlops-client.js';
import type { TmdbClient } from '../services/tmdb-client.js';

const RecommendationRowSchema = z.object({
  tmdb_id: z.number().int().positive(),
  rank: z.number().int().positive(),
  similarity_score: z.number(),
});

const RecommendationWireSchema = z.object({
  movie_id: z.number().int().positive(),
  strategy: z.enum(['neighbours', 'plot_similarity', 'none']),
  model_version: z.string().min(1).nullable(),
  results: z.array(RecommendationRowSchema),
});

export type RecommendationWirePayload = z.infer<typeof RecommendationWireSchema>;

function toRecommendedMovie(detail: MovieDetail, score: number): RecommendedMovie {
  return {
    id: detail.id,
    title: detail.title,
    overview: detail.overview,
    posterPath: detail.posterPath,
    backdropPath: detail.backdropPath,
    releaseDate: detail.releaseDate,
    voteAverage: detail.voteAverage,
    genreIds: detail.genreIds,
    score: Number(Math.min(1, Math.max(0, score)).toFixed(4)),
  };
}

export interface MlopsRecommendationOptions {
  /** Used when the MLOps cascade answers `strategy: "none"` or the MLOps call fails (D5). */
  fallback?: RecommendationProvider;
  limit?: number;
}

export function createMlopsRecommendationAdapter(
  client: MlopsClient,
  tmdbClient: TmdbClient,
  options: MlopsRecommendationOptions = {},
): RecommendationProvider {
  const limit = options.limit ?? 10;

  const fallback = (
    movieId: number,
  ): Promise<RecommendationsResponse> | RecommendationsResponse => {
    if (options.fallback) {
      return options.fallback.getRecommendations(movieId);
    }
    return { movieId, provider: 'tmdb', results: [] };
  };

  return {
    async getRecommendations(movieId: number): Promise<RecommendationsResponse> {
      let payload: RecommendationWirePayload;
      try {
        const raw = await client.request('GET', `/v1/recommendations/${movieId}?limit=${limit}`);
        const parsed = RecommendationWireSchema.safeParse(raw);
        if (!parsed.success) {
          throw new MlopsError(
            'mlops_invalid_response',
            'MLOps recommendations payload is invalid: response does not match the pinned wire shape',
            200,
          );
        }
        payload = parsed.data;
      } catch (error) {
        if (error instanceof MlopsError) {
          return fallback(movieId);
        }
        throw error;
      }

      if (payload.strategy === 'none') {
        return fallback(movieId);
      }

      const hydrated = await Promise.allSettled(
        payload.results.map(async (row) => {
          const detail = await tmdbClient.fetchMovieDetail(row.tmdb_id);
          return toRecommendedMovie(detail, row.similarity_score);
        }),
      );

      const results = hydrated.flatMap((outcome) =>
        outcome.status === 'fulfilled' ? [outcome.value] : [],
      );

      const response: RecommendationsResponse = {
        movieId: payload.movie_id,
        provider: 'ml-model',
        results,
      };
      if (payload.model_version) {
        response.modelVersion = payload.model_version;
      }
      return response;
    },
  };
}
