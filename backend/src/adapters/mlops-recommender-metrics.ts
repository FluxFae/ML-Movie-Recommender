import { z } from 'zod';
import {
  RecommendationsMetricsResponseSchema,
  type RecommendationsMetricsResponse,
} from '@ml-movie/contracts';
import { MlopsError, type MlopsClient } from '../services/mlops-client.js';

export const MLOPS_RECOMMENDER_METRICS_CACHE_TTL_MS = 5 * 60 * 1000;

const RecommenderMetricsSliceWireSchema = z
  .object({
    evaluated_users: z.number().int().nonnegative(),
    by_k: z
      .object({
        '10': z
          .object({
            precision_at_k: z.number(),
            recall_at_k: z.number(),
            ndcg_at_k: z.number(),
            catalog_coverage: z.number(),
          })
          .passthrough(),
      })
      .passthrough(),
  })
  .passthrough();

const RecommenderMetricsDocumentSchema = z
  .object({
    generated_at: z.string().min(1),
    model: z
      .object({
        name: z.string().min(1),
        similarity: z.string().min(1),
        n_factors: z.number().int().positive(),
        random_state: z.number().int(),
      })
      .passthrough(),
    data_summary: z
      .object({
        linked_ratings_total: z.number().int().nonnegative(),
        train_users: z.number().int().nonnegative(),
        train_items: z.number().int().nonnegative(),
        train_positive_interactions: z.number().int().nonnegative(),
        eval_eligible_users: z.number().int().nonnegative(),
        min_positive_rating: z.number(),
        min_user_ratings: z.number().int().nonnegative(),
        min_item_interactions: z.number().int().nonnegative(),
        min_train_positives: z.number().int().nonnegative(),
        test_ratio: z.number().min(0).max(1),
      })
      .passthrough(),
    models: z
      .object({
        popularity_baseline: RecommenderMetricsSliceWireSchema,
        collaborative_filtering_svd: RecommenderMetricsSliceWireSchema,
      })
      .passthrough(),
    relative_lift_pct_by_k: z
      .object({
        '10': z
          .object({
            precision_at_k: z.number(),
            recall_at_k: z.number(),
            ndcg_at_k: z.number(),
          })
          .passthrough(),
      })
      .passthrough(),
    ct_ai_gates: z
      .object({
        temporal_leakage_gate: z
          .object({
            passed: z.boolean(),
            eligible_users: z.number().int().nonnegative(),
            train_ratings: z.number().int().nonnegative(),
            test_ratings: z.number().int().nonnegative(),
            per_user_max_train_le_min_test: z.boolean(),
            user_item_overlap_count: z.number().int().nonnegative(),
            seen_item_leakage_count: z.number().int().nonnegative(),
          })
          .passthrough(),
        baseline_beat_gate: z
          .object({
            passed: z.boolean(),
            reference_k: z.number().int().positive(),
            cf_ndcg_at_10: z.number(),
            baseline_ndcg_at_10: z.number(),
            cf_precision_at_10: z.number(),
            baseline_precision_at_10: z.number(),
            cf_recall_at_10: z.number(),
            baseline_recall_at_10: z.number(),
          })
          .passthrough(),
      })
      .passthrough(),
  })
  .passthrough();

export type RecommenderMetricsWireDocument = z.infer<typeof RecommenderMetricsDocumentSchema>;

interface RecommenderMetricsCacheEntry {
  metrics: RecommendationsMetricsResponse;
  expiresAt: number;
}

const metricsCache = new Map<string, RecommenderMetricsCacheEntry>();

function invalidUpstream(detail: string): MlopsError {
  return new MlopsError(
    'mlops_invalid_response',
    `MLOps recommender metrics payload is invalid: ${detail}`,
    200,
  );
}

