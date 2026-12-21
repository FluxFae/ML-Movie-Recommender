import { z } from 'zod';
import type {
  SentimentAnalyzeRequest,
  SentimentAnalyzeResponse,
  SentimentModelMetrics,
} from '@ml-movie/contracts';
import type { SentimentProvider } from '../ports/sentiment-provider.js';
import { MlopsError, type MlopsClient } from '../services/mlops-client.js';
import { ACL_IMDB_PREVIEW_METRICS } from './stub-sentiment-adapter.js';

export const MLOPS_METRICS_CACHE_TTL_MS = 5 * 60 * 1000;

const SentimentWireSchema = z.object({
  label: z.enum(['positive', 'negative']),
  confidence: z.number().min(0.5).max(1),
  latency_ms: z.number().nonnegative(),
  model_version: z.string().min(1),
});

const SentimentMetricsDocumentSchema = z.object({
  dataset: z.object({
    name: z.string().min(1),
    test_total: z.number().int().positive(),
  }),
  models: z.record(
    z.string(),
    z.object({
      precision: z.number(),
      recall: z.number(),
      f1: z.number(),
      accuracy: z.number(),
      confusion_matrix: z.object({
        tp: z.number().int().nonnegative(),
        fp: z.number().int().nonnegative(),
        fn: z.number().int().nonnegative(),
        tn: z.number().int().nonnegative(),
      }),
    }),
  ),
});

export type SentimentWirePayload = z.infer<typeof SentimentWireSchema>;
export type SentimentMetricsDocument = z.infer<typeof SentimentMetricsDocumentSchema>;

interface MetricsCacheEntry {
  metrics: SentimentModelMetrics;
  expiresAt: number;
}

const metricsCache = new Map<string, MetricsCacheEntry>();

function invalidUpstream(detail: string): MlopsError {
  return new MlopsError(
    'mlops_invalid_response',
    `MLOps sentiment payload is invalid: ${detail}`,
    200,
  );
}

export function projectSentimentMetrics(
  document: SentimentMetricsDocument,
  modelKey = 'onnx_int8',
): SentimentModelMetrics {
  const model = document.models[modelKey];
  if (!model) {
    throw invalidUpstream(`missing model metrics '${modelKey}'`);
  }
  const confusion = model.confusion_matrix;
  return {
    dataset: document.dataset.name,
    splitSize: document.dataset.test_total,
    precision: model.precision,
    recall: model.recall,
    f1: model.f1,
    accuracy: model.accuracy,
    confusionMatrix: { tp: confusion.tp, fp: confusion.fp, fn: confusion.fn, tn: confusion.tn },
  };
}

export function projectSentiment(
  wire: SentimentWirePayload,
  metrics: SentimentModelMetrics,
): SentimentAnalyzeResponse {
  return {
    label: wire.label,
    confidence: wire.confidence,
    polarityScore: wire.label === 'positive' ? wire.confidence : -wire.confidence,
    provider: 'slm',
    modelName: wire.model_version,
    latencyMs: wire.latency_ms,
    metrics,
  };
}

async function loadMetrics(client: MlopsClient): Promise<SentimentModelMetrics | null> {
  const cached = metricsCache.get(client.baseUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.metrics;
  }

  let document: unknown;
  try {
    document = await client.request('GET', '/metrics');
  } catch (error) {
    if (error instanceof MlopsError && error.code === 'metrics_unavailable') {
      return null;
    }
    throw error;
  }

  const parsed = SentimentMetricsDocumentSchema.safeParse(document);
  if (!parsed.success) {
    throw invalidUpstream('metrics document does not match the pinned schema');
  }
  const metrics = projectSentimentMetrics(parsed.data);
  metricsCache.set(client.baseUrl, {
    metrics,
    expiresAt: Date.now() + MLOPS_METRICS_CACHE_TTL_MS,
  });
  return metrics;
}

export function createMlopsSentimentAdapter(client: MlopsClient): SentimentProvider {
  return {
    async analyze(input: SentimentAnalyzeRequest): Promise<SentimentAnalyzeResponse> {
      const raw = await client.request('POST', '/v1/sentiment', { text: input.reviewText });
      const parsed = SentimentWireSchema.safeParse(raw);
      if (!parsed.success) {
        throw invalidUpstream('sentiment response does not match the pinned wire shape');
      }
      const metrics = (await loadMetrics(client)) ?? ACL_IMDB_PREVIEW_METRICS;
      return projectSentiment(parsed.data, metrics);
    },
  };
}
