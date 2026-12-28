const SCHEME_PATTERN = /^https?:\/\//;
const TEAM_HOST_SUFFIX = '.cloudflareaccess.com';

/**
 * Cloudflare Access owns the session for this app: the BFF trusts the
 * `CF_Authorization` cookie / `Cf-Access-Jwt-Assertion` header, so the only
 * real sign-out is the Access logout endpoint of the team domain.
 *
 * Set `VITE_CF_ACCESS_TEAM_DOMAIN` to a bare team name (such as `fluxfae`, dots
 * allowed) or to a full `https://<team>.cloudflareaccess.com` host. Without it
 * the browser hits the same-origin Access endpoint, which clears the
 * application session cookie as well.
 */
export function getLogoutUrl(): string {
  const raw = (import.meta.env.VITE_CF_ACCESS_TEAM_DOMAIN ?? '').trim();

  if (!raw) {
    return '/cdn-cgi/access/logout';
  }

  const normalized = raw.toLowerCase();
  const hasScheme = SCHEME_PATTERN.test(normalized);
  const host = normalized.replace(SCHEME_PATTERN, '').replace(/\/+$/, '');
  // A value is already a full host when it carries an http(s) scheme or ends with the team
  // suffix; anything else is a bare team name, even when it contains dots (e.g. `flux.fae`).
  // An explicit http:// scheme is accepted and upgraded to https://, because the Access logout
  // endpoint is served over HTTPS only.
  const isFullHost = hasScheme || host.endsWith(TEAM_HOST_SUFFIX);
  const teamDomain = isFullHost ? host : `${host}${TEAM_HOST_SUFFIX}`;

  return `https://${teamDomain}/cdn-cgi/access/logout`;
}
