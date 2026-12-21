import { describe, expect, it } from 'vitest';
import { SentimentAnalyzeResponseSchema } from '@ml-movie/contracts';
import { ACL_IMDB_PREVIEW_METRICS } from '../adapters/stub-sentiment-adapter.js';
import { createApp } from '../app.js';

interface CapturedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

function makeMlopsFetch(options: { metricsStatus?: number } = {}): {
  fetchFn: typeof fetch;
  calls: CapturedCall[];
} {
  const calls: CapturedCall[] = [];
  const metricsDocument = {
    dataset: { name: 'ACL-IMDB', test_total: 25000 },
    models: {
      onnx_int8: {
        precision: 0.9276,
        recall: 0.9274,
        f1: 0.9275,
        accuracy: 0.9276,
        confusion_matrix: { tp: 11380, fp: 870, fn: 920, tn: 11830 },
      },
    },
  };

  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const body =
      typeof init?.body === 'string' ? (JSON.parse(init.body) as { text?: string }) : undefined;
    calls.push({ url, method: init?.method ?? 'GET', headers, body });

    if (url.endsWith('/metrics')) {
      if (options.metricsStatus === 404) {
        return new Response(
          JSON.stringify({
            error: { code: 'metrics_unavailable', message: 'metrics are not mounted' },
          }),
          { status: 404 },
        );
      }
      return new Response(JSON.stringify(metricsDocument), { status: 200 });
    }

    if (url.endsWith('/v1/sentiment')) {
      const text = body?.text ?? '';
      const positive = !text.toLowerCase().includes('boring');
      return new Response(
        JSON.stringify({
          label: positive ? 'positive' : 'negative',
          label_id: positive ? 1 : 0,
          confidence: positive ? 0.9967 : 0.8123,
          probabilities: positive
            ? { negative: 0.0033, positive: 0.9967 }
            : { negative: 0.8123, positive: 0.1877 },
          latency_ms: 16.2,
          model_version: 'movie-review-sentiment-onnx-int8@0abe175',
        }),
        { status: 200 },
      );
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

async function analyze(
  app: ReturnType<typeof createApp>,
  env: Record<string, string>,
  text: string,
) {
  const res = await app.request(
    'http://localhost/api/sentiment/analyze',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewText: text }),
    },
    env,
  );
  return { res, body: SentimentAnalyzeResponseSchema.parse(await res.json()) };
}

describe('MLOps sentiment adapter', () => {
  it('posts review text to /v1/sentiment with both credentials and projects the response', async () => {
    const { fetchFn, calls } = makeMlopsFetch();
    const app = createApp({ fetchFn });
    const env = mlopsEnv('https://mlops-t1.example.test');

    const { res, body } = await analyze(app, env, 'An extraordinary masterpiece');

    expect(res.status).toBe(200);
    expect(body).toEqual({
      label: 'positive',
      confidence: 0.9967,
      polarityScore: 0.9967,
      provider: 'slm',
      modelName: 'movie-review-sentiment-onnx-int8@0abe175',
      latencyMs: 16.2,
      metrics: {
        dataset: 'ACL-IMDB',
        splitSize: 25000,
        precision: 0.9276,
        recall: 0.9274,
        f1: 0.9275,
        accuracy: 0.9276,
        confusionMatrix: { tp: 11380, fp: 870, fn: 920, tn: 11830 },
      },
    });

    const sentimentCall = calls.find((call) => call.url.endsWith('/v1/sentiment'))!;
    expect(sentimentCall.method).toBe('POST');
    expect(sentimentCall.body).toEqual({ text: 'An extraordinary masterpiece' });
    expect(sentimentCall.headers['authorization']).toBe('Bearer app-bearer-token');
    expect(sentimentCall.headers['cf-access-client-id']).toBe('access-client-id');
    expect(sentimentCall.headers['cf-access-client-secret']).toBe('access-client-secret');

    const metricsCall = calls.find((call) => call.url.endsWith('/metrics'))!;
    expect(metricsCall.headers['authorization']).toBe('Bearer app-bearer-token');
    expect(metricsCall.headers['cf-access-client-id']).toBe('access-client-id');
  });

  it('derives a negative polarityScore from a negative label', async () => {
    const { fetchFn } = makeMlopsFetch();
    const app = createApp({ fetchFn });

    const { body } = await analyze(app, mlopsEnv('https://mlops-t2.example.test'), 'a boring film');

    expect(body.label).toBe('negative');
    expect(body.confidence).toBe(0.8123);
    expect(body.polarityScore).toBe(-0.8123);
  });

  it('keeps the preview metrics when /metrics answers 404 metrics_unavailable', async () => {
    const { fetchFn } = makeMlopsFetch({ metricsStatus: 404 });
    const app = createApp({ fetchFn });

    const { res, body } = await analyze(
      app,
      mlopsEnv('https://mlops-t3.example.test'),
      'great pace',
    );

    expect(res.status).toBe(200);
    expect(body.provider).toBe('slm');
    expect(body.metrics).toEqual(ACL_IMDB_PREVIEW_METRICS);
  });

  it('fetches the metrics document once across analyses for the same service', async () => {
    const { fetchFn, calls } = makeMlopsFetch();
    const app = createApp({ fetchFn });
    const env = mlopsEnv('https://mlops-t4.example.test');

    await analyze(app, env, 'great one');
    await analyze(app, env, 'great two');

    expect(calls.filter((call) => call.url.endsWith('/metrics'))).toHaveLength(1);
    expect(calls.filter((call) => call.url.endsWith('/v1/sentiment'))).toHaveLength(2);
  });

  it('keeps the stub adapter when the MLOps service is not configured', async () => {
    const { fetchFn, calls } = makeMlopsFetch();
    const app = createApp({ fetchFn });

    const { body } = await analyze(app, { APP_ENV: 'test' }, 'great film');

    expect(body.provider).toBe('stub');
    expect(calls).toHaveLength(0);
  });
});
