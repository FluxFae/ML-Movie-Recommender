import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../../shared/api/client';
import { RecommendationsPage } from '../../recommendations/RecommendationsPage';
import { CatalogPage } from '../CatalogPage';

function renderCatalog(initialEntry = '/') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/recommendations/:movieId" element={<RecommendationsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CatalogPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders movies with resolved genre chips, supports pagination, and navigates to details', async () => {
    vi.spyOn(apiClient, 'fetchGenres').mockResolvedValue({
      genres: [
        { id: 878, name: 'Science Fiction' },
        { id: 18, name: 'Drama' },
      ],
      source: 'cache',
    });

    const catalogSpy = vi
      .spyOn(apiClient, 'fetchCatalog')
      .mockImplementation(async (requestedPage: number) => ({
        page: requestedPage,
        totalPages: 5,
        totalResults: 100,
        source: requestedPage === 1 ? 'tmdb' : 'cache',
        results:
          requestedPage === 1
            ? [
                {
                  id: 693134,
                  title: 'Dune: Part Two',
                  overview: 'Epic sci-fi sequel.',
                  posterPath: '/dune.jpg',
                  backdropPath: null,
                  releaseDate: '2024-02-27',
                  voteAverage: 8.3,
                  genreIds: [878],
                },
              ]
            : [
                {
                  id: 335984,
                  title: 'Blade Runner 2049',
                  overview: 'Neo-noir sci-fi.',
                  posterPath: '/br2049.jpg',
                  backdropPath: null,
                  releaseDate: '2017-10-04',
                  voteAverage: 7.6,
                  genreIds: [878, 18],
                },
              ],
      }));

    const user = userEvent.setup();
    renderCatalog('/');

    expect(await screen.findByText('Dune: Part Two')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'ML Movie AI recommendation showcase' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Science Fiction')).toBeInTheDocument();
    expect(screen.getByText('8.3')).toBeInTheDocument();
    expect(screen.queryByText(/edge cach/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/TMDB Live|Edge Cache/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '2' }));

    expect(await screen.findByText('Blade Runner 2049')).toBeInTheDocument();
    expect(screen.queryByText(/edge cach/i)).not.toBeInTheDocument();
    expect(catalogSpy).toHaveBeenCalledWith(2);

    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue({
      id: 335984,
      title: 'Blade Runner 2049',
      overview: 'Neo-noir sci-fi.',
      posterPath: '/br2049.jpg',
      backdropPath: null,
      releaseDate: '2017-10-04',
      voteAverage: 7.6,
      genreIds: [878, 18],
      runtime: 164,
      genres: [
        { id: 878, name: 'Science Fiction' },
        { id: 18, name: 'Drama' },
      ],
      originalLanguage: 'en',
      voteCount: 13000,
    });
    vi.spyOn(apiClient, 'fetchMovieRecommendations').mockResolvedValue({
      movieId: 335984,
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

    await user.click(screen.getByRole('link', { name: /Blade Runner 2049/i }));
    expect(await screen.findByText(/Focused Title • #335984/i)).toBeInTheDocument();
  });

  it('shows an error alert when catalog fails and recovers on Retry', async () => {
    vi.spyOn(apiClient, 'fetchGenres').mockResolvedValue({
      genres: [],
      source: 'cache',
    });

    vi.spyOn(apiClient, 'fetchCatalog')
      .mockRejectedValueOnce(new Error('Upstream TMDB failure'))
      .mockResolvedValueOnce({
        page: 1,
        totalPages: 1,
        totalResults: 1,
        source: 'tmdb',
        results: [
          {
            id: 157336,
            title: 'Interstellar',
            overview: 'Space exploration.',
            posterPath: null,
            backdropPath: null,
            releaseDate: '2014-11-05',
            voteAverage: 8.4,
            genreIds: [],
          },
        ],
      });

    const user = userEvent.setup();
    renderCatalog('/');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Retry/i }));

    expect(await screen.findByText('Interstellar')).toBeInTheDocument();
    expect(screen.getByText('No Poster Available')).toBeInTheDocument();
  });
});
