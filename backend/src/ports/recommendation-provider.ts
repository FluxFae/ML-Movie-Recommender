import type { RecommendationsResponse } from '@ml-movie/contracts';

/**
 * Hexagonal port for movie recommendation engines.
 * Phase 2/3 implements this via TMDB; future phases swap in custom ML models.
 */
export interface RecommendationProvider {
  getRecommendations(movieId: number): Promise<RecommendationsResponse>;
}
