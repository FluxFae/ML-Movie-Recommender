import type { Context, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from '../types/env.js';

const DEFAULT_JWKS_TTL_MS = 5 * 60 * 1000;
const DEFAULT_CLOCK_SKEW_SECONDS = 30;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

interface CloudflareJwk extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

interface JwksCacheEntry {
  keys: CloudflareJwk[];
  expiresAt: number;
}

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
}

interface JwtPayload {
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  email?: unknown;
}

export interface CloudflareAccessMiddlewareOptions {
  fetchFn?: typeof fetch;
  nowFn?: () => number;
  jwksTtlMs?: number;
  clockSkewSeconds?: number;
}

function decodeBase64Url(segment: string): Uint8Array {
  if (!segment || segment.length % 4 === 1 || !BASE64URL_PATTERN.test(segment)) {
    throw new HTTPException(401, { message: 'Invalid authentication token.' });
  }

  const padded = segment + '='.repeat((4 - (segment.length % 4)) % 4);
  const base64 = padded.replace(/-/g, '+').replace(/_/g, '/');

  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    throw new HTTPException(401, { message: 'Invalid authentication token.' });
  }
}

function decodeJsonSegment<T extends object>(segment: string): T {
  const bytes = decodeBase64Url(segment);
  try {
    const json = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes);
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error('JWT segment is not a JSON object');
    }
    return parsed as T;
  } catch {
    throw new HTTPException(401, { message: 'Invalid authentication token.' });
  }
}

function extractAccessToken(c: Context<AppEnv>): string | null {
  const headerToken = c.req.header('Cf-Access-Jwt-Assertion')?.trim();
  if (headerToken) {
    return headerToken;
  }

  const cookieHeader = c.req.header('Cookie');
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = trimmed.slice(0, eqIndex).trim();
    if (name !== 'CF_Authorization') {
      continue;
    }
    const rawValue = trimmed.slice(eqIndex + 1).trim();
    if (!rawValue) {
      return null;
    }
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }

  return null;
}

function parseTeamOrigin(rawDomain: string): string {
  let url: URL;
  try {
    url = new URL(rawDomain);
  } catch {
    throw new HTTPException(503, {
      message: 'Cloudflare Access authentication is misconfigured.',
    });
  }

  if (
    url.protocol !== 'https:' ||
    url.username !== '' ||
    url.password !== '' ||
    url.pathname !== '/' ||
    url.search !== '' ||
    url.hash !== '' ||
    !url.hostname
  ) {
    throw new HTTPException(503, {
      message: 'Cloudflare Access authentication is misconfigured.',
    });
  }

  return url.origin;
}

function isValidEmail(email: string): boolean {
  if (!email || /\s/.test(email)) {
    return false;
  }
  const atIndex = email.indexOf('@');
  if (atIndex <= 0 || atIndex >= email.length - 1) {
    return false;
  }
  return email.indexOf('@', atIndex + 1) === -1;
}

function findSigningKey(keys: CloudflareJwk[], kid: string): CloudflareJwk | undefined {
  return keys.find(
    (key) =>
      key.kid === kid &&
      key.kty === 'RSA' &&
      (!key.alg || key.alg === 'RS256') &&
      (!key.use || key.use === 'sig'),
  );
}

/**
 * Verifies Cloudflare Access RS256 JWT assertions in production and populates
 * `userEmail` in Hono context. Non-production environments bypass verification.
 */
