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
    vi.spyOn(apiClient, 'fetchGenres').mockResolvedValue({
      genres: [
        { id: 878, name: 'Science Fiction' },
        { id: 12, name: 'Adventure' },
        { id: 18, name: 'Drama' },
      ],
      source: 'cache',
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
  });

  it('renders focused movie details, selects recommendations into the evaluation panel, and supports K cutoff switching', async () => {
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
                  id: 329865,
                  title: 'Arrival',
                  overview:
                    'A linguist works with the military to communicate with alien lifeforms.',
                  posterPath: '/arrival.jpg',
                  backdropPath: null,
                  releaseDate: '2016-11-10',
                  voteAverage: 7.6,
                  genreIds: [878, 18],
                },
                {
                  id: 157336,
                  title: 'Interstellar',
                  overview: 'Explorers travel through a wormhole.',
                  posterPath: '/interstellar.jpg',
                  backdropPath: null,
                  releaseDate: '2014-11-05',
                  voteAverage: 8.4,
                  genreIds: [878, 12],
                },
                {
                  id: 76341,
                  title: 'Mad Max: Fury Road',
                  overview: 'Wasteland chase.',
                  posterPath: '/madmax.jpg',
                  backdropPath: null,
                  releaseDate: '2015-05-13',
                  voteAverage: 7.6,
                  genreIds: [12],
                },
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
    expect(screen.getByText('TMDB Baseline')).toBeInTheDocument();
    expect(screen.queryByText('AI Discovery Chat')).not.toBeInTheDocument();

    // Rank #1 (Arrival) is selected by default in the evaluation panel.
    expect(await screen.findByText('Precision@5')).toBeInTheDocument();
    expect(screen.getByText('Recall@5')).toBeInTheDocument();
    expect(screen.getByText('In Top-5')).toBeInTheDocument();
    expect(screen.getByText('Genre Overlap (Jaccard)')).toBeInTheDocument();

    // Select Rank #4 (Blade Runner 2049) from the horizontal rail.
    await user.click(screen.getByRole('button', { name: /Blade Runner 2049/i }));
    expect(screen.getByText('Candidate #335984', { exact: false })).toBeInTheDocument();

    // Switch K cutoff to 3 -> Rank #4 moves outside Top-3.
    await user.click(screen.getByRole('button', { name: 'K = 3' }));
    expect(screen.getByText('Precision@3')).toBeInTheDocument();
    expect(screen.getByText('Outside Top-3')).toBeInTheDocument();

    // Switch K cutoff to 10 -> Rank #4 is back inside Top-10.
    await user.click(screen.getByRole('button', { name: 'K = 10' }));
    expect(screen.getByText('Precision@10')).toBeInTheDocument();
    expect(screen.getByText('In Top-10')).toBeInTheDocument();

    // Focus the inspected candidate title in the main hero.
    await user.click(screen.getByRole('link', { name: /Focus This Title/i }));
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
