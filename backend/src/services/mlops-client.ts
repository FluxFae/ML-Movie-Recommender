import type { MlopsConfig } from './mlops-config.js';

export class MlopsError extends Error {
  readonly code: string;
  readonly status: number;
  readonly body?: unknown;

  constructor(code: string, message: string, status: number, body?: unknown) {
    super(message);
    this.name = 'MlopsError';
    this.code = code;
    this.status = status;
    this.body = body;
  }
}

export interface MlopsClient {
  readonly baseUrl: string;
  request<T = unknown>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T>;
}

function extractErrorEnvelope(payload: unknown): { code: string; message: string } | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  const envelope = (payload as { error?: unknown }).error;
  if (typeof envelope !== 'object' || envelope === null) {
    return null;
  }
  const { code, message } = envelope as { code?: unknown; message?: unknown };
  if (typeof code !== 'string' || typeof message !== 'string') {
    return null;
  }
  return { code, message };
}

export function createMlopsClient(config: MlopsConfig, fetchFn: typeof fetch = fetch): MlopsClient {
  const baseUrl = config.baseUrl.replace(/\/+$/, '');

  return {
    baseUrl,
    async request<T = unknown>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      };
      if (config.accessClientId && config.accessClientSecret) {
        headers['CF-Access-Client-Id'] = config.accessClientId;
        headers['CF-Access-Client-Secret'] = config.accessClientSecret;
      }

      const init: RequestInit = { method, headers };
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(body);
      }

      const controller = new AbortController();
      init.signal = controller.signal;
      const timer = setTimeout(() => controller.abort(), config.timeoutMs);

      let response: Response;
      try {
        response = await fetchFn(`${baseUrl}${path}`, init);
      } catch (error) {
        if (controller.signal.aborted) {
          throw new MlopsError(
            'mlops_timeout',
            `MLOps request ${method} ${path} timed out after ${config.timeoutMs} ms.`,
            0,
          );
        }
        const detail = error instanceof Error ? error.message : 'unknown transport failure';
        throw new MlopsError('mlops_unreachable', `MLOps request failed: ${detail}`, 0);
      } finally {
        clearTimeout(timer);
      }

      const text = await response.text();
      let payload: unknown;
      let parsed = false;
      try {
        payload = text.length > 0 ? JSON.parse(text) : null;
        parsed = true;
      } catch {
        parsed = false;
      }

      if (!response.ok) {
        const body = parsed ? payload : undefined;
        const envelope = parsed ? extractErrorEnvelope(payload) : null;
        if (envelope) {
          throw new MlopsError(envelope.code, envelope.message, response.status, body);
        }
        throw new MlopsError(
          `mlops_http_${response.status}`,
          `MLOps answered HTTP ${response.status} on ${method} ${path}.`,
          response.status,
          body,
        );
      }

      if (!parsed) {
        throw new MlopsError(
          'mlops_invalid_response',
          `MLOps answered HTTP ${response.status} on ${method} ${path} with a non-JSON body.`,
          response.status,
        );
      }

      return payload as T;
    },
  };
}
