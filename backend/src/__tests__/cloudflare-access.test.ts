import { describe, expect, it, vi } from 'vitest';
import { ApiErrorSchema, HealthResponseSchema } from '@ml-movie/contracts';
import { createApp } from '../app.js';
import type { UserRepository } from '../ports/user-repository.js';

const TEAM_DOMAIN = 'https://fluxfae.cloudflareaccess.com';
const CERTS_URL = `${TEAM_DOMAIN}/cdn-cgi/access/certs`;
const AUD = 'aud-ml-movie-test-tag';

interface RsaTestKey {
  kid: string;
  privateKey: CryptoKey;
  publicJwk: JsonWebKey & { kid: string; alg: string; use: string };
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function encodeJsonBase64Url(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return encodeBase64Url(bytes);
}

async function generateRsaTestKey(kid: string): Promise<RsaTestKey> {
  const pair = (await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;

  const exported = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey;
  return {
    kid,
    privateKey: pair.privateKey,
    publicJwk: {
      ...exported,
      kid,
      alg: 'RS256',
      use: 'sig',
    },
  };
}

async function signJwt(
  key: RsaTestKey,
  payload: Record<string, unknown>,
  headerOverrides: Record<string, unknown> = {},
): Promise<string> {
  const header = {
    alg: 'RS256',
    typ: 'JWT',
    kid: key.kid,
    ...headerOverrides,
  };
  const headerB64 = encodeJsonBase64Url(header);
  const payloadB64 = encodeJsonBase64Url(payload);
  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key.privateKey, signingInput);
  return `${headerB64}.${payloadB64}.${encodeBase64Url(new Uint8Array(signature))}`;
}

function createStubUserRepository(): UserRepository {
  return {
    async getSettingsSummary(email) {
      const now = '2026-12-02T09:00:00.000Z';
      return {
        profile: {
          email,
          displayName: email.split('@')[0] || 'User',
          preferredLanguage: 'en-US',
          bio: '',
          createdAt: now,
          updatedAt: now,
        },
        watchlist: [],
        favorites: [],
        reviews: [],
      };
    },
    async updateProfile() {
      throw new Error('Not implemented in auth test');
    },
    async addMovieListItem() {
      throw new Error('Not implemented in auth test');
    },
    async removeMovieListItem() {
      throw new Error('Not implemented in auth test');
    },
    async upsertReview() {
      throw new Error('Not implemented in auth test');
    },
    async deleteReview() {
      throw new Error('Not implemented in auth test');
    },
  };
}

function createMockFetch(
  keysProvider: () => Array<JsonWebKey & { kid: string; alg?: string; use?: string }>,
  options: { certsStatus?: number; throwOnCerts?: boolean } = {},
) {
  let certCalls = 0;

  const fetchFn: typeof fetch = vi.fn(async (input) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

    if (url === CERTS_URL) {
      certCalls += 1;
      if (options.throwOnCerts) {
        throw new Error('Network error fetching JWKS');
      }
      const status = options.certsStatus ?? 200;
      return new Response(JSON.stringify({ keys: keysProvider() }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.startsWith('https://api.themoviedb.org/3/')) {
      return new Response(
        JSON.stringify({
          page: 1,
          total_pages: 1,
          total_results: 0,
          results: [],
          genres: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response('Unexpected URL', { status: 404 });
  });

  return {
    fetchFn,
    getCertCalls: () => certCalls,
  };
}

describe('Cloudflare Access JWT verification middleware', () => {
  it('allows valid RS256 JWT in Cf-Access-Jwt-Assertion header and sets normalized userEmail', async () => {
    const key = await generateRsaTestKey('key-1');
    const nowSec = 1_764_666_000;
    const jwt = await signJwt(key, {
      iss: TEAM_DOMAIN,
      aud: [AUD],
      exp: nowSec + 300,
      nbf: nowSec - 10,
      email: '  Alex.Doe@Example.COM ',
    });

    const { fetchFn } = createMockFetch(() => [key.publicJwk]);
    const app = createApp({
      fetchFn,
      nowFn: () => nowSec * 1000,
      cache: null,
      userRepository: createStubUserRepository(),
    });

    const env = {
      APP_ENV: 'production',
      CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
      CF_ACCESS_AUD: AUD,
      TMDB_READ_TOKEN: 'tmdb-test-token',
    };

    const settingsRes = await app.request(
      'http://localhost/api/user/settings',
      { headers: { 'Cf-Access-Jwt-Assertion': jwt } },
      env,
    );
    expect(settingsRes.status).toBe(200);
    const settingsJson = (await settingsRes.json()) as { profile: { email: string } };
    expect(settingsJson.profile.email).toBe('alex.doe@example.com');

    const catalogRes = await app.request(
      'http://localhost/api/catalog?page=1',
      { headers: { 'Cf-Access-Jwt-Assertion': jwt } },
      env,
    );
    expect(catalogRes.status).toBe(200);
  });

  it('allows valid RS256 JWT in CF_Authorization cookie fallback when header is absent', async () => {
    const key = await generateRsaTestKey('key-cookie');
    const nowSec = 1_764_666_000;
    const jwt = await signJwt(key, {
      iss: TEAM_DOMAIN,
      aud: AUD,
      exp: nowSec + 300,
      email: 'CookieUser@Example.com',
    });

    const { fetchFn } = createMockFetch(() => [key.publicJwk]);
    const app = createApp({
      fetchFn,
      nowFn: () => nowSec * 1000,
      userRepository: createStubUserRepository(),
    });

    const res = await app.request(
      'http://localhost/api/user/settings',
      { headers: { Cookie: `foo=bar; CF_Authorization=${jwt}; baz=qux` } },
      {
        APP_ENV: 'production',
        CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
        CF_ACCESS_AUD: AUD,
      },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as { profile: { email: string } };
    expect(json.profile.email).toBe('cookieuser@example.com');
  });

  it('keeps /api/health accessible without a JWT in production', async () => {
    const app = createApp();
    const res = await app.request('http://localhost/api/health', undefined, {
      APP_ENV: 'production',
    });

    expect(res.status).toBe(200);
    expect(HealthResponseSchema.parse(await res.json()).environment).toBe('production');
  });

  it('rejects missing JWT in production with 401 across protected routes and ignores spoofed email headers', async () => {
    const app = createApp({ userRepository: createStubUserRepository() });
    const env = {
      APP_ENV: 'production',
      CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
      CF_ACCESS_AUD: AUD,
    };

    const requests: Array<[string, RequestInit?]> = [
      ['http://localhost/api/catalog'],
      [
        'http://localhost/api/chat',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: 'hi' }),
        },
      ],
      [
        'http://localhost/api/sentiment/analyze',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ movieId: 1, reviewText: 'Great movie!' }),
        },
      ],
      [
        'http://localhost/api/user/settings',
        { headers: { 'Cf-Access-Authenticated-User-Email': 'spoofed@example.com' } },
      ],
    ];

    for (const [url, init] of requests) {
      const res = await app.request(url, init, env);
      expect(res.status).toBe(401);
      expect(ApiErrorSchema.parse(await res.json()).code).toBe('HTTP_401');
    }
  });

  it('fails closed with 503 when CF_ACCESS_* bindings are missing or CF_ACCESS_TEAM_DOMAIN is invalid', async () => {
    const key = await generateRsaTestKey('key-config');
    const nowSec = 1_764_666_000;
    const jwt = await signJwt(key, {
      iss: TEAM_DOMAIN,
      aud: AUD,
      exp: nowSec + 300,
      email: 'user@example.com',
    });

    const app = createApp({
      nowFn: () => nowSec * 1000,
      userRepository: createStubUserRepository(),
    });

    const missingAudRes = await app.request(
      'http://localhost/api/user/settings',
      { headers: { 'Cf-Access-Jwt-Assertion': jwt } },
      { APP_ENV: 'production', CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN },
    );
    expect(missingAudRes.status).toBe(503);
    expect(ApiErrorSchema.parse(await missingAudRes.json()).code).toBe('HTTP_503');

    for (const invalidDomain of [
      'http://insecure.cloudflareaccess.com',
      'https://evil.example.com/extra/path',
      'https://user:pass@fluxfae.cloudflareaccess.com',
      'https://fluxfae.cloudflareaccess.com?foo=bar',
      'not a url',
    ]) {
      const badDomainRes = await app.request(
        'http://localhost/api/user/settings',
        { headers: { 'Cf-Access-Jwt-Assertion': jwt } },
        {
          APP_ENV: 'production',
          CF_ACCESS_TEAM_DOMAIN: invalidDomain,
          CF_ACCESS_AUD: AUD,
        },
      );
      expect(badDomainRes.status).toBe(503);
      expect(ApiErrorSchema.parse(await badDomainRes.json()).code).toBe('HTTP_503');
    }
  });

  it('rejects malformed tokens, disallowed alg, tampered payloads, wrong signer, wrong iss/aud, expired/future claims, and missing email', async () => {
    const key = await generateRsaTestKey('key-valid');
    const attackerKey = await generateRsaTestKey('key-valid');
    const nowSec = 1_764_666_000;

    const { fetchFn } = createMockFetch(() => [key.publicJwk]);
    const app = createApp({
      fetchFn,
      nowFn: () => nowSec * 1000,
      userRepository: createStubUserRepository(),
    });
    const env = {
      APP_ENV: 'production',
      CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
      CF_ACCESS_AUD: AUD,
    };

    const validClaims = {
      iss: TEAM_DOMAIN,
      aud: [AUD],
      exp: nowSec + 300,
      nbf: nowSec - 10,
      email: 'user@example.com',
    };

    const validJwt = await signJwt(key, validClaims);
    const [h, , s] = validJwt.split('.');
    const tamperedPayload = encodeJsonBase64Url({ ...validClaims, email: 'admin@example.com' });
    const tamperedJwt = `${h}.${tamperedPayload}.${s}`;

    const wrongSignerJwt = await signJwt(attackerKey, validClaims);
    const algNoneJwt = await signJwt(key, validClaims, { alg: 'none' });
    const algHs256Jwt = await signJwt(key, validClaims, { alg: 'HS256' });
    const wrongIssJwt = await signJwt(key, {
      ...validClaims,
      iss: 'https://other.cloudflareaccess.com',
    });
    const wrongAudStringJwt = await signJwt(key, { ...validClaims, aud: 'wrong-aud' });
    const wrongAudArrayJwt = await signJwt(key, {
      ...validClaims,
      aud: ['wrong-aud-1', 'wrong-aud-2'],
    });
    const expiredJwt = await signJwt(key, { ...validClaims, exp: nowSec - 31 });
    const futureNbfJwt = await signJwt(key, { ...validClaims, nbf: nowSec + 31 });
    const missingEmailJwt = await signJwt(key, {
      iss: TEAM_DOMAIN,
      aud: AUD,
      exp: nowSec + 300,
    });
    const invalidEmailJwt = await signJwt(key, { ...validClaims, email: 'not-an-email' });

    const invalidTokens = [
      'not-a-jwt',
      'a.b',
      '!!!.@@@.###',
      tamperedJwt,
      wrongSignerJwt,
      algNoneJwt,
      algHs256Jwt,
      wrongIssJwt,
      wrongAudStringJwt,
      wrongAudArrayJwt,
      expiredJwt,
      futureNbfJwt,
      missingEmailJwt,
      invalidEmailJwt,
    ];

    for (const token of invalidTokens) {
      const res = await app.request(
        'http://localhost/api/user/settings',
        { headers: { 'Cf-Access-Jwt-Assertion': token } },
        env,
      );
      expect(res.status).toBe(401);
      expect(ApiErrorSchema.parse(await res.json()).code).toBe('HTTP_401');
    }
  });

  it('caches JWKS within TTL and refreshes once on unknown kid key rotation', async () => {
    const key1 = await generateRsaTestKey('kid-1');
    const key2 = await generateRsaTestKey('kid-2');
    let activeKeys = [key1.publicJwk];
    let currentTimeMs = 1_764_666_000_000;
    const nowSec = Math.floor(currentTimeMs / 1000);

    const { fetchFn, getCertCalls } = createMockFetch(() => activeKeys);
    const app = createApp({
      fetchFn,
      nowFn: () => currentTimeMs,
      userRepository: createStubUserRepository(),
    });
    const env = {
      APP_ENV: 'production',
      CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
      CF_ACCESS_AUD: AUD,
    };

    const jwt1 = await signJwt(key1, {
      iss: TEAM_DOMAIN,
      aud: AUD,
      exp: nowSec + 600,
      email: 'user@example.com',
    });

    const first = await app.request(
      'http://localhost/api/user/settings',
      { headers: { 'Cf-Access-Jwt-Assertion': jwt1 } },
      env,
    );
    expect(first.status).toBe(200);
    expect(getCertCalls()).toBe(1);

    // Second request within 5-minute TTL reuses cached JWKS.
    currentTimeMs += 60_000;
    const second = await app.request(
      'http://localhost/api/user/settings',
      { headers: { 'Cf-Access-Jwt-Assertion': jwt1 } },
      env,
    );
    expect(second.status).toBe(200);
    expect(getCertCalls()).toBe(1);

    // Rotate key to kid-2: unknown kid triggers one refresh and succeeds.
    activeKeys = [key1.publicJwk, key2.publicJwk];
    const jwt2 = await signJwt(key2, {
      iss: TEAM_DOMAIN,
      aud: AUD,
      exp: nowSec + 600,
      email: 'user@example.com',
    });
    const rotated = await app.request(
      'http://localhost/api/user/settings',
      { headers: { 'Cf-Access-Jwt-Assertion': jwt2 } },
      env,
    );
    expect(rotated.status).toBe(200);
    expect(getCertCalls()).toBe(2);

    // Unknown kid not in refreshed JWKS triggers at most one refresh and returns 401.
    const key3 = await generateRsaTestKey('kid-3');
    const jwt3 = await signJwt(key3, {
      iss: TEAM_DOMAIN,
      aud: AUD,
      exp: nowSec + 600,
      email: 'user@example.com',
    });
    const unknown = await app.request(
      'http://localhost/api/user/settings',
      { headers: { 'Cf-Access-Jwt-Assertion': jwt3 } },
      env,
    );
    expect(unknown.status).toBe(401);
    expect(getCertCalls()).toBe(3);
  });

  it('returns 503 when upstream JWKS fetch fails and bypasses verification in non-production', async () => {
    const key = await generateRsaTestKey('kid-err');
    const nowSec = 1_764_666_000;
    const jwt = await signJwt(key, {
      iss: TEAM_DOMAIN,
      aud: AUD,
      exp: nowSec + 300,
      email: 'user@example.com',
    });

    const failingFetch = createMockFetch(() => [], { certsStatus: 500 });
    const appFail = createApp({
      fetchFn: failingFetch.fetchFn,
      nowFn: () => nowSec * 1000,
      userRepository: createStubUserRepository(),
    });
    const res503 = await appFail.request(
      'http://localhost/api/user/settings',
      { headers: { 'Cf-Access-Jwt-Assertion': jwt } },
      {
        APP_ENV: 'production',
        CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
        CF_ACCESS_AUD: AUD,
      },
    );
    expect(res503.status).toBe(503);

    const appDev = createApp({ userRepository: createStubUserRepository() });
    const resDev = await appDev.request('http://localhost/api/user/settings', undefined, {
      APP_ENV: 'development',
    });
    expect(resDev.status).toBe(200);
  });
});
