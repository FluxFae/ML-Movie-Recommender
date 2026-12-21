import type { RecommendationsResponse } from '@ml-movie/contracts';

/** Provider values carried by `RecommendationsResponseSchema`. */
export type ServedRecommendationProvider = NonNullable<RecommendationsResponse['provider']>;

/** Provider value plus an explicit "not reported yet" state for a pending response. */
export type ServedFactsProvider = ServedRecommendationProvider | 'unknown';

export interface ServedScoreStats {
  scoredCount: number;
  totalCount: number;
  min: number;
  median: number;
  max: number;
}

export interface ServedRecommendationFacts {
  provider: ServedFactsProvider;
  providerLabel: string;
  isModelBacked: boolean;
  modelVersion: string | null;
  resultCount: number;
  scoreStats: ServedScoreStats | null;
  selectedScore: number | null;
}

export interface ServedRecommendationFactsInput {
  provider?: RecommendationsResponse['provider'];
  modelVersion?: string;
  results: readonly { id: number; score?: number }[];
  selectedMovieId?: number | null;
}

const PROVIDER_LABELS: Record<ServedFactsProvider, string> = {
  'ml-model': 'ML Engine (ml-model)',
  tmdb: 'TMDB Fallback (tmdb)',
  unknown: 'Not reported',
};

function describeProvider(provider: RecommendationsResponse['provider'] | undefined) {
  return provider ?? 'unknown';
}

function median(sortedAscending: readonly number[]): number | null {
  const middle = Math.floor(sortedAscending.length / 2);
  const upper = sortedAscending[middle];
  if (upper === undefined) {
    return null;
  }
  if (sortedAscending.length % 2 === 1) {
    return upper;
  }
  const lower = sortedAscending[middle - 1];
  if (lower === undefined) {
    return null;
  }
  return (lower + upper) / 2;
}

function buildScoreStats(
  scoredScores: readonly number[],
  totalCount: number,
): ServedScoreStats | null {
  if (scoredScores.length === 0) {
    return null;
  }
  const sorted = [...scoredScores].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const middle = median(sorted);
  if (min === undefined || max === undefined || middle === null) {
    return null;
  }
  return {
    scoredCount: sorted.length,
    totalCount,
    min,
    median: middle,
    max,
  };
}

/**
 * Summarises the live served facts of a recommendations response: which provider answered,
 * the model version it reported, how many results came back, and the distribution of the
 * per-item cosine similarity scores when the provider supplies them.
 */
export function buildServedRecommendationFacts(
  input: ServedRecommendationFactsInput,
): ServedRecommendationFacts {
  const provider = describeProvider(input.provider);
  const scoredScores = input.results
    .map((result) => result.score)
    .filter((score): score is number => typeof score === 'number' && Number.isFinite(score));
  const selected = input.results.find((result) => result.id === input.selectedMovieId);
  const selectedScore =
    selected && typeof selected.score === 'number' && Number.isFinite(selected.score)
      ? selected.score
      : null;

  return {
    provider,
    providerLabel: PROVIDER_LABELS[provider],
    isModelBacked: provider === 'ml-model',
    modelVersion: input.modelVersion ?? null,
    resultCount: input.results.length,
    scoreStats: buildScoreStats(scoredScores, input.results.length),
    selectedScore,
  };
}
