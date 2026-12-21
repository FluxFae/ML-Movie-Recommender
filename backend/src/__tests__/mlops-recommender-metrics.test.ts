import { describe, expect, it } from 'vitest';
import { RecommendationsMetricsResponseSchema } from '@ml-movie/contracts';
import { createApp } from '../app.js';

interface CapturedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

function makeRawMetricsDocument() {
  return {
    generated_at: '2026-12-04T11:07:01.845617+00:00',
    model: {
      name: 'PureSVD',
      similarity: 'Collaborative Latent Vector',
      n_factors: 64,
      random_state: 42,
    },
    data_summary: {
      linked_ratings_total: 33789460,
      train_users: 251232,
      train_items: 8971,
      train_positive_interactions: 13282638,
      eval_eligible_users: 242727,
      min_positive_rating: 4.0,
      min_user_ratings: 10,
      min_item_interactions: 50,
      min_train_positives: 5,
      test_ratio: 0.2,
    },
    models: {
      popularity_baseline: {
        evaluated_users: 10000,
        by_k: {
          '3': {
            precision_at_k: 0.0641,
            recall_at_k: 0.021521,
            ndcg_at_k: 0.068078,
            tp: 1923,
            catalog_coverage: 0.00836,
          },
          '10': {
            precision_at_k: 0.05113,
            recall_at_k: 0.056318,
            ndcg_at_k: 0.069434,
            tp: 5113,
            fp: 94887,
            fn: 120963,
            micro_precision: 0.05113,
            micro_recall: 0.040555,
            catalog_coverage: 0.016498,
          },
          '20': {
            precision_at_k: 0.043645,
            recall_at_k: 0.091867,
            ndcg_at_k: 0.077639,
            catalog_coverage: 0.023743,
          },
        },
      },
      collaborative_filtering_svd: {
        evaluated_users: 10000,
        by_k: {
          '5': {
            precision_at_k: 0.10862,
            recall_at_k: 0.064189,
            ndcg_at_k: 0.124901,
            catalog_coverage: 0.070225,
          },
          '10': {
            precision_at_k: 0.09195,
            recall_at_k: 0.103885,
            ndcg_at_k: 0.127254,
            tp: 9195,
            fp: 90805,
            fn: 116881,
            micro_precision: 0.09195,
            micro_recall: 0.072932,
            catalog_coverage: 0.092074,
          },
        },
      },
    },
    relative_lift_pct_by_k: {
      '3': { precision_at_k: 87.53, recall_at_k: 101.49, ndcg_at_k: 88.11 },
      '10': { precision_at_k: 79.84, recall_at_k: 84.46, ndcg_at_k: 83.27 },
    },
    ct_ai_gates: {
      temporal_leakage_gate: {
        passed: true,
        eligible_users: 279577,
        train_ratings: 26847741,
        test_ratings: 6707887,
        per_user_max_train_le_min_test: true,
        user_item_overlap_count: 0,
        seen_item_leakage_count: 0,
      },
      baseline_beat_gate: {
        passed: true,
        reference_k: 10,
        cf_ndcg_at_10: 0.127254,
        baseline_ndcg_at_10: 0.069434,
        cf_precision_at_10: 0.09195,
        baseline_precision_at_10: 0.05113,
        cf_recall_at_10: 0.103885,
        baseline_recall_at_10: 0.056318,
      },
    },
  };
}

const EXPECTED_PROJECTION = {
  generatedAt: '2026-12-04T11:07:01.845617+00:00',
  model: {
    name: 'PureSVD',
    similarity: 'Collaborative Latent Vector',
    nFactors: 64,
    randomState: 42,
  },
  dataSummary: {
    linkedRatingsTotal: 33789460,
    trainUsers: 251232,
    trainItems: 8971,
    trainPositiveInteractions: 13282638,
    evalEligibleUsers: 242727,
    minPositiveRating: 4,
    minUserRatings: 10,
    minItemInteractions: 50,
    minTrainPositives: 5,
    testRatio: 0.2,
  },
  models: {
    popularityBaseline: {
      evaluatedUsers: 10000,
      precisionAtK: 0.05113,
      recallAtK: 0.056318,
      ndcgAtK: 0.069434,
      catalogCoverage: 0.016498,
    },
    collaborativeFilteringSvd: {
      evaluatedUsers: 10000,
      precisionAtK: 0.09195,
      recallAtK: 0.103885,
      ndcgAtK: 0.127254,
      catalogCoverage: 0.092074,
    },
  },
  relativeLiftPct: { precisionAtK: 79.84, recallAtK: 84.46, ndcgAtK: 83.27 },
  gates: {
    temporalLeakage: {
      passed: true,
      eligibleUsers: 279577,
      trainRatings: 26847741,
      testRatings: 6707887,
      perUserMaxTrainLeMinTest: true,
      userItemOverlapCount: 0,
      seenItemLeakageCount: 0,
    },
    baselineBeat: {
      passed: true,
      referenceK: 10,
      cfNdcgAt10: 0.127254,
      baselineNdcgAt10: 0.069434,
      cfPrecisionAt10: 0.09195,
      baselinePrecisionAt10: 0.05113,
      cfRecallAt10: 0.103885,
      baselineRecallAt10: 0.056318,
    },
  },
};

