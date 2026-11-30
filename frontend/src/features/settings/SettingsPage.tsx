import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  Film,
  Heart,
  MessageSquareText,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type {
  MovieListType,
  SentimentLabel,
  UserMovieListItem,
  UserProfile,
  UserReview,
} from '@ml-movie/contracts';
import { getTmdbImageUrl } from '../../shared/api/client';
import {
  useDeleteUserReview,
  useRemoveMovieListItem,
  useUpdateUserProfile,
  useUserSettings,
} from './hooks/useUserSettings';

type LibraryTab = 'watchlist' | 'favorites' | 'reviews';

const LANGUAGE_OPTIONS = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'es-ES', label: 'Spanish (Spain)' },
  { value: 'es-AR', label: 'Spanish (Argentina)' },
  { value: 'fr-FR', label: 'French' },
  { value: 'ja-JP', label: 'Japanese' },
] as const;

function getSentimentBadge(
  label: SentimentLabel | null,
  score: number | null,
): { text: string; className: string } {
  if (!label) {
    return {
      text: 'Pending SLM Analysis',
      className: 'border-flux-border bg-flux-charcoal text-flux-muted',
    };
  }

  const scoreText = score !== null ? ` (${score.toFixed(2)})` : '';
  switch (label) {
    case 'positive':
      return {
        text: `Positive${scoreText}`,
        className: 'border-flux-success/40 bg-flux-success/10 text-flux-success',
      };
    case 'negative':
      return {
        text: `Negative${scoreText}`,
        className: 'border-flux-error/40 bg-flux-error/10 text-flux-error',
      };
    case 'mixed':
      return {
        text: `Mixed${scoreText}`,
        className: 'border-flux-warning/40 bg-flux-warning/10 text-flux-warning',
      };
    default:
      return {
        text: `Neutral${scoreText}`,
        className: 'border-flux-slate/50 bg-flux-slate/15 text-flux-off-white',
      };
  }
}

interface ProfileFormProps {
  profile: UserProfile;
}

