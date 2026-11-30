import type { RecommendationsResponse } from '@ml-movie/contracts';
import type { RecommendationProvider } from '../ports/recommendation-provider.js';
import type { TmdbClient } from '../services/tmdb-client.js';

export function createTmdbRecommendationAdapter(
  client: TmdbClient,
  limit = 10,
): RecommendationProvider {
  return {
    async getRecommendations(movieId: number): Promise<RecommendationsResponse> {
      const results = await client.fetchMovieRecommendations(movieId, limit);
      return {
        movieId,
        provider: 'tmdb',
        results,
      };
    },
  };
}