export function createCloudflareAccessMiddleware(
  options: CloudflareAccessMiddlewareOptions = {},
): MiddlewareHandler<AppEnv> {
  const jwksCache = new Map<string, JwksCacheEntry>();
  const nowFn = options.nowFn ?? (() => Date.now());
  const jwksTtlMs = options.jwksTtlMs ?? DEFAULT_JWKS_TTL_MS;
  const clockSkewSeconds = options.clockSkewSeconds ?? DEFAULT_CLOCK_SKEW_SECONDS;

  async function fetchJwks(jwksUrl: string, nowMs: number): Promise<CloudflareJwk[]> {
    const fetcher = options.fetchFn ?? fetch;
    let response: Response;
    try {
      response = await fetcher(jwksUrl, {
        headers: { Accept: 'application/json' },
      });
    } catch {
      throw new HTTPException(503, {
        message: 'Unable to verify Cloudflare Access signing keys.',
      });
    }

    if (!response.ok) {
      throw new HTTPException(503, {
        message: 'Unable to verify Cloudflare Access signing keys.',
      });
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new HTTPException(503, {
        message: 'Unable to verify Cloudflare Access signing keys.',
      });
    }

    if (
      typeof body !== 'object' ||
      body === null ||
      !('keys' in body) ||
      !Array.isArray((body as { keys: unknown }).keys)
    ) {
      throw new HTTPException(503, {
        message: 'Unable to verify Cloudflare Access signing keys.',
      });
    }

    const keys = (body as { keys: CloudflareJwk[] }).keys;
    jwksCache.set(jwksUrl, {
      keys,
      expiresAt: nowMs + jwksTtlMs,
    });
    return keys;
  }

  return async (c, next) => {
    const environment = (c.env.APP_ENV ?? 'development').trim().toLowerCase();
    if (environment !== 'production') {
      await next();
      return;
    }

    if (c.req.path === '/api/health' || c.req.path === '/api/health/') {
      await next();
      return;
    }

    const token = extractAccessToken(c);
    if (!token) {
      throw new HTTPException(401, { message: 'Authentication required.' });
    }

    const rawTeamDomain = c.env.CF_ACCESS_TEAM_DOMAIN?.trim();
    const configuredAud = c.env.CF_ACCESS_AUD?.trim();
    if (!rawTeamDomain || !configuredAud) {
      throw new HTTPException(503, {
        message: 'Cloudflare Access authentication is not configured.',
      });
    }

    const expectedIssuer = parseTeamOrigin(rawTeamDomain);
    const jwksUrl = `${expectedIssuer}/cdn-cgi/access/certs`;

    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }
    const [headerB64, payloadB64, signatureB64] = parts as [string, string, string];

    const header = decodeJsonSegment<JwtHeader>(headerB64);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid.trim()) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }
    const kid = header.kid;

    const payload = decodeJsonSegment<JwtPayload>(payloadB64);
    if (payload.iss !== expectedIssuer) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }

    const audMatches =
      payload.aud === configuredAud ||
      (Array.isArray(payload.aud) && payload.aud.includes(configuredAud));
    if (!audMatches) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }

    const nowMs = nowFn();
    const nowSec = Math.floor(nowMs / 1000);
    if (
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp) ||
      nowSec >= payload.exp + clockSkewSeconds
    ) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }

    if (
      payload.nbf !== undefined &&
      (typeof payload.nbf !== 'number' ||
        !Number.isFinite(payload.nbf) ||
        nowSec + clockSkewSeconds < payload.nbf)
    ) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }

    if (typeof payload.email !== 'string') {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }
    const normalizedEmail = payload.email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }

    const signatureBytes = decodeBase64Url(signatureB64);

    const cached = jwksCache.get(jwksUrl);
    let keys: CloudflareJwk[];
    let usedCache = false;
    if (cached && nowMs < cached.expiresAt) {
      keys = cached.keys;
      usedCache = true;
    } else {
      keys = await fetchJwks(jwksUrl, nowMs);
    }

    let signingJwk = findSigningKey(keys, kid);
    if (!signingJwk && usedCache) {
      keys = await fetchJwks(jwksUrl, nowMs);
      signingJwk = findSigningKey(keys, kid);
    }

    if (!signingJwk) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }

    let verified = false;
    try {
      const cryptoKey = await crypto.subtle.importKey(
        'jwk',
        signingJwk,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      );
      const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
      verified = await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        cryptoKey,
        signatureBytes,
        signingInput,
      );
    } catch {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }

    if (!verified) {
      throw new HTTPException(401, { message: 'Invalid authentication token.' });
    }

    c.set('userEmail', normalizedEmail);
    await next();
  };
}