function ProfileForm({ profile }: ProfileFormProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [preferredLanguage, setPreferredLanguage] = useState(profile.preferredLanguage);
  const [bio, setBio] = useState(profile.bio);
  const [savedNotice, setSavedNotice] = useState(false);

  const updateProfileMutation = useUpdateUserProfile();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavedNotice(false);
    try {
      await updateProfileMutation.mutateAsync({
        displayName: displayName.trim(),
        preferredLanguage,
        bio: bio.trim(),
      });
      setSavedNotice(true);
    } catch {
      // Handled via updateProfileMutation.isError
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-flux-border bg-flux-surface p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-flux-border pb-4">
        <div className="flex items-center gap-2.5">
          <User className="h-5 w-5 text-flux-magenta" />
          <div>
            <h2 className="text-lg font-semibold text-flux-white">General Profile</h2>
            <p className="text-xs text-flux-muted">
              Stored in Cloudflare D1 SQLite and keyed to your authenticated email.
            </p>
          </div>
        </div>

        <span className="rounded-full border border-flux-border bg-flux-charcoal px-3 py-1 font-mono text-xs text-flux-muted">
          {profile.email}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="profile-display-name"
            className="block font-mono text-xs uppercase tracking-wider text-flux-muted"
          >
            Display Name
          </label>
          <input
            id="profile-display-name"
            type="text"
            required
            maxLength={80}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            className="w-full rounded-lg border border-flux-border bg-flux-charcoal px-3.5 py-2.5 text-sm text-flux-white focus:border-flux-magenta focus:outline-none focus:ring-2 focus:ring-flux-magenta/20"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="profile-language"
            className="block font-mono text-xs uppercase tracking-wider text-flux-muted"
          >
            Preferred Language
          </label>
          <select
            id="profile-language"
            value={preferredLanguage}
            onChange={(event) => setPreferredLanguage(event.target.value)}
            className="w-full rounded-lg border border-flux-border bg-flux-charcoal px-3.5 py-2.5 text-sm text-flux-white focus:border-flux-magenta focus:outline-none focus:ring-2 focus:ring-flux-magenta/20"
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="profile-bio"
          className="block font-mono text-xs uppercase tracking-wider text-flux-muted"
        >
          Cinephile Bio
        </label>
        <textarea
          id="profile-bio"
          rows={3}
          maxLength={300}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          placeholder="Favorite directors, genres, or atmosphere preferences..."
          className="w-full rounded-lg border border-flux-border bg-flux-charcoal px-3.5 py-2.5 text-sm text-flux-white placeholder:text-flux-muted focus:border-flux-magenta focus:outline-none focus:ring-2 focus:ring-flux-magenta/20"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {savedNotice && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-flux-success">
              <CheckCircle2 className="h-4 w-4" />
              <span>Profile saved to D1 database.</span>
            </p>
          )}
          {updateProfileMutation.isError && (
            <p role="alert" className="inline-flex items-center gap-1.5 text-xs text-flux-error">
              <AlertCircle className="h-4 w-4" />
              <span>Unable to update profile. Please try again.</span>
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!displayName.trim() || updateProfileMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-flux-wine px-4 py-2.5 text-sm font-semibold text-flux-white transition-colors hover:bg-flux-hover disabled:cursor-not-allowed disabled:bg-flux-disabled disabled:text-flux-muted"
        >
          <Save className="h-4 w-4" />
          <span>{updateProfileMutation.isPending ? 'Saving...' : 'Save Profile'}</span>
        </button>
      </div>
    </form>
  );
}

function MovieListGrid({
  items,
  listType,
  emptyMessage,
  onRemove,
  isRemoving,
}: {
  items: UserMovieListItem[];
  listType: MovieListType;
  emptyMessage: string;
  onRemove: (listType: MovieListType, movieId: number) => void;
  isRemoving: boolean;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-flux-border bg-flux-charcoal/50 p-8 text-center text-sm text-flux-muted">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const posterUrl = getTmdbImageUrl(item.posterPath, 'w342');
        return (
          <div
            key={`${item.listType}-${item.movieId}`}
            className="flex items-center gap-3.5 rounded-xl border border-flux-border bg-flux-charcoal/70 p-3"
          >
            <Link
              to={`/recommendations/${item.movieId}`}
              className="h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-flux-border bg-flux-surface"
            >
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={`${item.movieTitle} poster`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-flux-muted">
                  <Film className="h-5 w-5 text-flux-magenta/70" />
                </div>
              )}
            </Link>

            <div className="min-w-0 flex-1 space-y-1">
              <Link
                to={`/recommendations/${item.movieId}`}
                className="block truncate text-sm font-semibold text-flux-white hover:text-flux-magenta"
              >
                {item.movieTitle}
              </Link>
              <p className="font-mono text-xs text-flux-muted">{item.releaseYear || 'N/A'}</p>
            </div>

            <button
              type="button"
              disabled={isRemoving}
              onClick={() => onRemove(listType, item.movieId)}
              aria-label={`Remove ${item.movieTitle} from ${listType}`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-flux-border bg-flux-surface text-flux-muted transition-colors hover:border-flux-error/60 hover:text-flux-error disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function ReviewsList({
  reviews,
  onDelete,
  isDeleting,
}: {
  reviews: UserReview[];
  onDelete: (movieId: number) => void;
  isDeleting: boolean;
}) {
  if (reviews.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-flux-border bg-flux-charcoal/50 p-8 text-center text-sm text-flux-muted">
        You have not written any movie reviews yet. Open a film from Catalog to add one.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {reviews.map((review) => {
        const posterUrl = getTmdbImageUrl(review.posterPath, 'w342');
        const sentimentBadge = getSentimentBadge(review.sentimentLabel, review.sentimentScore);

        return (
          <article
            key={review.id}
            className="flex flex-col gap-4 rounded-xl border border-flux-border bg-flux-charcoal/70 p-4 sm:flex-row sm:items-start"
          >
            <Link
              to={`/recommendations/${review.movieId}`}
              className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-flux-border bg-flux-surface"
            >
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={`${review.movieTitle} poster`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-flux-muted">
                  <Film className="h-5 w-5 text-flux-magenta/70" />
                </div>
              )}
            </Link>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  to={`/recommendations/${review.movieId}`}
                  className="text-base font-semibold text-flux-white hover:text-flux-magenta"
                >
                  {review.movieTitle}
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-flux-border bg-flux-surface px-2.5 py-0.5 font-mono text-xs tabular-nums text-flux-white">
                    <Star className="h-3 w-3 fill-flux-terracotta text-flux-terracotta" />
                    {review.rating.toFixed(1)} / 10
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs ${sentimentBadge.className}`}
                  >
                    <Sparkles className="h-3 w-3" />
                    {sentimentBadge.text}
                  </span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-flux-off-white/90">{review.reviewText}</p>
            </div>

            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onDelete(review.movieId)}
              aria-label={`Delete review for ${review.movieTitle}`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center self-end rounded-lg border border-flux-border bg-flux-surface text-flux-muted transition-colors hover:border-flux-error/60 hover:text-flux-error disabled:opacity-40 sm:self-start"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </article>
        );
      })}
    </div>
  );
}

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<LibraryTab>('watchlist');
  const settingsQuery = useUserSettings();
  const removeListMutation = useRemoveMovieListItem();
  const deleteReviewMutation = useDeleteUserReview();

  const watchlist = settingsQuery.data?.watchlist ?? [];
  const favorites = settingsQuery.data?.favorites ?? [];
  const reviews = settingsQuery.data?.reviews ?? [];

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-flux-border bg-flux-surface p-6 md:p-8">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-magenta">
          <Settings className="h-3.5 w-3.5" />
          Cloudflare D1 • User Library &amp; Preferences
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-flux-white">User Settings</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-flux-muted">
          Manage your profile preferences, personal watchlist, favorite films, and written reviews
          ready for SLM sentiment scoring.
        </p>
      </section>

      {settingsQuery.isPending ? (
        <section
          aria-label="Loading user settings"
          className="space-y-4 rounded-xl border border-flux-border bg-flux-surface p-6"
        >
          <div className="h-6 w-48 animate-pulse rounded bg-flux-dark-gray" />
          <div className="h-28 w-full animate-pulse rounded bg-flux-dark-gray/70" />
        </section>
      ) : settingsQuery.isError ? (
        <section
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-flux-error/40 bg-flux-surface p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-flux-error" />
            <div>
              <h2 className="text-sm font-semibold text-flux-white">
                Unable to load user settings
              </h2>
              <p className="mt-1 text-sm text-flux-muted">
                Run local D1 migrations (`pnpm db:migrate:local`) and ensure the Worker BFF is
                running.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void settingsQuery.refetch()}
            className="inline-flex items-center gap-2 rounded-lg bg-flux-wine px-4 py-2 text-sm font-semibold text-flux-white transition-colors hover:bg-flux-hover"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </section>
      ) : (
        <>
          <ProfileForm
            key={settingsQuery.data.profile.updatedAt}
            profile={settingsQuery.data.profile}
          />

          <section className="rounded-xl border border-flux-border bg-flux-surface p-6 space-y-5">
            <div
              role="tablist"
              aria-label="Personal movie library sections"
              className="flex flex-wrap gap-2 border-b border-flux-border pb-4"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'watchlist'}
                onClick={() => setActiveTab('watchlist')}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                  activeTab === 'watchlist'
                    ? 'border-flux-magenta bg-flux-wine text-flux-white'
                    : 'border-flux-border bg-flux-charcoal text-flux-muted hover:text-flux-white'
                }`}
              >
                <Bookmark className="h-4 w-4" />
                <span>Watchlist ({watchlist.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'favorites'}
                onClick={() => setActiveTab('favorites')}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                  activeTab === 'favorites'
                    ? 'border-flux-magenta bg-flux-wine text-flux-white'
                    : 'border-flux-border bg-flux-charcoal text-flux-muted hover:text-flux-white'
                }`}
              >
                <Heart className="h-4 w-4" />
                <span>Favorites ({favorites.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'reviews'}
                onClick={() => setActiveTab('reviews')}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${
                  activeTab === 'reviews'
                    ? 'border-flux-magenta bg-flux-wine text-flux-white'
                    : 'border-flux-border bg-flux-charcoal text-flux-muted hover:text-flux-white'
                }`}
              >
                <MessageSquareText className="h-4 w-4" />
                <span>My Reviews ({reviews.length})</span>
              </button>
            </div>

            {activeTab === 'watchlist' && (
              <MovieListGrid
                items={watchlist}
                listType="watchlist"
                emptyMessage="Your watchlist is empty. Add titles from any Movie Details page."
                onRemove={(listType, movieId) =>
                  void removeListMutation.mutateAsync({ listType, movieId })
                }
                isRemoving={removeListMutation.isPending}
              />
            )}

            {activeTab === 'favorites' && (
              <MovieListGrid
                items={favorites}
                listType="favorite"
                emptyMessage="No favorite films saved yet. Mark your top picks from Movie Details."
                onRemove={(listType, movieId) =>
                  void removeListMutation.mutateAsync({ listType, movieId })
                }
                isRemoving={removeListMutation.isPending}
              />
            )}

            {activeTab === 'reviews' && (
              <ReviewsList
                reviews={reviews}
                onDelete={(movieId) => void deleteReviewMutation.mutateAsync(movieId)}
                isDeleting={deleteReviewMutation.isPending}
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}
