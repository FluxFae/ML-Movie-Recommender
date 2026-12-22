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
    vi.spyOn(apiClient, 'fetchGenres').mockResolvedValue({
      genres: [{ id: 878, name: 'Science Fiction' }],
      source: 'cache',
    });
    vi.spyOn(apiClient, 'fetchCatalog').mockResolvedValue({
      page: 1,
      totalPages: 5,
      totalResults: 100,
      source: 'tmdb',
      results: [
        {
          id: 693134,
          title: 'Dune: Part Two',
          overview: 'Follow the mythic journey.',
          posterPath: '/dune.jpg',
          backdropPath: null,
          releaseDate: '2024-02-27',
          voteAverage: 8.3,
          genreIds: [878],
        },
      ],
    });
    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue({
      id: 693134,
      title: 'Dune: Part Two',
      overview: 'Follow the mythic journey.',
      posterPath: '/dune.jpg',
      backdropPath: null,
      releaseDate: '2024-02-27',
      voteAverage: 8.3,
      genreIds: [878],
      runtime: 166,
      genres: [{ id: 878, name: 'Science Fiction' }],
      originalLanguage: 'en',
      voteCount: 5400,
    });
    vi.spyOn(apiClient, 'fetchMovieRecommendations').mockResolvedValue({
      movieId: 693134,
      provider: 'tmdb',
      results: [],
    });
    vi.spyOn(apiClient, 'fetchUserSettings').mockResolvedValue({
      profile: {
        email: 'alex@ml-movie.dev',
        displayName: 'Alex Rivers',
        preferredLanguage: 'en-US',
        bio: '',
        createdAt: '2026-11-30T16:00:00.000Z',
        updatedAt: '2026-11-30T16:00:00.000Z',
      },
      watchlist: [],
      favorites: [],
      reviews: [],
    });

    const user = userEvent.setup();
    renderApp('/');

    expect(screen.getByRole('link', { name: 'Catalog' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Recommendations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plot RAG Chat' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'User Settings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Credits' })).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'ML Movie' })).toBeInTheDocument();
    expect(await screen.findByText('BFF + TMDB Ready')).toBeInTheDocument();
    expect(await screen.findByText('Dune: Part Two')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Recommendations' }));
    expect(
      await screen.findByRole('heading', { name: 'Dune: Part Two', level: 1 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Plot RAG Chat' }));
    expect(screen.getByRole('heading', { name: 'Plot RAG Chat', level: 1 })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'User Settings' }));
    expect(screen.getByRole('heading', { name: 'User Settings' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Credits' }));
    expect(
      await screen.findByRole('heading', { name: 'Credits & Attribution' }),
    ).toBeInTheDocument();
  });
});
