import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../../shared/api/client';
import { RecommendationsPage } from '../RecommendationsPage';

const SERVED_METRICS = {
  generatedAt: '2026-12-04T11:07:01.845617+00:00',
  model: {
    name: 'PureSVD',
    similarity: 'Collaborative Latent Vector',
    nFactors: 64,
    randomState: 42,
  },
  dataSummary: {
    linkedRatingsTotal: 33789460,
    trainUsers: 251232,
    trainItems: 8971,
    trainPositiveInteractions: 13282638,
    evalEligibleUsers: 242727,
    minPositiveRating: 4,
    minUserRatings: 10,
    minItemInteractions: 50,
    minTrainPositives: 5,
    testRatio: 0.2,
  },
  models: {
    popularityBaseline: {
      evaluatedUsers: 10000,
      precisionAtK: 0.05113,
      recallAtK: 0.056318,
      ndcgAtK: 0.069434,
      catalogCoverage: 0.016498,
    },
    collaborativeFilteringSvd: {
      evaluatedUsers: 10000,
      precisionAtK: 0.09195,
      recallAtK: 0.103885,
      ndcgAtK: 0.127254,
      catalogCoverage: 0.092074,
    },
  },
  relativeLiftPct: { precisionAtK: 79.84, recallAtK: 84.46, ndcgAtK: 83.27 },
  gates: {
    temporalLeakage: {
      passed: true,
      eligibleUsers: 279577,
      trainRatings: 26847741,
      testRatings: 6707887,
      perUserMaxTrainLeMinTest: true,
      userItemOverlapCount: 0,
      seenItemLeakageCount: 0,
    },
    baselineBeat: {
      passed: true,
      referenceK: 10,
      cfNdcgAt10: 0.127254,
      baselineNdcgAt10: 0.069434,
      cfPrecisionAt10: 0.09195,
      baselinePrecisionAt10: 0.05113,
      cfRecallAt10: 0.103885,
      baselineRecallAt10: 0.056318,
    },
  },
};

const FOCUSED_MOVIE_DETAIL = {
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
};

