import type {
  SentimentAnalyzeRequest,
  SentimentAnalyzeResponse,
  SentimentModelMetrics,
} from '@ml-movie/contracts';
import type { SentimentProvider } from '../ports/sentiment-provider.js';

export const ACL_IMDB_PREVIEW_METRICS: SentimentModelMetrics = {
  dataset: 'ACL-IMDB (25k test split)',
  splitSize: 25000,
  precision: 0.9141,
  recall: 0.902,
  f1: 0.908,
  accuracy: 0.9086,
  confusionMatrix: {
    tp: 11275,
    fp: 1060,
    fn: 1225,
    tn: 11440,
  },
};

const POSITIVE_TOKENS = [
  'amazing',
  'awesome',
  'best',
  'brilliant',
  'compelling',
  'excellent',
  'extraordinary',
  'fantastic',
  'favorite',
  'great',
  'incredible',
  'love',
  'loved',
  'masterpiece',
  'monumental',
  'outstanding',
  'perfect',
  'phenomenal',
  'stunning',
  'superb',
  'unforgettable',
  'wonderful',
  'excelente',
  'increible',
  'buena',
  'bueno',
  'maravillosa',
  'obra maestra',
  'genial',
];

const NEGATIVE_TOKENS = [
  'awful',
  'bad',
  'boring',
  'disappointing',
  'disaster',
  'dull',
  'forgettable',
  'hate',
  'hated',
  'horrible',
  'mediocre',
  'mess',
  'poor',
  'predictable',
  'shallow',
  'slow',
  'terrible',
  'trash',
  'waste',
  'weak',
  'worst',
  'aburrida',
  'horrible',
  'mala',
  'malo',
  'pesima',
  'decepcionante',
];

export function createStubSentimentAdapter(): SentimentProvider {
  return {
    async analyze(input: SentimentAnalyzeRequest): Promise<SentimentAnalyzeResponse> {
      const normalized = input.reviewText.toLowerCase();

      let positiveHits = 0;
      for (const token of POSITIVE_TOKENS) {
        if (normalized.includes(token)) {
          positiveHits += 1;
        }
      }

      let negativeHits = 0;
      for (const token of NEGATIVE_TOKENS) {
        if (normalized.includes(token)) {
          negativeHits += 1;
        }
      }

      const isPositive = positiveHits >= negativeHits;
      const dominantHits = isPositive ? positiveHits : negativeHits;
      const margin = Math.abs(positiveHits - negativeHits);

      const confidence = Number(
        Math.min(0.96, 0.74 + dominantHits * 0.05 + margin * 0.03).toFixed(2),
      );

      return {
        label: isPositive ? 'positive' : 'negative',
        confidence,
        polarityScore: isPositive ? confidence : Number((-confidence).toFixed(2)),
        provider: 'stub',
        modelName: 'acl-imdb-preview-stub',
        latencyMs: 12,
        metrics: ACL_IMDB_PREVIEW_METRICS,
      };
    },
  };
}
