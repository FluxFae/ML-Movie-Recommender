import { Hono } from 'hono';
import { HealthResponseSchema } from '@ml-movie/contracts';
import { APP_SERVICE_NAME, APP_VERSION } from '../app-info.js';
import { createMlopsClient, MlopsError } from '../services/mlops-client.js';
import { readMlopsConfig } from '../services/mlops-config.js';
import type { AppEnv } from '../types/env.js';

export const MLOPS_HEALTH_TIMEOUT_MS = 1500;

interface MlopsHealth {
  configured: boolean;
  ready?: boolean;
  pending?: string[];
}

function extractNotReadyPending(body: unknown): string[] | undefined {
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }
  const candidate = body as { status?: unknown; pending?: unknown };
  if (candidate.status !== 'not_ready' || !Array.isArray(candidate.pending)) {
    return undefined;
  }
  if (!candidate.pending.every((item): item is string => typeof item === 'string')) {
    return undefined;
  }
  return candidate.pending;
}

function extractReadyPending(payload: unknown): string[] | undefined {
  if (typeof payload !== 'object' || payload === null) {
    return undefined;
  }
  const candidate = payload as { status?: unknown; pending?: unknown };
  if (candidate.status !== 'ready') {
    return undefined;
  }
  if (!Array.isArray(candidate.pending)) {
    return [];
  }
  if (!candidate.pending.every((item): item is string => typeof item === 'string')) {
    return [];
  }
  return candidate.pending;
}

async function probeMlops(env: AppEnv['Bindings']): Promise<MlopsHealth> {
  const config = readMlopsConfig(env);
  if (!config) {
    return { configured: false };
  }

  const client = createMlopsClient({ ...config, timeoutMs: MLOPS_HEALTH_TIMEOUT_MS });
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const payload = await Promise.race([
      client.request('GET', '/ready'),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new MlopsError(
              'mlops_timeout',
              `MLOps request GET /ready timed out after ${MLOPS_HEALTH_TIMEOUT_MS} ms.`,
              0,
            ),
          );
        }, MLOPS_HEALTH_TIMEOUT_MS);
      }),
    ]);
    const readyPending = extractReadyPending(payload);
    if (readyPending !== undefined) {
      return { configured: true, ready: true, pending: readyPending };
    }
    return { configured: true, ready: false };
  } catch (error) {
    if (error instanceof MlopsError && error.status === 503) {
      const pending = extractNotReadyPending(error.body);
      if (pending !== undefined) {
        return { configured: true, ready: false, pending };
      }
    }
    return { configured: true, ready: false };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export const healthRoutes = new Hono<AppEnv>();

healthRoutes.get('/', async (c) => {
  const mlops = await probeMlops(c.env);
  const payload = HealthResponseSchema.parse({
    status: 'ok',
    service: APP_SERVICE_NAME,
    version: APP_VERSION,
    environment: c.env.APP_ENV ?? 'development',
    tmdbConfigured: Boolean(c.env.TMDB_READ_TOKEN?.trim()),
    timestamp: new Date().toISOString(),
    mlops,
  });

  return c.json(payload, 200);
});