function makeMlopsFetch(options: { status?: number; document?: unknown } = {}): {
  fetchFn: typeof fetch;
  calls: CapturedCall[];
} {
  const calls: CapturedCall[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, method: init?.method ?? 'GET', headers });

    if (url.endsWith('/v1/recommendations/metrics')) {
      if (options.status === 404) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'metrics_unavailable',
              message: 'recommender metrics are not available',
            },
          }),
          { status: 404 },
        );
      }
      return new Response(JSON.stringify(options.document ?? makeRawMetricsDocument()), {
        status: 200,
      });
    }

    return new Response('not found', { status: 404 });
  }) as typeof fetch;

  return { fetchFn, calls };
}

function mlopsEnv(baseUrl: string): Record<string, string> {
  return {
    APP_ENV: 'test',
    MLOPS_BASE_URL: baseUrl,
    MLOPS_API_KEY: 'app-bearer-token',
    MLOPS_CF_ACCESS_CLIENT_ID: 'access-client-id',
    MLOPS_CF_ACCESS_CLIENT_SECRET: 'access-client-secret',
  };
}

async function getMetrics(
  app: ReturnType<typeof createApp>,
  env: Record<string, string>,
): Promise<Response> {
  return app.request('http://localhost/api/recommendations/metrics', {}, env);
}

describe('MLOps recommender metrics', () => {
  it('fetches /v1/recommendations/metrics with both credentials and returns the projected camelCase payload', async () => {
    const { fetchFn, calls } = makeMlopsFetch();
    const app = createApp({ fetchFn });
    const env = mlopsEnv('https://mlops-t8-live.example.test');

    const res = await getMetrics(app, env);

    expect(res.status).toBe(200);
    const body = RecommendationsMetricsResponseSchema.parse(await res.json());
    expect(body).toEqual(EXPECTED_PROJECTION);

    expect(calls).toHaveLength(1);
    const metricsCall = calls[0]!;
    expect(metricsCall.url).toBe('https://mlops-t8-live.example.test/v1/recommendations/metrics');
    expect(metricsCall.method).toBe('GET');
    expect(metricsCall.headers['authorization']).toBe('Bearer app-bearer-token');
    expect(metricsCall.headers['cf-access-client-id']).toBe('access-client-id');
    expect(metricsCall.headers['cf-access-client-secret']).toBe('access-client-secret');
  });

  it('maps an upstream 404 metrics_unavailable to the 404 metrics_unavailable ApiError', async () => {
    const { fetchFn } = makeMlopsFetch({ status: 404 });
    const app = createApp({ fetchFn });

    const res = await getMetrics(app, mlopsEnv('https://mlops-t8-404.example.test'));

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: 'MLOps recommender metrics are not available.',
      code: 'metrics_unavailable',
    });
  });

  it('returns 404 metrics_unavailable with zero upstream calls when MLOps is not configured', async () => {
    const { fetchFn, calls } = makeMlopsFetch();
    const app = createApp({ fetchFn });

    const res = await getMetrics(app, { APP_ENV: 'test' });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: 'MLOps recommender metrics are not available.',
      code: 'metrics_unavailable',
    });
    expect(calls).toHaveLength(0);
  });

  it('caches the recommender metrics document across requests for the same service', async () => {
    const { fetchFn, calls } = makeMlopsFetch();
    const app = createApp({ fetchFn });
    const env = mlopsEnv('https://mlops-t8-cache.example.test');

    const first = await getMetrics(app, env);
    const second = await getMetrics(app, env);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(calls).toHaveLength(1);
  });

  it('maps a malformed upstream document to 502 MLOPS_INVALID_RESPONSE', async () => {
    const malformed = makeRawMetricsDocument();
    const { fetchFn } = makeMlopsFetch({
      document: {
        ...malformed,
        ct_ai_gates: { temporal_leakage_gate: malformed.ct_ai_gates.temporal_leakage_gate },
      },
    });
    const app = createApp({ fetchFn });

    const res = await getMetrics(app, mlopsEnv('https://mlops-t8-invalid.example.test'));

    expect(res.status).toBe(502);
    const body = (await res.json()) as { code?: string; error?: string };
    expect(body.code).toBe('MLOPS_INVALID_RESPONSE');
  });
});
