import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from '../types/env.js';

const DEFAULT_DEV_USER_EMAIL = 'dev@ml-movie.local';

/**
 * Resolves the authenticated user email from Hono context (populated by verified
 * Cloudflare Access JWT middleware). In non-production environments, allows
 * local dev headers or DEV_USER_EMAIL fallback; production fails closed unless
 * verified middleware sets `userEmail`.
 */
export function resolveUserEmail(c: Context<AppEnv>): string {
  const verifiedEmail = c.get('userEmail')?.trim().toLowerCase();
  if (verifiedEmail) {
    return verifiedEmail;
  }

  const environment = c.env.APP_ENV ?? 'development';
  if (environment !== 'production') {
    const devHeaderEmail = c.req.header('Cf-Access-Authenticated-User-Email')?.trim().toLowerCase();
    if (devHeaderEmail) {
      return devHeaderEmail;
    }
    return (c.env.DEV_USER_EMAIL?.trim() || DEFAULT_DEV_USER_EMAIL).toLowerCase();
  }

  throw new HTTPException(401, {
    message: 'Authentication required.',
  });
}
