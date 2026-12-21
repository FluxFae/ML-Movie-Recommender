import { describe, expect, it } from 'vitest';
import { ChatResponseSchema } from '@ml-movie/contracts';
import { createMlopsChatAdapter } from '../adapters/mlops-chat-adapter.js';
import { createApp } from '../app.js';
import { createMlopsClient, MlopsError } from '../services/mlops-client.js';

interface CapturedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

const REFUSAL_SENTENCE =
  'There is no indexed plot that answers this question, so there is nothing grounded to report.';

function chatWirePayload(options: { omitProvider?: boolean } = {}) {
  const payload: Record<string, unknown> = {
    reply: 'Ocean’s Eleven is a heist comedy led by Danny Ocean.',
    recommended_movie_ids: [161],
    retrieved_chunks: [
      {
        chunk_id: 'mmd-v1:161:0',
        tmdb_id: 161,
        movie_title: "Ocean's Eleven",
        section_label: 'Plot',
        excerpt: 'Danny Ocean assembles a crew to rob three casinos.',
        similarity_score: 0.71,
        token_count: 118,
        source_corpus: 'mmd-v1',
      },
    ],
    retrieval: {
      vector_store: 'mmd-v1',
      top_k: 3,
      latency_ms: 1100.0,
      join_key: 'tmdb_id',
    },
    model_version: {
      embedding: '@cf/google/embeddinggemma-2',
      generator: 'DeepSeek-V4.1-Flash-1214',
    },
  };
  if (!options.omitProvider) {
    payload.provider = 'llm';
  }
  return payload;
}

function makeChatFetch(
  options: {
    transientFailures?: number;
    failureCode?: string;
    failureStatus?: number;
    omitProvider?: boolean;
    reply?: string;
  } = {},
) {
  const calls: CapturedCall[] = [];
  let remainingTransient = options.transientFailures ?? 0;

  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({
      url,
      method: init?.method ?? 'GET',
      headers,
      body:
        typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {},
    });

    if (remainingTransient > 0) {
      remainingTransient -= 1;
      return new Response(
        JSON.stringify({
          error: {
            code: options.failureCode ?? 'generation_unavailable',
            message: 'The generator is temporarily unavailable.',
          },
        }),
        { status: options.failureStatus ?? 503 },
      );
    }

    const payload = chatWirePayload({ omitProvider: options.omitProvider });
    if (options.reply !== undefined) {
      payload.reply = options.reply;
    }
    return new Response(JSON.stringify(payload), { status: 200 });
  }) as typeof fetch;

  return { fetchFn, calls };
}

const BASE_ENV: Record<string, string> = { APP_ENV: 'test' };

function mlopsEnv(): Record<string, string> {
  return {
    ...BASE_ENV,
    MLOPS_BASE_URL: 'https://mlops-chat.example.test',
    MLOPS_API_KEY: 'app-bearer-token',
    MLOPS_CF_ACCESS_CLIENT_ID: 'access-client-id',
    MLOPS_CF_ACCESS_CLIENT_SECRET: 'access-client-secret',
  };
}

async function sendChat(
  app: ReturnType<typeof createApp>,
  env: Record<string, string>,
  body: Record<string, unknown>,
) {
  const res = await app.request(
    'http://localhost/api/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    env,
  );
  return { res, json: (await res.json()) as Record<string, unknown> };
}