function projectSlice(
  slice: RecommenderMetricsWireDocument['models']['collaborative_filtering_svd'],
): RecommendationsMetricsResponse['models']['collaborativeFilteringSvd'] {
  const atTen = slice.by_k['10'];
  return {
    evaluatedUsers: slice.evaluated_users,
    precisionAtK: atTen.precision_at_k,
    recallAtK: atTen.recall_at_k,
    ndcgAtK: atTen.ndcg_at_k,
    catalogCoverage: atTen.catalog_coverage,
  };
}

export function projectRecommenderMetrics(
  raw: RecommenderMetricsWireDocument,
): RecommendationsMetricsResponse {
  const { model, data_summary: summary, models, ct_ai_gates: gates } = raw;
  const lift = raw.relative_lift_pct_by_k['10'];
  const temporal = gates.temporal_leakage_gate;
  const baseline = gates.baseline_beat_gate;

  return {
    generatedAt: raw.generated_at,
    model: {
      name: model.name,
      similarity: model.similarity,
      nFactors: model.n_factors,
      randomState: model.random_state,
    },
    dataSummary: {
      linkedRatingsTotal: summary.linked_ratings_total,
      trainUsers: summary.train_users,
      trainItems: summary.train_items,
      trainPositiveInteractions: summary.train_positive_interactions,
      evalEligibleUsers: summary.eval_eligible_users,
      minPositiveRating: summary.min_positive_rating,
      minUserRatings: summary.min_user_ratings,
      minItemInteractions: summary.min_item_interactions,
      minTrainPositives: summary.min_train_positives,
      testRatio: summary.test_ratio,
    },
    models: {
      popularityBaseline: projectSlice(models.popularity_baseline),
      collaborativeFilteringSvd: projectSlice(models.collaborative_filtering_svd),
    },
    relativeLiftPct: {
      precisionAtK: lift.precision_at_k,
      recallAtK: lift.recall_at_k,
      ndcgAtK: lift.ndcg_at_k,
    },
    gates: {
      temporalLeakage: {
        passed: temporal.passed,
        eligibleUsers: temporal.eligible_users,
        trainRatings: temporal.train_ratings,
        testRatings: temporal.test_ratings,
        perUserMaxTrainLeMinTest: temporal.per_user_max_train_le_min_test,
        userItemOverlapCount: temporal.user_item_overlap_count,
        seenItemLeakageCount: temporal.seen_item_leakage_count,
      },
      baselineBeat: {
        passed: baseline.passed,
        referenceK: baseline.reference_k,
        cfNdcgAt10: baseline.cf_ndcg_at_10,
        baselineNdcgAt10: baseline.baseline_ndcg_at_10,
        cfPrecisionAt10: baseline.cf_precision_at_10,
        baselinePrecisionAt10: baseline.baseline_precision_at_10,
        cfRecallAt10: baseline.cf_recall_at_10,
        baselineRecallAt10: baseline.baseline_recall_at_10,
      },
    },
  };
}

export async function loadRecommenderMetrics(
  client: MlopsClient,
): Promise<RecommendationsMetricsResponse | null> {
  const cached = metricsCache.get(client.baseUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.metrics;
  }

  let document: unknown;
  try {
    document = await client.request('GET', '/v1/recommendations/metrics');
  } catch (error) {
    if (error instanceof MlopsError && error.code === 'metrics_unavailable') {
      return null;
    }
    throw error;
  }

  const parsedRaw = RecommenderMetricsDocumentSchema.safeParse(document);
  if (!parsedRaw.success) {
    throw invalidUpstream('document does not match the pinned recommender metrics wire shape');
  }

  const projected = projectRecommenderMetrics(parsedRaw.data);
  const parsedProjection = RecommendationsMetricsResponseSchema.safeParse(projected);
  if (!parsedProjection.success) {
    throw invalidUpstream('projected document does not match the recommendation metrics schema');
  }

  metricsCache.set(client.baseUrl, {
    metrics: parsedProjection.data,
    expiresAt: Date.now() + MLOPS_RECOMMENDER_METRICS_CACHE_TTL_MS,
  });
  return parsedProjection.data;
}
