import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Film,
  MessageSquareText,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  TriangleAlert,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  MovieDetail,
  SentimentAnalyzeResponse,
  SentimentModelMetrics,
  UserReview,
} from '@ml-movie/contracts';
import { getTmdbImageUrl } from '../../shared/api/client';
import { useMovieDetail } from '../recommendations/hooks/useMovieDetails';
import { useUpsertUserReview, useUserSettings } from '../settings/hooks/useUserSettings';
import { AclImdbMetricsSidebar } from './components/AclImdbMetricsSidebar';
import { useAnalyzeSentiment } from './hooks/useSentimentAnalysis';

const DEFAULT_ACL_IMDB_METRICS: SentimentModelMetrics = {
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
};

interface SentimentChatEntry {
  id: number;
  reviewText: string;
  rating: number;
  analysis: SentimentAnalyzeResponse;
}

interface ReviewComposerProps {
  movie: MovieDetail;
  existingReview?: UserReview;
  modelName: string;
  onMetricsUpdate: (
    metrics: SentimentModelMetrics,
    provider: 'stub' | 'slm',
    modelName: string,
  ) => void;
  onPredictionChange: (label: 'positive' | 'negative') => void;
}

function parseMovieId(rawId: string | undefined): number | null {
  if (!rawId) {
    return null;
  }
  const parsed = Number.parseInt(rawId, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function ReviewSentimentWorkspace({
  movie,
  existingReview,
  modelName,
  onMetricsUpdate,
  onPredictionChange,
}: ReviewComposerProps) {
  const [rating, setRating] = useState(existingReview?.rating ?? 8);
  const [draft, setDraft] = useState(existingReview?.reviewText ?? '');
  const [entries, setEntries] = useState<SentimentChatEntry[]>([]);
  const [latestAnalysis, setLatestAnalysis] = useState<{
    reviewText: string;
    result: SentimentAnalyzeResponse;
  } | null>(null);
  const [savedConfirmed, setSavedConfirmed] = useState(false);

  const analyzeMutation = useAnalyzeSentiment();
  const upsertReviewMutation = useUpsertUserReview();

  async function runAnalysis(reviewText: string): Promise<SentimentAnalyzeResponse> {
    const result = await analyzeMutation.mutateAsync({
      movieId: movie.id,
      reviewText,
    });
    onMetricsUpdate(result.metrics, result.provider, result.modelName);
    onPredictionChange(result.label);
    setEntries((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        reviewText,
        rating,
        analysis: result,
      },
    ]);
    setLatestAnalysis({ reviewText, result });
    return result;
  }

  async function handleAnalyzeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || analyzeMutation.isPending) {
      return;
    }
    setSavedConfirmed(false);
    try {
      await runAnalysis(trimmed);
    } catch {
      // Handled via analyzeMutation.isError
    }
  }

  const trimmedDraft = draft.trim();
  const currentAnalysis =
    latestAnalysis && trimmedDraft.length > 0 && latestAnalysis.reviewText === trimmedDraft
      ? latestAnalysis.result
      : null;

  async function handleConfirmSave() {
    if (!currentAnalysis || analyzeMutation.isPending || upsertReviewMutation.isPending) {
      return;
    }

    setSavedConfirmed(false);
    try {
      const analysis = currentAnalysis;

      await upsertReviewMutation.mutateAsync({
        movieId: movie.id,
        movieTitle: movie.title,
        posterPath: movie.posterPath,
        rating,
        reviewText: trimmedDraft,
        sentimentLabel: analysis.label,
        sentimentScore: analysis.polarityScore,
        sentimentModel: analysis.modelName,
      });

      setSavedConfirmed(true);
    } catch {
      // Handled via mutation error alerts
    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-flux-border bg-flux-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-flux-border pb-4">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-flux-white">
            <MessageSquareText className="h-4 w-4 text-flux-magenta" />
            Review Sentiment Chat
            {savedConfirmed && (
              <span className="inline-flex items-center gap-1 rounded-full border border-flux-success/40 bg-flux-success/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-flux-success">
                <CheckCircle2 className="h-3 w-3" />
                Saved to your library
              </span>
            )}
          </h2>
          <p className="text-xs text-flux-muted">
            Write a critique to inspect Positive/Negative sentiment and confidence, then confirm to
            save it to your User Settings library.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-flux-border bg-flux-charcoal px-2.5 py-0.5 font-mono text-[11px] text-flux-off-white">
              <Film className="h-3 w-3 text-flux-magenta" />
              {movie.title}
            </span>
            <span
              aria-label="Active sentiment model"
              className="inline-flex items-center gap-1.5 rounded-full border border-flux-magenta/40 bg-flux-wine/40 px-2.5 py-0.5 font-mono text-[11px] text-flux-magenta"
            >
              <Bot className="h-3 w-3" />
              {modelName}
            </span>
          </div>
        </div>
      </div>

      <div
        aria-label="Sentiment analysis chat log"
        className="max-h-96 space-y-4 overflow-y-auto rounded-lg border border-flux-border bg-flux-charcoal/70 p-4"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-flux-magenta/40 bg-flux-wine/50 text-flux-magenta">
            <Bot className="h-3.5 w-3.5" />
          </div>
          <div className="max-w-[85%] rounded-xl border border-flux-border bg-flux-surface px-4 py-2.5 text-sm leading-relaxed text-flux-off-white">
            Ready to score your review for{' '}
            <strong className="text-flux-white">{movie.title}</strong>. Submit your critique below
            to run sentiment classification before saving it.
          </div>
        </div>

        {entries.map((entry) => {
          const isPositive = entry.analysis.label === 'positive';
          return (
            <div key={entry.id} className="space-y-3">
              <div className="flex items-start justify-end gap-3">
                <div className="max-w-[85%] space-y-1 rounded-xl bg-flux-wine px-4 py-2.5 text-sm leading-relaxed text-flux-white">
                  <p className="font-mono text-[11px] text-flux-off-white/80">
                    Your Rating: {entry.rating.toFixed(1)} / 10
                  </p>
                  <p>{entry.reviewText}</p>
                </div>
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-flux-border bg-flux-surface text-flux-muted">
                  <User className="h-3.5 w-3.5" />
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-flux-magenta/40 bg-flux-wine/50 text-flux-magenta">
                  <Bot className="h-3.5 w-3.5" />
                </div>

                <div className="max-w-[85%] space-y-2 rounded-xl border border-flux-border bg-flux-surface p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono text-xs font-semibold ${
                        isPositive
                          ? 'border-flux-success/50 bg-flux-success/10 text-flux-success'
                          : 'border-flux-error/50 bg-flux-error/10 text-flux-error'
                      }`}
                    >
                      {isPositive ? (
                        <ThumbsUp className="h-3 w-3" />
                      ) : (
                        <ThumbsDown className="h-3 w-3" />
                      )}
                      {isPositive ? 'Positive' : 'Negative'}
                    </span>

                    <span className="rounded-full border border-flux-border bg-flux-charcoal px-2.5 py-0.5 font-mono text-xs tabular-nums text-flux-white">
                      Confidence: {entry.analysis.confidence.toFixed(2)} (
                      {(entry.analysis.confidence * 100).toFixed(0)}%)
                    </span>

                    <span className="font-mono text-[11px] text-flux-muted">
                      {entry.analysis.latencyMs}ms
                    </span>
                  </div>

                  <p className="font-mono text-xs text-flux-muted">
                    Polarity: {entry.analysis.polarityScore.toFixed(2)} • Model:{' '}
                    {entry.analysis.modelName}
                  </p>
                </div>
              </div>
            </div>
          );
        })}

        {analyzeMutation.isPending && (
          <div className="flex items-center gap-2 font-mono text-xs text-flux-muted">
            <Sparkles className="h-3.5 w-3.5 text-flux-magenta" />
            <span>Classifying sentiment...</span>
          </div>
        )}
      </div>

      {(analyzeMutation.isError || upsertReviewMutation.isError) && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-flux-error/40 bg-flux-charcoal px-3.5 py-2.5 text-xs text-flux-error"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Unable to complete sentiment request or save review. Please try again.</span>
        </div>
      )}

      {savedConfirmed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-flux-success/40 bg-flux-success/10 px-4 py-3 text-xs text-flux-success">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Review and sentiment saved to your Cloudflare D1 library.
          </span>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1 font-semibold text-flux-white underline-offset-4 hover:underline"
          >
            <span>View in User Settings</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <form onSubmit={handleAnalyzeSubmit} className="space-y-4">
        <div className="space-y-3 rounded-lg border border-flux-border bg-flux-charcoal/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label
              htmlFor="review-sentiment-rating"
              className="font-mono text-xs uppercase tracking-wider text-flux-muted"
            >
              Your Rating (0.5 – 10)
            </label>
            <span className="rounded-md border border-flux-border bg-flux-charcoal px-3 py-1 font-mono text-sm font-semibold tabular-nums text-flux-white">
              {rating.toFixed(1)} / 10
            </span>
          </div>

          <input
            id="review-sentiment-rating"
            type="range"
            min={0.5}
            max={10}
            step={0.5}
            value={rating}
            onChange={(event) => setRating(Number(event.target.value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-flux-border accent-flux-magenta"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-flux-muted">
              Your personal score for the movie — independent of the sentiment model.
            </span>
            <div className="flex items-center gap-1.5">
              {[2, 4, 6, 8, 10].map((quickRating) => (
                <button
                  key={quickRating}
                  type="button"
                  aria-label={`Set rating to ${quickRating}`}
                  aria-pressed={rating === quickRating}
                  onClick={() => setRating(quickRating)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                    rating === quickRating
                      ? 'border-flux-magenta bg-flux-wine text-flux-white'
                      : 'border-flux-border bg-flux-charcoal text-flux-muted hover:border-flux-magenta/60 hover:text-flux-white'
                  }`}
                >
                  {quickRating}
                </button>
              ))}
            </div>
          </div>

          {currentAnalysis &&
            ((rating >= 7 && currentAnalysis.label === 'negative') ||
              (rating <= 4 && currentAnalysis.label === 'positive')) && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-flux-warning/40 bg-flux-warning/10 px-3.5 py-2.5 font-mono text-xs text-flux-warning"
              >
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <span className="block">
                    Rating {rating.toFixed(1)}/10 contrasts with predicted{' '}
                    {currentAnalysis.label === 'negative' ? 'Negative' : 'Positive'} sentiment.
                  </span>
                  <span className="mt-1 block text-[11px] text-flux-muted">
                    Your rating is your own score; the sentiment comes from the review text, not
                    from the slider.
                  </span>
                </span>
              </div>
            )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="review-sentiment-text"
            className="block font-mono text-xs uppercase tracking-wider text-flux-muted"
          >
            Your Review
          </label>
          <textarea
            id="review-sentiment-text"
            rows={4}
            required
            maxLength={2000}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={`Write your thoughts about ${movie.title} to classify sentiment...`}
            className="w-full rounded-lg border border-flux-border bg-flux-charcoal px-4 py-3 text-sm text-flux-white placeholder:text-flux-muted focus:border-flux-magenta focus:outline-none focus:ring-2 focus:ring-flux-magenta/20"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="submit"
            disabled={!trimmedDraft || analyzeMutation.isPending || upsertReviewMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg border border-flux-magenta/60 bg-flux-charcoal px-4 py-2.5 text-sm font-semibold text-flux-white transition-colors hover:border-flux-magenta hover:bg-flux-wine/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4 text-flux-magenta" />
            <span>{analyzeMutation.isPending ? 'Analyzing...' : 'Analyze Sentiment'}</span>
          </button>

          <button
            type="button"
            disabled={
              !currentAnalysis || analyzeMutation.isPending || upsertReviewMutation.isPending
            }
            onClick={() => void handleConfirmSave()}
            className="inline-flex items-center gap-2 rounded-lg bg-flux-wine px-4 py-2.5 text-sm font-semibold text-flux-white transition-colors hover:bg-flux-hover disabled:cursor-not-allowed disabled:bg-flux-disabled disabled:text-flux-muted"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{upsertReviewMutation.isPending ? 'Saving...' : 'Confirm & Save Review'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}

export function ReviewSentimentPage() {
  const { movieId: rawMovieId } = useParams<{ movieId?: string }>();
  const movieId = parseMovieId(rawMovieId);

  const detailQuery = useMovieDetail(movieId);
  const userSettingsQuery = useUserSettings();

  const [metricsState, setMetricsState] = useState<{
    metrics: SentimentModelMetrics;
    provider: 'stub' | 'slm';
    modelName: string;
  }>({
    metrics: DEFAULT_ACL_IMDB_METRICS,
    provider: 'stub',
    modelName: 'acl-imdb-preview-stub',
  });
  const [activePrediction, setActivePrediction] = useState<'positive' | 'negative' | null>(null);

  if (movieId === null) {
    return (
      <section className="rounded-xl border border-flux-border bg-flux-surface p-8 text-sm text-flux-muted">
        Invalid movie ID. Return to{' '}
        <Link to="/" className="text-flux-magenta underline">
          Catalog
        </Link>{' '}
        to select a film.
      </section>
    );
  }

  const movie = detailQuery.data;
  const existingReview = movie
    ? userSettingsQuery.data?.reviews.find((review) => review.movieId === movie.id)
    : undefined;
  const posterUrl = movie ? getTmdbImageUrl(movie.posterPath, 'w342') : null;
  const releaseYear = movie?.releaseDate ? movie.releaseDate.slice(0, 4) : 'N/A';

  return (
    <div className="space-y-8">
      {detailQuery.isPending ? (
        <section
          aria-label="Loading movie summary"
          className="rounded-xl border border-flux-border bg-flux-surface p-6"
        >
          <div className="flex items-center gap-4">
            <div className="h-28 w-20 animate-pulse rounded-lg bg-flux-dark-gray/70" />
            <div className="flex-1 space-y-3">
              <div className="h-6 w-1/3 animate-pulse rounded bg-flux-dark-gray" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-flux-dark-gray/70" />
            </div>
          </div>
        </section>
      ) : detailQuery.isError || !movie ? (
        <section
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-flux-error/40 bg-flux-surface p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-flux-error" />
            <div>
              <h1 className="text-base font-semibold text-flux-white">Unable to load movie</h1>
              <p className="mt-1 text-sm text-flux-muted">
                Verify the Worker BFF is running and try again.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="inline-flex items-center gap-2 rounded-lg bg-flux-wine px-4 py-2 text-sm font-semibold text-flux-white hover:bg-flux-hover"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </section>
      ) : (
        <>
          <section className="rounded-xl border border-flux-border bg-flux-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <Link
                to={`/recommendations/${movie.id}`}
                className="inline-flex items-center gap-2 rounded-lg border border-flux-border bg-flux-charcoal/80 px-3 py-1.5 text-xs font-semibold text-flux-muted transition-colors hover:border-flux-magenta/70 hover:text-flux-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Movie</span>
              </Link>

              <span className="rounded-full border border-flux-magenta/40 bg-flux-wine/40 px-3 py-1 font-mono text-xs text-flux-magenta">
                Review &amp; Sentiment • #{movie.id}
              </span>
            </div>

            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="h-32 w-22 shrink-0 overflow-hidden rounded-lg border border-flux-border bg-flux-charcoal">
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={`${movie.title} thumbnail`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-flux-muted">
                    <Film className="h-6 w-6 text-flux-magenta/70" />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl font-bold tracking-tight text-flux-white md:text-3xl">
                  {movie.title}
                </h1>
                <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-flux-muted">
                  <span>{releaseYear}</span>
                  <span className="inline-flex items-center gap-1 text-flux-white">
                    <Star className="h-3.5 w-3.5 fill-flux-terracotta text-flux-terracotta" />
                    {movie.voteAverage.toFixed(1)}
                  </span>
                  {movie.genres.slice(0, 3).map((genre) => (
                    <span
                      key={genre.id}
                      className="rounded-full border border-flux-border bg-flux-charcoal px-2.5 py-0.5 text-[11px]"
                    >
                      {genre.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr] lg:items-start">
            {userSettingsQuery.isPending ? (
              <section
                aria-label="Loading review composer"
                className="h-72 animate-pulse rounded-xl border border-flux-border bg-flux-surface p-6"
              />
            ) : (
              <ReviewSentimentWorkspace
                key={`composer-${movie.id}`}
                movie={movie}
                existingReview={existingReview}
                modelName={metricsState.modelName}
                onMetricsUpdate={(metrics, provider, modelName) =>
                  setMetricsState({ metrics, provider, modelName })
                }
                onPredictionChange={setActivePrediction}
              />
            )}

            <AclImdbMetricsSidebar
              metrics={metricsState.metrics}
              provider={metricsState.provider}
              modelName={metricsState.modelName}
              activePrediction={activePrediction}
            />
          </div>
        </>
      )}
    </div>
  );
}
