import { describe, expect, it } from 'vitest';
import { ApiErrorSchema, SentimentAnalyzeResponseSchema } from '@ml-movie/contracts';
import { ACL_IMDB_PREVIEW_METRICS } from '../adapters/stub-sentiment-adapter.js';
import { createApp } from '../app.js';

describe('backend sentiment analysis endpoint', () => {
  it('classifies positive and negative reviews and returns consistent ACL-IMDB metrics', async () => {
    const app = createApp();
    const env = { APP_ENV: 'test' };

    const posRes = await app.request(
      'http://localhost/api/sentiment/analyze',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieId: 693134,
          reviewText: 'An extraordinary masterpiece with stunning cinematography and great score.',
        }),
      },
      env,
    );

    expect(posRes.status).toBe(200);
    const pos = SentimentAnalyzeResponseSchema.parse(await posRes.json());
    expect(pos.label).toBe('positive');
    expect(pos.confidence).toBeGreaterThanOrEqual(0.74);
    expect(pos.polarityScore).toBe(pos.confidence);
    expect(pos.provider).toBe('stub');
    expect(pos.metrics.dataset).toBe('ACL-IMDB (25k test split)');

    const { tp, fp, fn, tn } = pos.metrics.confusionMatrix;
    expect(tp + fp + fn + tn).toBe(pos.metrics.splitSize);
    expect(pos.metrics.precision).toBeCloseTo(tp / (tp + fp), 3);
    expect(pos.metrics.recall).toBeCloseTo(tp / (tp + fn), 3);

    const negRes = await app.request(
      'http://localhost/api/sentiment/analyze',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieId: 693134,
          reviewText: 'Boring, awful pacing and the worst dialogue of the year.',
        }),
      },
      env,
    );

    expect(negRes.status).toBe(200);
    const neg = SentimentAnalyzeResponseSchema.parse(await negRes.json());
    expect(neg.label).toBe('negative');
    expect(neg.polarityScore).toBeLessThan(0);
  });

  it('validates input payloads and supports custom injected SentimentProvider', async () => {
    const app = createApp({
      sentimentProvider: {
        async analyze() {
          return {
            label: 'positive',
            confidence: 0.94,
            polarityScore: 0.94,
            provider: 'slm',
            modelName: 'distilbert-acl-imdb-v1',
            latencyMs: 28,
            metrics: ACL_IMDB_PREVIEW_METRICS,
          };
        },
      },
    });

    const customRes = await app.request(
      'http://localhost/api/sentiment/analyze',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewText: 'Great film!' }),
      },
      { APP_ENV: 'test' },
    );
    expect(customRes.status).toBe(200);
    const parsed = SentimentAnalyzeResponseSchema.parse(await customRes.json());
    expect(parsed.provider).toBe('slm');
    expect(parsed.modelName).toBe('distilbert-acl-imdb-v1');

    const emptyRes = await app.request(
      'http://localhost/api/sentiment/analyze',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewText: '   ' }),
      },
      { APP_ENV: 'test' },
    );
    expect(emptyRes.status).toBe(400);
    expect(ApiErrorSchema.parse(await emptyRes.json()).code).toBe('VALIDATION_ERROR');

    const badJsonRes = await app.request(
      'http://localhost/api/sentiment/analyze',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid',
      },
      { APP_ENV: 'test' },
    );
    expect(badJsonRes.status).toBe(400);
    expect(ApiErrorSchema.parse(await badJsonRes.json()).code).toBe('HTTP_400');
  });
});