function metricsUnavailableError(): Error {
  return Object.assign(new Error('Recommendations metrics request failed with status 404'), {
    code: 'metrics_unavailable',
  });
}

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
    vi.spyOn(apiClient, 'fetchRecommendationMetrics').mockRejectedValue(metricsUnavailableError());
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
    expect(screen.getByText('Selected Score')).toBeInTheDocument();
    expect(screen.getByText('Rank #1')).toBeInTheDocument();
    const selectedBox = screen.getByText('Selected Score').closest('div');
    expect(selectedBox).toHaveTextContent('0.875');
    expect(selectedBox).toHaveTextContent('+0.250 vs p50');
    const distributionHeader = screen.getByText('Similarity Score Distribution').parentElement;
    expect(distributionHeader).toHaveTextContent('MIN 0.250');
    expect(distributionHeader).toHaveTextContent('MEDIAN 0.625');
    expect(distributionHeader).toHaveTextContent('MAX 0.875');
    expect(screen.getByText(/4 of 4 results carry a provider score/)).toBeInTheDocument();
    const hint = screen.getByText('Click ticks to inspect the slate:');
    expect(hint.parentElement).not.toHaveTextContent(/results carry/);
    expect(
      screen.getByText('Click ticks to inspect the slate:').parentElement,
    ).not.toHaveTextContent('Interstellar');

    // The rail exposes scroll arrows that move the card strip.
    const railGroup = screen.getByRole('group', { name: 'Recommendation candidates' });
    const scrollByMock = vi.fn();
    Object.assign(railGroup, { scrollBy: scrollByMock });
    await user.click(screen.getByRole('button', { name: 'Scroll recommendations right' }));
    expect(scrollByMock).toHaveBeenCalledWith({ left: 352, behavior: 'smooth' });
    await user.click(screen.getByRole('button', { name: 'Scroll recommendations left' }));
    expect(scrollByMock).toHaveBeenCalledWith({ left: -352, behavior: 'smooth' });

    // Hovering a tick previews that candidate in the hint line above the track.
    const interstellarTick = screen.getByRole('button', { name: /#2 Interstellar.*0\.750/ });
    fireEvent.mouseEnter(interstellarTick);
    expect(screen.getByText('Click ticks to inspect the slate:')).toBeInTheDocument();
    expect(screen.getByText('Interstellar (0.750)')).toBeInTheDocument();
    expect(screen.getByText('Click ticks to inspect the slate:').parentElement).toHaveTextContent(
      /Click ticks to inspect the slate:\s*Interstellar \(0\.750\)/,
    );
    fireEvent.mouseLeave(interstellarTick);
    expect(screen.getByText('Click ticks to inspect the slate:')).toBeInTheDocument();
    expect(screen.queryByText('Interstellar (0.750)')).not.toBeInTheDocument();
    const inspectedPoster = document.querySelector('img[alt$="inspected recommendation"]');
    expect(inspectedPoster?.parentElement).not.toHaveTextContent(/Score 0\./);

    // Every candidate card in the rail carries its own green score.
    expect(
      within(screen.getByRole('button', { name: /Arrival poster/i })).getByText('0.875'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('button', { name: /Blade Runner 2049 poster/i })).getByText('0.500'),
    ).toBeInTheDocument();

    // Offline evidence is clearly labelled and distinct from the served facts.
    expect(screen.getByText(/Reported by prj-ml-movie-data/)).toBeInTheDocument();
    expect(screen.getByText('NDCG@10')).toBeInTheDocument();
    expect(screen.getByText('0.127254')).toBeInTheDocument();
    expect(screen.getByText('vs 0.069434 popularity')).toBeInTheDocument();
    expect(screen.getByText('+83.27% lift')).toBeInTheDocument();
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
    await user.click(screen.getByRole('button', { name: /Blade Runner 2049 poster/i }));
    expect(screen.getByText('Candidate #335984', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('Rank #4')).toBeInTheDocument();
    const updatedBox = screen.getByText('Selected Score').closest('div');
    expect(updatedBox).toHaveTextContent('0.500');
    expect(updatedBox).toHaveTextContent('-0.125 vs p50');

    // Clicking a tick in the distribution track selects that candidate too.
    await user.click(screen.getByRole('button', { name: /#2 Interstellar.*0\.750/ }));
    expect(screen.getByText('Candidate #157336', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('Selected Score').closest('div')).toHaveTextContent('0.750');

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

  it('renders the served MLOps offline evaluation metrics and both gates when available', async () => {
    vi.spyOn(apiClient, 'fetchRecommendationMetrics').mockResolvedValue(SERVED_METRICS);
    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue(FOCUSED_MOVIE_DETAIL);
    vi.spyOn(apiClient, 'fetchMovieRecommendations').mockResolvedValue({
      movieId: 693134,
      provider: 'ml-model',
      modelVersion: 'mmd-rec-v1',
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
          score: 0.875,
        },
      ],
    });

    renderRecommendations('/recommendations/693134');

    expect(await screen.findByText('Offline Evaluation — Served by MLOps')).toBeInTheDocument();
    expect(screen.getByText(/Model: PureSVD \(Collaborative Latent Vector\)/)).toBeInTheDocument();
    expect(screen.getByText(/64 latent factors/)).toBeInTheDocument();
    expect(screen.getByText(/Generated 2026-12-04T11:07:01\.845617\+00:00/)).toBeInTheDocument();

    // The offline snapshot lives in its own model-level section, not inside the candidate panel.
    const panel = screen.getByRole('region', {
      name: 'Recommender Evaluation and Explainability',
    });
    expect(within(panel).queryByText(/Offline Evaluation/)).not.toBeInTheDocument();
    const offlineSection = screen.getByRole('region', { name: 'Model-Level Offline Evaluation' });
    expect(
      within(offlineSection).getByText('Offline Evaluation — Served by MLOps'),
    ).toBeInTheDocument();

    expect(screen.getByText('0.127254')).toBeInTheDocument();
    expect(screen.getByText('0.09195')).toBeInTheDocument();
    expect(screen.getByText('0.103885')).toBeInTheDocument();
    expect(screen.getByText('0.092074')).toBeInTheDocument();
    expect(screen.getByText('+83.27% lift')).toBeInTheDocument();
    expect(screen.getByText('+79.84% lift')).toBeInTheDocument();
    expect(screen.getByText('+84.46% lift')).toBeInTheDocument();
    expect(screen.getByText('vs 0.069434 popularity')).toBeInTheDocument();
    expect(screen.getByText('vs 0.05113 popularity')).toBeInTheDocument();
    expect(screen.getByText('vs 0.056318 popularity')).toBeInTheDocument();
    expect(screen.getByText('vs 0.016498 popularity')).toBeInTheDocument();

    expect(screen.getByText('Temporal Leakage Gate')).toBeInTheDocument();
    expect(screen.getByText('Baseline Beat Gate')).toBeInTheDocument();
    expect(screen.getAllByText('Passed')).toHaveLength(2);
    expect(screen.getByText('Temporal Leakage Gate').closest('details')).not.toHaveAttribute(
      'open',
    );
    expect(screen.getByText('Baseline Beat Gate').closest('details')).not.toHaveAttribute('open');
    expect(screen.getByText('Eligible users 279,577')).toBeInTheDocument();
    expect(screen.getByText('NDCG@10 0.127254 vs baseline 0.069434')).toBeInTheDocument();
    expect(screen.getByText('Precision@10 0.09195 vs baseline 0.05113')).toBeInTheDocument();
    expect(screen.getByText('Recall@10 0.103885 vs baseline 0.056318')).toBeInTheDocument();

    expect(screen.queryByText(/Reported by prj-ml-movie-data/)).not.toBeInTheDocument();
    expect(screen.getByText('Model-Level Holdout')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Model-level holdout over 10,000 evaluated users — the same figures for every title\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/mlops-preview/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/genre overlap/i)).not.toBeInTheDocument();
  });

  it('renders the bundled dossier block when the metrics endpoint answers 404 metrics_unavailable', async () => {
    vi.spyOn(apiClient, 'fetchRecommendationMetrics').mockRejectedValue(metricsUnavailableError());
    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue(FOCUSED_MOVIE_DETAIL);
    vi.spyOn(apiClient, 'fetchMovieRecommendations').mockResolvedValue({
      movieId: 693134,
      provider: 'ml-model',
      modelVersion: 'mmd-rec-v1',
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
          score: 0.875,
        },
      ],
    });

    renderRecommendations('/recommendations/693134');

    expect(await screen.findByText(/Reported by prj-ml-movie-data/)).toBeInTheDocument();
    expect(screen.queryByText('Offline Evaluation — Served by MLOps')).not.toBeInTheDocument();
    expect(screen.getByText('Static Snapshot')).toBeInTheDocument();
    expect(screen.getByText('NDCG@10')).toBeInTheDocument();
    expect(screen.getByText('0.127254')).toBeInTheDocument();
    expect(screen.getByText('vs 0.069434 popularity')).toBeInTheDocument();
    expect(screen.getByText('+83.27% lift')).toBeInTheDocument();
    expect(screen.getByText(/251,232 users x 8,971 items/)).toBeInTheDocument();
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
