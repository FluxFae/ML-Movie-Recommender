import { Hono } from 'hono';
import {
  MlopsStatusReportSchema,
  StatusResponseSchema,
  type StatusResponse,
} from '@ml-movie/contracts';
import { APP_SERVICE_NAME, APP_VERSION } from '../app-info.js';
import {
  CACHE_TTL_STATUS_SECONDS,
  getDefaultEdgeCache,
  withEdgeCache,
  type CacheLike,
} from '../services/edge-cache.js';
import { createMlopsClient, MlopsError } from '../services/mlops-client.js';
import { readMlopsConfig } from '../services/mlops-config.js';
import type { AppEnv } from '../types/env.js';

export const MLOPS_STATUS_TIMEOUT_MS = 5000;

/** Browser freshness for the monitoring view, kept below the edge cache TTL to avoid staleness. */
export const STATUS_CLIENT_MAX_AGE_SECONDS = 15;

export interface StatusRouteDeps {
  fetchFn?: typeof fetch;
  cache?: CacheLike | null;
}

type MlopsSection = StatusResponse['mlops'];

const INVALID_STATUS_PAYLOAD_MESSAGE =
  'MLOps status payload did not match the expected report shape.';

/**
 * Error codes the status payload may expose. Their messages are authored here and never copied
 * from the upstream service, so MLOps diagnostics (auth wording, internal paths, HTTP details)
 * cannot reach the browser.
 */
const CLIENT_SAFE_STATUS_ERRORS: Record<string, string> = {
  mlops_timeout: 'MLOps status probe timed out.',
  mlops_unreachable: 'MLOps request failed before reaching the service.',
  mlops_invalid_response: INVALID_STATUS_PAYLOAD_MESSAGE,
};

const GENERIC_STATUS_ERROR = {
  code: 'mlops_upstream_error',
  message: 'MLOps status probe failed.',
} as const;

function toClientStatusError(error: MlopsError): { code: string; message: string } {
  const safeMessage = CLIENT_SAFE_STATUS_ERRORS[error.code];
  return safeMessage ? { code: error.code, message: safeMessage } : { ...GENERIC_STATUS_ERROR };
}

/**
 * Aggregates the process view for the Monitoring page. It always answers 200: an unreachable or
 * misconfigured MLOps service is reported in the payload instead of failing the request.
 */
async function readMlopsStatus(
  env: AppEnv['Bindings'],
  fetchFn: typeof fetch | undefined,
): Promise<MlopsSection> {
  const config = readMlopsConfig(env);
  if (!config) {
    return { configured: false, reachable: false, status: null, error: null };
  }

  const client = createMlopsClient({ ...config, timeoutMs: MLOPS_STATUS_TIMEOUT_MS }, fetchFn);
  try {
    const status = await client.request('GET', '/v1/status');
    const parsedStatus = MlopsStatusReportSchema.safeParse(status);
    if (!parsedStatus.success) {
      return {
        configured: true,
        reachable: false,
        status: null,
        error: { code: 'mlops_invalid_response', message: INVALID_STATUS_PAYLOAD_MESSAGE },
      };
    }
    return {
      configured: true,
      reachable: true,
      status: parsedStatus.data,
      error: null,
    };
  } catch (error) {
    if (error instanceof MlopsError) {
      return {
        configured: true,
        reachable: false,
        status: null,
        error: toClientStatusError(error),
      };
    }
    return {
      configured: true,
      reachable: false,
      status: null,
      error: { code: 'mlops_unexpected_error', message: 'Unexpected MLOps status failure.' },
    };
  }
}

export function createStatusRoutes(deps: StatusRouteDeps = {}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();
  let inFlightProbe: Promise<{ mlops: MlopsSection; cacheStatus: 'HIT' | 'MISS' }> | null = null;

  function readSharedMlopsStatus(env: AppEnv['Bindings'], cache: CacheLike | null) {
    if (!inFlightProbe) {
      // Only the MLOps probe is shared and cached. The `app` block is rebuilt per caller from its
      // own request bindings, so concurrent callers never receive another request's environment or
      // TMDB configuration. The cache write is awaited (no detached waitUntil) so the shared probe
      // is never bound to the execution context of whichever request started it.
      inFlightProbe = withEdgeCache<MlopsSection>({
        cache,
        cacheKeyUrl: 'https://cache.ml-movie.internal/api/status/mlops',
        ttlSeconds: CACHE_TTL_STATUS_SECONDS,
        fetcher: () => readMlopsStatus(env, deps.fetchFn),
      })
        .then(({ data, cacheStatus }) => ({ mlops: data, cacheStatus }))
        .finally(() => {
          inFlightProbe = null;
        });
    }
    return inFlightProbe;
  }

  routes.get('/', async (c) => {
    const cache = deps.cache !== undefined ? deps.cache : getDefaultEdgeCache();
    const { mlops, cacheStatus } = await readSharedMlopsStatus(c.env, cache);

    const payload = StatusResponseSchema.parse({
      generatedAt: new Date().toISOString(),
      app: {
        service: APP_SERVICE_NAME,
        version: APP_VERSION,
        environment: c.env.APP_ENV ?? 'development',
        tmdbConfigured: Boolean(c.env.TMDB_READ_TOKEN?.trim()),
      },
      mlops,
    });

    c.header('X-Cache', cacheStatus);
    c.header('Cache-Control', `private, max-age=${STATUS_CLIENT_MAX_AGE_SECONDS}`);
    return c.json(payload, 200);
  });

  return routes;
}
