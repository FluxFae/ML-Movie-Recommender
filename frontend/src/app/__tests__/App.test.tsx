import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../shared/api/client';
import { AppRoutes } from '../router';

function renderApp(initialPath = '/') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('App navigation shell', () => {
  it('renders the 3 sidebar items, ML Movie catalog home, and navigates between views', async () => {
    vi.spyOn(apiClient, 'fetchHealth').mockResolvedValue({
      status: 'ok',
      service: 'ml-movie-bff',
      version: '0.1.0',
      environment: 'test',
      tmdbConfigured: true,
      timestamp: '2026-11-30T15:00:00.000Z',
    });

    const user = userEvent.setup();
    renderApp('/');

    expect(screen.getByRole('link', { name: 'Catalog' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Recommendations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'User Settings' })).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'ML Movie' })).toBeInTheDocument();
    expect(await screen.findByText('BFF + TMDB Ready')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Recommendations' }));
    expect(
      screen.getByRole('heading', { name: /Recommendations & Movie Details/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'User Settings' }));
    expect(screen.getByRole('heading', { name: 'User Settings' })).toBeInTheDocument();
  });
});
