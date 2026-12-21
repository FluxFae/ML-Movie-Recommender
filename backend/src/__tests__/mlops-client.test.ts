import { describe, expect, it } from 'vitest';
import { readMlopsConfig, MLOPS_DEFAULT_TIMEOUT_MS } from '../services/mlops-config.js';
import { createMlopsClient, MlopsError } from '../services/mlops-client.js';

interface CapturedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

function makeFetch(handler: (captured: CapturedRequest) => Promise<Response> | Response): {
  fetchFn: typeof fetch;
  calls: CapturedRequest[];
} {
  const calls: CapturedRequest[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    const rawHeaders = new Headers(init?.headers);
    rawHeaders.forEach((value, key) => {
      headers[key] = value;
    });
    const captured: CapturedRequest = {
      url: typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
      method: init?.method ?? 'GET',
      headers,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(captured);
    return handler(captured);
  }) as typeof fetch;
  return { fetchFn, calls };
}

const BASE_CONFIG = {
  baseUrl: 'https://mlops.example.test/',
  apiKey: 'app-bearer-token',
  accessClientId: 'access-client-id',
  accessClientSecret: 'access-client-secret',
  timeoutMs: 250,
};

describe('readMlopsConfig', () => {
  it('returns null unless both base URL and API key are present', () => {
    expect(readMlopsConfig({})).toBeNull();
    expect(readMlopsConfig({ MLOPS_BASE_URL: 'https://mlops.example.test' })).toBeNull();
    expect(readMlopsConfig({ MLOPS_API_KEY: 'token' })).toBeNull();
    expect(readMlopsConfig({ MLOPS_BASE_URL: '   ', MLOPS_API_KEY: 'token' })).toBeNull();
  });

  it('trims values and carries optional Access credentials', () => {
    expect(
      readMlopsConfig({
        MLOPS_BASE_URL: ' https://mlops.example.test ',
        MLOPS_API_KEY: ' token ',
        MLOPS_CF_ACCESS_CLIENT_ID: ' id ',
        MLOPS_CF_ACCESS_CLIENT_SECRET: ' secret ',
      }),
    ).toEqual({
      baseUrl: 'https://mlops.example.test',
      apiKey: 'token',
      accessClientId: 'id',
      accessClientSecret: 'secret',
      timeoutMs: MLOPS_DEFAULT_TIMEOUT_MS,
    });

    expect(
      readMlopsConfig({ MLOPS_BASE_URL: 'https://mlops.example.test', MLOPS_API_KEY: 'token' }),
    ).toEqual({
      baseUrl: 'https://mlops.example.test',
      apiKey: 'token',
      timeoutMs: MLOPS_DEFAULT_TIMEOUT_MS,
    });
  });
});

describe('createMlopsClient', () => {
  it('sends both credentials in series and returns the parsed JSON payload', async () => {
    const { fetchFn, calls } = makeFetch(
      () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    const client = createMlopsClient(BASE_CONFIG, fetchFn);

    const payload = await client.request('POST', '/v1/chat', { top_k: 3 });

    expect(payload).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    const call = calls[0]!;
    expect(call.url).toBe('https://mlops.example.test/v1/chat');
    expect(call.method).toBe('POST');
    expect(call.headers['authorization']).toBe('Bearer app-bearer-token');
    expect(call.headers['cf-access-client-id']).toBe('access-client-id');
    expect(call.headers['cf-access-client-secret']).toBe('access-client-secret');
    expect(call.headers['content-type']).toBe('application/json');
    expect(call.body).toEqual({ top_k: 3 });
  });

  it('omits Access headers when Access credentials are not configured', async () => {
    const { fetchFn, calls } = makeFetch(() => new Response('{"ok":true}', { status: 200 }));
    const client = createMlopsClient(
      { baseUrl: 'https://mlops.example.test', apiKey: 'token', timeoutMs: 250 },
      fetchFn,
    );

    await client.request('GET', '/health');

    expect(calls[0]!.headers['authorization']).toBe('Bearer token');
    expect(calls[0]!.headers['cf-access-client-id']).toBeUndefined();
    expect(calls[0]!.headers['cf-access-client-secret']).toBeUndefined();
  });

  it('flattens the snake_case error envelope into a typed MlopsError', async () => {
    const { fetchFn } = makeFetch(
      () =>
        new Response(
          JSON.stringify({
            error: { code: 'generation_unavailable', message: 'Generator is temporarily down.' },
          }),
          { status: 503 },
        ),
    );
    const client = createMlopsClient(BASE_CONFIG, fetchFn);

    const error = await client.request('POST', '/v1/chat', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(MlopsError);
    const mlopsError = error as MlopsError;
    expect(mlopsError.code).toBe('generation_unavailable');
    expect(mlopsError.message).toBe('Generator is temporarily down.');
    expect(mlopsError.status).toBe(503);
  });

  it('reports a typed timeout when the upstream does not answer in time', async () => {
    const fetchFn = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      })) as typeof fetch;
    const client = createMlopsClient(BASE_CONFIG, fetchFn);

    const error = await client.request('GET', '/ready').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(MlopsError);
    expect((error as MlopsError).code).toBe('mlops_timeout');
  });

  it('reports a typed error when a 2xx body is not valid JSON', async () => {
    const { fetchFn } = makeFetch(() => new Response('<html>gateway</html>', { status: 200 }));
    const client = createMlopsClient(BASE_CONFIG, fetchFn);

    const error = await client.request('GET', '/health').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(MlopsError);
    expect((error as MlopsError).code).toBe('mlops_invalid_response');
  });
});