describe('MLOps chat adapter', () => {
  it('translates topK to top_k, sends both credentials and projects the wire payload', async () => {
    const { fetchFn, calls } = makeChatFetch();
    const app = createApp({ fetchFn });

    const { res, json } = await sendChat(app, mlopsEnv(), {
      movieId: 161,
      topK: 4,
      messages: [{ role: 'user', content: "What is Ocean's Eleven about?" }],
    });

    expect(res.status).toBe(200);
    const chat = ChatResponseSchema.parse(json);
    expect(chat).toEqual({
      reply: 'Ocean’s Eleven is a heist comedy led by Danny Ocean.',
      provider: 'llm',
      recommendedMovieIds: [161],
      retrievedChunks: [
        {
          chunkId: 'mmd-v1:161:0',
          tmdbId: 161,
          movieTitle: "Ocean's Eleven",
          sectionLabel: 'Plot',
          excerpt: 'Danny Ocean assembles a crew to rob three casinos.',
          similarityScore: 0.71,
          tokenCount: 118,
          sourceCorpus: 'mmd-v1',
        },
      ],
      retrieval: {
        vectorStore: 'mmd-v1',
        topK: 3,
        latencyMs: 1100.0,
        joinKey: 'tmdb_id',
      },
    });

    expect(calls).toHaveLength(1);
    const call = calls[0]!;
    expect(call.url).toBe('https://mlops-chat.example.test/v1/chat');
    expect(call.method).toBe('POST');
    expect(call.body).toEqual({
      movie_id: 161,
      top_k: 4,
      messages: [{ role: 'user', content: "What is Ocean's Eleven about?" }],
    });
    expect(call.body).not.toHaveProperty('topK');
    expect(call.headers['authorization']).toBe('Bearer app-bearer-token');
    expect(call.headers['cf-access-client-id']).toBe('access-client-id');
    expect(call.headers['cf-access-client-secret']).toBe('access-client-secret');
  });

  it('omits movie_id when the request has no focused movie', async () => {
    const { fetchFn, calls } = makeChatFetch();
    const app = createApp({ fetchFn });

    const { res } = await sendChat(app, mlopsEnv(), {
      messages: [{ role: 'user', content: 'What movie ends with a spinning top?' }],
    });

    expect(res.status).toBe(200);
    expect(calls[0]!.body).toEqual({
      top_k: 3,
      messages: [{ role: 'user', content: 'What movie ends with a spinning top?' }],
    });
    expect(calls[0]!.body).not.toHaveProperty('movie_id');
  });

  it('retries once on a transient 503 code and succeeds on the retry', async () => {
    const { fetchFn, calls } = makeChatFetch({ transientFailures: 1 });
    const app = createApp({ fetchFn });

    const { res, json } = await sendChat(app, mlopsEnv(), {
      messages: [{ role: 'user', content: 'Tell me about Inception.' }],
    });

    expect(res.status).toBe(200);
    expect(ChatResponseSchema.parse(json).provider).toBe('llm');
    expect(calls).toHaveLength(2);
  });

  it('does not retry a 4xx or a non-transient 503 code', async () => {
    const client422 = makeChatFetch({
      transientFailures: 1,
      failureCode: 'invalid_request',
      failureStatus: 422,
    });
    const app422 = createApp({ fetchFn: client422.fetchFn });
    const first = await sendChat(app422, mlopsEnv(), {
      messages: [{ role: 'user', content: 'Hi' }],
    });
    expect(first.res.status).not.toBe(200);
    expect(client422.calls).toHaveLength(1);

    const client503 = makeChatFetch({ transientFailures: 1, failureCode: 'model_not_loaded' });
    const app503 = createApp({ fetchFn: client503.fetchFn });
    const second = await sendChat(app503, mlopsEnv(), {
      messages: [{ role: 'user', content: 'Hi' }],
    });
    expect(second.res.status).not.toBe(200);
    expect(client503.calls).toHaveLength(1);
  });

  it('passes the documented refusal sentence through verbatim', async () => {
    const { fetchFn } = makeChatFetch({ reply: REFUSAL_SENTENCE });
    const app = createApp({ fetchFn });

    const { res, json } = await sendChat(app, mlopsEnv(), {
      messages: [{ role: 'user', content: 'Who directed the 1994 remake of Breathless?' }],
    });

    expect(res.status).toBe(200);
    expect(ChatResponseSchema.parse(json).reply).toBe(REFUSAL_SENTENCE);
  });

  it('rejects a chat payload without the provider label as a malformed upstream response', async () => {
    const { fetchFn } = makeChatFetch({ omitProvider: true });
    const client = createMlopsClient(
      { baseUrl: 'https://mlops-chat.example.test', apiKey: 'token', timeoutMs: 1000 },
      fetchFn,
    );
    const adapter = createMlopsChatAdapter(client);

    const error = await adapter
      .reply({
        topK: 3,
        messages: [{ role: 'user', content: 'Hi' }],
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(MlopsError);
    expect((error as MlopsError).code).toBe('mlops_invalid_response');
  });

  it('keeps the stub adapter when the MLOps service is not configured', async () => {
    const { fetchFn, calls } = makeChatFetch();
    const app = createApp({ fetchFn });

    const { res, json } = await sendChat(app, BASE_ENV, {
      messages: [{ role: 'user', content: 'Explain the ending of Inception' }],
    });

    expect(res.status).toBe(200);
    expect(ChatResponseSchema.parse(json).provider).toBe('stub');
    expect(calls).toHaveLength(0);
  });
});
