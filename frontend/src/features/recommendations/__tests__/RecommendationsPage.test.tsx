import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../../shared/api/client';
import { RecommendationsPage } from '../RecommendationsPage';

function renderRecommendations(initialEntry = '/recommendations/693134') {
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
          <Route path="/recommendations" element={<RecommendationsPage />} />
          <Route path="/recommendations/:movieId" element={<RecommendationsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RecommendationsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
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
  });

  it('renders focused movie details, horizontal recommendations rail, and navigates between recommended titles', async () => {
    vi.spyOn(apiClient, 'fetchMovieDetail').mockImplementation(async (movieId: number) =>
      movieId === 693134
        ? {
            id: 693134,
            title: 'Dune: Part Two',
            overview: 'Paul Atreides unites with Chani and the Fremen.',
            posterPath: '/dune.jpg',
            backdropPath: '/dune-bg.jpg',
            releaseDate: '2024-02-27',
            voteAverage: 8.3,
            genreIds: [878, 12],
            tagline: 'Long live the fighters.',
            runtime: 166,
            genres: [
              { id: 878, name: 'Science Fiction' },
              { id: 12, name: 'Adventure' },
            ],
            originalLanguage: 'en',
            voteCount: 5400,
          }
        : {
            id: 335984,
            title: 'Blade Runner 2049',
            overview: 'Young Blade Runner K discovers a long-buried secret.',
            posterPath: '/br2049.jpg',
            backdropPath: null,
            releaseDate: '2017-10-04',
            voteAverage: 7.6,
            genreIds: [878],
            runtime: 164,
            genres: [{ id: 878, name: 'Science Fiction' }],
            originalLanguage: 'en',
            voteCount: 13000,
          },
    );

    vi.spyOn(apiClient, 'fetchMovieRecommendations').mockImplementation(
      async (movieId: number) => ({
        movieId,
        provider: 'tmdb',
        results:
          movieId === 693134
            ? [
                {
                  id: 335984,
                  title: 'Blade Runner 2049',
                  overview: 'Neo-noir sci-fi.',
                  posterPath: '/br2049.jpg',
                  backdropPath: null,
                  releaseDate: '2017-10-04',
                  voteAverage: 7.6,
                  genreIds: [878],
                },
              ]
            : [],
      }),
    );

    const user = userEvent.setup();
    renderRecommendations('/recommendations/693134');

    expect(
      await screen.findByRole('heading', { name: 'Dune: Part Two', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText('2h 46m')).toBeInTheDocument();
    expect(screen.getByText('Science Fiction')).toBeInTheDocument();
    expect(screen.getByText('TMDB Baseline')).toBeInTheDocument();
    expect(await screen.findByText('Blade Runner 2049')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Blade Runner 2049/i }));
    expect(
      await screen.findByRole('heading', { name: 'Blade Runner 2049', level: 1 }),
    ).toBeInTheDocument();
  });

  it('falls back to the first catalog movie when opened directly without a movieId', async () => {
    const catalogSpy = vi.spyOn(apiClient, 'fetchCatalog').mockResolvedValue({
      page: 1,
      totalPages: 5,
      totalResults: 100,
      source: 'cache',
      results: [
        {
          id: 157336,
          title: 'Interstellar',
          overview: 'Explorers travel through a wormhole.',
          posterPath: '/interstellar.jpg',
          backdropPath: null,
          releaseDate: '2014-11-05',
          voteAverage: 8.4,
          genreIds: [878],
        },
      ],
    });

    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue({
      id: 157336,
      title: 'Interstellar',
      overview: 'Explorers travel through a wormhole.',
      posterPath: '/interstellar.jpg',
      backdropPath: null,
      releaseDate: '2014-11-05',
      voteAverage: 8.4,
      genreIds: [878],
      runtime: 169,
      genres: [{ id: 878, name: 'Science Fiction' }],
      originalLanguage: 'en',
      voteCount: 35000,
    });

    vi.spyOn(apiClient, 'fetchMovieRecommendations').mockResolvedValue({
      movieId: 157336,
      provider: 'tmdb',
      results: [],
    });

    renderRecommendations('/recommendations');

    expect(await screen.findByRole('heading', { name: 'Interstellar' })).toBeInTheDocument();
    expect(catalogSpy).toHaveBeenCalledWith(1);
  });

  it('sends chat messages with movie context and renders the assistant reply', async () => {
    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue({
      id: 693134,
      title: 'Dune: Part Two',
      overview: 'Paul Atreides unites with Chani.',
      posterPath: null,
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

    const chatSpy = vi.spyOn(apiClient, 'sendChatMessage').mockResolvedValue({
      reply: 'Focused on Movie #693134. Expect monumental sci-fi world-building.',
      provider: 'stub',
      recommendedMovieIds: [],
    });

    const user = userEvent.setup();
    renderRecommendations('/recommendations/693134');

    expect(await screen.findByRole('heading', { name: 'Dune: Part Two' })).toBeInTheDocument();

    const input = screen.getByLabelText(/Ask about this movie/i);
    await user.type(input, 'How is the pacing?');
    await user.click(screen.getByRole('button', { name: /Send/i }));

    expect(await screen.findByText(/Expect monumental sci-fi world-building/i)).toBeInTheDocument();
    expect(chatSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        movieId: 693134,
        messages: expect.arrayContaining([
          expect.objectContaining({ role: 'user', content: 'How is the pacing?' }),
        ]),
      }),
    );
  });

  it('adds focused movie to watchlist and saves a review from MovieHero', async () => {
    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue({
      id: 693134,
      title: 'Dune: Part Two',
      overview: 'Paul Atreides unites with Chani.',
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

    const addListSpy = vi.spyOn(apiClient, 'addUserMovieListItem').mockResolvedValue({
      id: 1,
      movieId: 693134,
      movieTitle: 'Dune: Part Two',
      posterPath: '/dune.jpg',
      releaseYear: '2024',
      listType: 'watchlist',
      createdAt: '2026-11-30T16:10:00.000Z',
    });

    const saveReviewSpy = vi.spyOn(apiClient, 'upsertUserReview').mockResolvedValue({
      id: 2,
      movieId: 693134,
      movieTitle: 'Dune: Part Two',
      posterPath: '/dune.jpg',
      rating: 9,
      reviewText: 'Stunning visual craft.',
      sentimentLabel: null,
      sentimentScore: null,
      sentimentModel: null,
      createdAt: '2026-11-30T16:10:00.000Z',
      updatedAt: '2026-11-30T16:10:00.000Z',
    });

    const user = userEvent.setup();
    renderRecommendations('/recommendations/693134');

    expect(
      await screen.findByRole('heading', { name: 'Dune: Part Two', level: 1 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add to Watchlist/i }));
    expect(addListSpy).toHaveBeenCalledWith({
      movieId: 693134,
      movieTitle: 'Dune: Part Two',
      posterPath: '/dune.jpg',
      releaseYear: '2024',
      listType: 'watchlist',
    });

    await user.click(screen.getByRole('button', { name: /Write Review/i }));
    const reviewInput = screen.getByLabelText(/Your movie review/i);
    await user.type(reviewInput, 'Stunning visual craft.');
    await user.click(screen.getByRole('button', { name: /Save Review/i }));

    expect(saveReviewSpy).toHaveBeenCalledWith({
      movieId: 693134,
      movieTitle: 'Dune: Part Two',
      posterPath: '/dune.jpg',
      rating: 8,
      reviewText: 'Stunning visual craft.',
    });
  });
});
