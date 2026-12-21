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
          <Route path="/reviews/:movieId" element={<div>Review Sentiment Route</div>} />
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

  it('renders focused movie details, served recommendation facts with scores, offline evidence, and selects candidates into the panel', async () => {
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
        provider: 'ml-model',
        modelVersion: 'mmd-rec-v1',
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
                  score: 0.875,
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
                  score: 0.75,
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
                  score: 0.25,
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
                  score: 0.5,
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
    expect(screen.getByText('ML Engine')).toBeInTheDocument();
    expect(screen.queryByText('AI Discovery Chat')).not.toBeInTheDocument();

    // Served-now facts come from the actual recommendations payload (Rank #1 selected).
    expect(await screen.findByText('Served Now — This Response')).toBeInTheDocument();
    expect(screen.getByText('ML Engine (ml-model)')).toBeInTheDocument();
    expect(screen.getByText('mmd-rec-v1')).toBeInTheDocument();
    expect(screen.getByText('Score 0.875')).toBeInTheDocument();
    expect(screen.getByText('0.250')).toBeInTheDocument();
    expect(screen.getByText('0.625')).toBeInTheDocument();
    expect(screen.getByText('0.875')).toBeInTheDocument();
    expect(screen.getByText(/4 of 4 results carry a provider score/)).toBeInTheDocument();

    // Offline evidence is clearly labelled and distinct from the served facts.
    expect(screen.getByText(/Reported by prj-ml-movie-data/)).toBeInTheDocument();
    expect(screen.getByText('NDCG@10')).toBeInTheDocument();
    expect(screen.getByText('0.127254')).toBeInTheDocument();
    expect(screen.getByText('vs 0.069434 popularity (+83.27%)')).toBeInTheDocument();
    expect(
      screen.getByText(
        /FluxFae\/ml-movie-recommender-2026 @ 99f841bfc50630b60ff058e71653433516c10187/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/251,232 users x 8,971 items/)).toBeInTheDocument();
    expect(screen.getByText(/10,000 evaluated users at K = 10/)).toBeInTheDocument();

    // The simulated preview metrics and labels are gone.
    expect(screen.queryByText(/mlops-preview/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/MLOps pending/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/genre overlap/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Precision@5')).not.toBeInTheDocument();
    expect(screen.queryByText('Recall@5')).not.toBeInTheDocument();
    expect(screen.queryByText('NDCG@5')).not.toBeInTheDocument();
    expect(screen.queryByText(/Test Split Evaluation Matrix/)).not.toBeInTheDocument();
    expect(screen.queryByText(/preview/i)).not.toBeInTheDocument();

    // Select Rank #4 (Blade Runner 2049) from the horizontal rail.
    await user.click(screen.getByRole('button', { name: /Blade Runner 2049/i }));
    expect(screen.getByText('Candidate #335984', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('Score 0.500')).toBeInTheDocument();

    // Focus the inspected candidate title in the main hero.
    await user.click(screen.getByRole('link', { name: /Focus This Title/i }));
    expect(
      await screen.findByRole('heading', { name: 'Blade Runner 2049', level: 1 }),
    ).toBeInTheDocument();
  });

  it('states plainly that TMDB fallback responses carry no similarity scores', async () => {
    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue({
      id: 693134,
      title: 'Dune: Part Two',
      overview: 'Paul Atreides unites with Chani and the Fremen.',
      posterPath: '/dune.jpg',
      backdropPath: null,
      releaseDate: '2024-02-27',
      voteAverage: 8.3,
      genreIds: [878, 12],
      runtime: 166,
      genres: [{ id: 878, name: 'Science Fiction' }],
      originalLanguage: 'en',
      voteCount: 5400,
    });

    vi.spyOn(apiClient, 'fetchMovieRecommendations').mockResolvedValue({
      movieId: 693134,
      provider: 'tmdb',
      results: [
        {
          id: 329865,
          title: 'Arrival',
          overview: 'A linguist works with the military to communicate with alien lifeforms.',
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
      ],
    });

    renderRecommendations('/recommendations/693134');

    expect(await screen.findByText('Served Now — This Response')).toBeInTheDocument();
    expect(screen.getByText('TMDB Fallback (tmdb)')).toBeInTheDocument();
    expect(screen.getByText('Not reported')).toBeInTheDocument();
    expect(screen.getByText('No scores')).toBeInTheDocument();
    expect(screen.getByText('No Similarity Scores In This Response')).toBeInTheDocument();
    expect(
      screen.getByText(/TMDB Fallback \(tmdb\) does not return per-item cosine similarity scores/),
    ).toBeInTheDocument();
    expect(screen.queryByText('Median')).not.toBeInTheDocument();
    expect(screen.queryByText('Min')).not.toBeInTheDocument();
    expect(screen.queryByText('Max')).not.toBeInTheDocument();
    expect(screen.queryByText(/Score 0\./)).not.toBeInTheDocument();
    expect(screen.queryByText('0.000')).not.toBeInTheDocument();

    // Offline evidence still renders and stays labelled as offline.
    expect(screen.getByText(/Reported by prj-ml-movie-data/)).toBeInTheDocument();
    expect(screen.getByText('NDCG@10')).toBeInTheDocument();
    expect(screen.queryByText(/mlops-preview/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/genre overlap/i)).not.toBeInTheDocument();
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

  it('adds focused movie to watchlist and navigates to dedicated review sentiment page', async () => {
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

    const writeReviewLink = screen.getByRole('link', { name: /Write Review/i });
    expect(writeReviewLink).toHaveAttribute('href', '/reviews/693134');
    await user.click(writeReviewLink);
    expect(await screen.findByText('Review Sentiment Route')).toBeInTheDocument();
  });
});
