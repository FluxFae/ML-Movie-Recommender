import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

    const ratingSlider = screen.getByLabelText(/Your Rating/i);
    fireEvent.change(ratingSlider, { target: { value: '9' } });
    expect(screen.getByText('9.0 / 10')).toBeInTheDocument();

    const reviewInput = screen.getByLabelText(/Your Review/i);
    await user.type(reviewInput, 'Extraordinary visual craft and thunderous score.');

    // Save stays disabled until the current draft has been analyzed.
    expect(screen.getByRole('button', { name: /Confirm & Save Review/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Analyze Sentiment/i }));

    expect(analyzeSpy).toHaveBeenCalledWith({
      movieId: 693134,
      reviewText: 'Extraordinary visual craft and thunderous score.',
    });
    expect(await screen.findByText('Positive')).toBeInTheDocument();
    expect(screen.getByText(/Confidence: 0\.94/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Active sentiment model')).toHaveTextContent(
      'acl-imdb-preview-stub',
    );
    expect(screen.getByRole('columnheader', { name: 'Pos' })).toHaveAttribute(
      'data-predicted',
      'true',
    );
    expect(screen.getByRole('button', { name: /Confirm & Save Review/i })).toBeEnabled();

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

  it('disables save again when the draft changes after analysis', async () => {
    vi.spyOn(apiClient, 'analyzeReviewSentiment').mockResolvedValue({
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

    const user = userEvent.setup();
    renderReviewSentimentPage('/reviews/693134');

    expect(
      await screen.findByRole('heading', { name: 'Dune: Part Two', level: 1 }),
    ).toBeInTheDocument();

    const reviewInput = screen.getByLabelText(/Your Review/i);
    await user.type(reviewInput, 'Loved the score.');
    await user.click(screen.getByRole('button', { name: /Analyze Sentiment/i }));
    expect(await screen.findByText('Positive')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirm & Save Review/i })).toBeEnabled();

    await user.type(reviewInput, ' Still loved it.');
    expect(screen.getByRole('button', { name: /Confirm & Save Review/i })).toBeDisabled();
  });

  it('warns when the rating contrasts with the predicted sentiment and toggles the matrix to row percentages', async () => {
    vi.spyOn(apiClient, 'analyzeReviewSentiment').mockResolvedValue({
      label: 'negative',
      confidence: 0.97,
      polarityScore: -0.97,
      provider: 'slm',
      modelName: 'movie-review-sentiment-onnx-int8@0abe175',
      latencyMs: 187,
      metrics: {
        dataset: 'aclImdb (25k test split)',
        splitSize: 25000,
        precision: 0.917,
        recall: 0.939,
        f1: 0.928,
        accuracy: 0.927,
        confusionMatrix: {
          tp: 11733,
          fp: 1064,
          fn: 767,
          tn: 11436,
        },
      },
    });

    const user = userEvent.setup();
    renderReviewSentimentPage('/reviews/693134');

    expect(
      await screen.findByRole('heading', { name: 'Dune: Part Two', level: 1 }),
    ).toBeInTheDocument();

    const reviewInput = screen.getByLabelText(/Your Review/i);
    await user.type(reviewInput, 'This movie is so slow, I do not like it.');
    await user.click(screen.getByRole('button', { name: /Analyze Sentiment/i }));
    expect(await screen.findByText('Negative')).toBeInTheDocument();

    expect(screen.getByLabelText('Active sentiment model')).toHaveTextContent(
      'movie-review-sentiment-onnx-int8@0abe175',
    );
    expect(screen.getByRole('columnheader', { name: 'Neg' })).toHaveAttribute(
      'data-predicted',
      'true',
    );
    expect(
      screen.getByText(/Rating 8\.0\/10 contrasts with predicted Negative sentiment\./i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /% \(Row\)/i }));
    expect(screen.getByText('6.1%')).toBeInTheDocument();
    expect(screen.getByText('8.5%')).toBeInTheDocument();
    expect(screen.getByText('91.5%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Counts$/i }));
    expect(screen.getByText('11,733')).toBeInTheDocument();
  });

  it('keeps the saved confirmation next to the chat title after the settings refetch', async () => {
    vi.spyOn(apiClient, 'analyzeReviewSentiment').mockResolvedValue({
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

    const savedReview = {
      id: 1,
      movieId: 693134,
      movieTitle: 'Dune: Part Two',
      posterPath: '/dune.jpg',
      rating: 8,
      reviewText: 'Loved the score.',
      sentimentLabel: 'positive' as const,
      sentimentScore: 0.94,
      sentimentModel: 'acl-imdb-preview-stub',
      createdAt: '2026-12-01T12:00:00.000Z',
      updatedAt: '2026-12-01T12:00:00.000Z',
    };

    const settingsPayload = (reviews: (typeof savedReview)[]) => ({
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
      reviews,
    });

    const fetchSettingsSpy = vi
      .spyOn(apiClient, 'fetchUserSettings')
      .mockResolvedValueOnce(settingsPayload([]))
      .mockResolvedValue(settingsPayload([savedReview]));
    vi.spyOn(apiClient, 'upsertUserReview').mockResolvedValue(savedReview);

    const user = userEvent.setup();
    renderReviewSentimentPage('/reviews/693134');

    expect(
      await screen.findByRole('heading', { name: 'Dune: Part Two', level: 1 }),
    ).toBeInTheDocument();

    const reviewInput = screen.getByLabelText(/Your Review/i);
    await user.type(reviewInput, 'Loved the score.');
    await user.click(screen.getByRole('button', { name: /Analyze Sentiment/i }));
    expect(await screen.findByText('Positive')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirm & Save Review/i }));
    expect(await screen.findByText('Saved to your library')).toBeInTheDocument();

    await waitFor(() => expect(fetchSettingsSpy).toHaveBeenCalledTimes(2));

    expect(screen.getByText('Saved to your library')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View in User Settings/i })).toBeInTheDocument();
    expect(screen.getByText('Positive')).toBeInTheDocument();
  });
});
