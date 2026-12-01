import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../../shared/api/client';
import { ReviewSentimentPage } from '../ReviewSentimentPage';

function renderReviewSentimentPage(initialEntry = '/reviews/693134') {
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
          <Route path="/reviews/:movieId" element={<ReviewSentimentPage />} />
          <Route path="/settings" element={<div>Settings Page Destination</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ReviewSentimentPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'fetchMovieDetail').mockResolvedValue({
      id: 693134,
      title: 'Dune: Part Two',
      overview: 'Paul Atreides unites with Chani.',
      posterPath: '/dune.jpg',
      backdropPath: null,
      releaseDate: '2024-02-27',
      voteAverage: 8.3,
      genreIds: [878, 12],
      runtime: 166,
      genres: [
        { id: 878, name: 'Science Fiction' },
        { id: 12, name: 'Adventure' },
      ],
      originalLanguage: 'en',
      voteCount: 5400,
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

  it('analyzes review sentiment, displays ACL-IMDB metrics, and saves review with sentiment to D1', async () => {
    const analyzeSpy = vi.spyOn(apiClient, 'analyzeReviewSentiment').mockResolvedValue({
      label: 'positive',
      confidence: 0.94,
      polarityScore: 0.94,
      provider: 'stub',
      modelName: 'acl-imdb-preview-stub',
      latencyMs: 12,
      metrics: {
        dataset: 'ACL-IMDB (25k test split)',
        splitSize: 25000,
        precision: 0.9141,
        recall: 0.902,
        f1: 0.908,
        accuracy: 0.9086,
        confusionMatrix: {
          tp: 11275,
          fp: 1060,
          fn: 1225,
          tn: 11440,
        },
      },
    });

    const saveReviewSpy = vi.spyOn(apiClient, 'upsertUserReview').mockResolvedValue({
      id: 1,
      movieId: 693134,
      movieTitle: 'Dune: Part Two',
      posterPath: '/dune.jpg',
      rating: 9,
      reviewText: 'Extraordinary visual craft and thunderous score.',
      sentimentLabel: 'positive',
      sentimentScore: 0.94,
      sentimentModel: 'acl-imdb-preview-stub',
      createdAt: '2026-12-01T12:00:00.000Z',
      updatedAt: '2026-12-01T12:00:00.000Z',
    });

    const user = userEvent.setup();
    renderReviewSentimentPage('/reviews/693134');

    expect(
      await screen.findByRole('heading', { name: 'Dune: Part Two', level: 1 }),
    ).toBeInTheDocument();

    // ACL-IMDB metrics sidebar renders benchmark & confusion matrix.
    expect(screen.getByText('ACL-IMDB Model Metrics')).toBeInTheDocument();
    expect(screen.getByText('91.4%')).toBeInTheDocument();
    expect(screen.getByText('90.2%')).toBeInTheDocument();
    expect(screen.getByText('90.8%')).toBeInTheDocument();
    expect(screen.getByText('11,275')).toBeInTheDocument();

    const ratingInput = screen.getByLabelText(/Your Score/i);
    await user.clear(ratingInput);
    await user.type(ratingInput, '9');

    const reviewInput = screen.getByLabelText(/Your Review/i);
    await user.type(reviewInput, 'Extraordinary visual craft and thunderous score.');
    await user.click(screen.getByRole('button', { name: /Analyze Sentiment/i }));

    expect(analyzeSpy).toHaveBeenCalledWith({
      movieId: 693134,
      reviewText: 'Extraordinary visual craft and thunderous score.',
    });
    expect(await screen.findByText('Positive')).toBeInTheDocument();
    expect(screen.getByText(/Confidence: 0\.94/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirm & Save Review/i }));
    expect(saveReviewSpy).toHaveBeenCalledWith({
      movieId: 693134,
      movieTitle: 'Dune: Part Two',
      posterPath: '/dune.jpg',
      rating: 9,
      reviewText: 'Extraordinary visual craft and thunderous score.',
      sentimentLabel: 'positive',
      sentimentScore: 0.94,
      sentimentModel: 'acl-imdb-preview-stub',
    });

    expect(await screen.findByRole('link', { name: /View in User Settings/i })).toHaveAttribute(
      'href',
      '/settings',
    );
  });
});
