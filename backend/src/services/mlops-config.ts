import type { WorkerBindings } from '../types/env.js';

export const MLOPS_DEFAULT_TIMEOUT_MS = 10_000;

export interface MlopsConfig {
  baseUrl: string;
  apiKey: string;
  accessClientId?: string;
  accessClientSecret?: string;
  timeoutMs: number;
}

function trimmed(value: string | undefined): string | undefined {
  const candidate = value?.trim();
  return candidate ? candidate : undefined;
}

/**
 * Reads the MLOps serving connection from Worker bindings.
 * Returns null unless both the base URL and the app bearer are set, so a half-configured
 * environment keeps the local stub adapters instead of making unauthenticated calls.
 */
export function readMlopsConfig(env: Partial<WorkerBindings> | undefined): MlopsConfig | null {
  const baseUrl = trimmed(env?.MLOPS_BASE_URL);
  const apiKey = trimmed(env?.MLOPS_API_KEY);
  if (!baseUrl || !apiKey) {
    return null;
  }

  const config: MlopsConfig = { baseUrl, apiKey, timeoutMs: MLOPS_DEFAULT_TIMEOUT_MS };
  const accessClientId = trimmed(env?.MLOPS_CF_ACCESS_CLIENT_ID);
  const accessClientSecret = trimmed(env?.MLOPS_CF_ACCESS_CLIENT_SECRET);
  if (accessClientId && accessClientSecret) {
    config.accessClientId = accessClientId;
    config.accessClientSecret = accessClientSecret;
  }
  return config;
}
