import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLogoutUrl } from '../logout';

describe('getLogoutUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('falls back to the same-origin Cloudflare Access logout endpoint when no team domain is configured', () => {
    vi.stubEnv('VITE_CF_ACCESS_TEAM_DOMAIN', '');

    expect(getLogoutUrl()).toBe('/cdn-cgi/access/logout');
  });

  it('builds the team logout URL from a bare team name', () => {
    vi.stubEnv('VITE_CF_ACCESS_TEAM_DOMAIN', 'fluxfae');

    expect(getLogoutUrl()).toBe('https://fluxfae.cloudflareaccess.com/cdn-cgi/access/logout');
  });

  it('treats a bare team name containing a dot as a team name, not a full host', () => {
    vi.stubEnv('VITE_CF_ACCESS_TEAM_DOMAIN', 'flux.fae');

    expect(getLogoutUrl()).toBe('https://flux.fae.cloudflareaccess.com/cdn-cgi/access/logout');
  });

  it('accepts a full team domain with scheme and trailing slash', () => {
    vi.stubEnv('VITE_CF_ACCESS_TEAM_DOMAIN', 'https://fluxfae.cloudflareaccess.com/');

    expect(getLogoutUrl()).toBe('https://fluxfae.cloudflareaccess.com/cdn-cgi/access/logout');
  });

  it('upgrades an explicit http scheme to https for a full team domain', () => {
    vi.stubEnv('VITE_CF_ACCESS_TEAM_DOMAIN', 'http://fluxfae.cloudflareaccess.com');

    expect(getLogoutUrl()).toBe('https://fluxfae.cloudflareaccess.com/cdn-cgi/access/logout');
  });
});
