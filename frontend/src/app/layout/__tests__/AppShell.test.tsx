import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../../shared/api/client';
import { AppShell } from '../AppShell';

function renderShell() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<p>catalog</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AppShell sidebar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('offers a log out control at the bottom of the sidebar that ends the Cloudflare Access session', async () => {
    vi.stubEnv('VITE_CF_ACCESS_TEAM_DOMAIN', 'fluxfae');
    vi.spyOn(apiClient, 'fetchHealth').mockResolvedValue({
      status: 'ok',
      service: 'ml-movie-bff',
      version: '0.1.0',
      environment: 'test',
      tmdbConfigured: true,
      timestamp: '2026-11-30T15:00:00.000Z',
    });

    renderShell();

    const sidebar = screen.getByRole('complementary');
    const logout = within(sidebar).getByRole('link', { name: 'Log out' });

    expect(logout).toHaveAttribute(
      'href',
      'https://fluxfae.cloudflareaccess.com/cdn-cgi/access/logout',
    );
    expect(sidebar.lastElementChild).toContainElement(logout);
    expect(await within(sidebar).findByText('BFF + TMDB Ready')).toBeInTheDocument();
  });
});
