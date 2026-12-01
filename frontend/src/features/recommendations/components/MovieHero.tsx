import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Clock,
  Film,
  Globe,
  Heart,
  MessageSquarePlus,
  Sparkles,
  Star,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MovieDetail, UserReview } from '@ml-movie/contracts';
import { getTmdbImageUrl } from '../../../shared/api/client';

interface MovieHeroProps {
  movie: MovieDetail;
  isInWatchlist?: boolean;
  isFavorite?: boolean;
  existingReview?: UserReview;
  isMutatingList?: boolean;
  onToggleWatchlist?: () => void;
  onToggleFavorite?: () => void;
}

function formatRuntime(minutes: number | null): string {
  if (minutes === null || minutes <= 0) {
    return 'N/A';
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) {
    return `${mins}m`;
  }
  return `${hours}h ${mins}m`;
}

export function MovieHero({
  movie,
  isInWatchlist = false,
  isFavorite = false,
  existingReview,
  isMutatingList = false,
  onToggleWatchlist,
  onToggleFavorite,
}: MovieHeroProps) {
  const posterUrl = getTmdbImageUrl(movie.posterPath, 'w500');
  const backdropUrl = getTmdbImageUrl(movie.backdropPath, 'w780');
  const releaseYear = movie.releaseDate ? movie.releaseDate.slice(0, 4) : 'N/A';

  return (
    <section className="relative overflow-hidden rounded-xl border border-flux-border bg-flux-surface shadow-[0_6px_20px_rgba(107,31,63,0.16)]">
      {backdropUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: `url(${backdropUrl})` }}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-flux-charcoal via-flux-surface/95 to-flux-surface/85"
      />

      <div className="relative z-10 space-y-6 p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg border border-flux-border bg-flux-charcoal/80 px-3 py-1.5 text-xs font-semibold text-flux-muted transition-colors hover:border-flux-magenta/70 hover:text-flux-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Catalog</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-flux-magenta/40 bg-flux-wine/40 px-3 py-1 font-mono text-xs text-flux-magenta">
            <Sparkles className="h-3.5 w-3.5" />
            Focused Title • #{movie.id}
          </span>
        </div>

        <div className="grid gap-6 md:grid-cols-[220px_1fr] md:items-start">
          <div className="mx-auto w-44 overflow-hidden rounded-xl border border-flux-border bg-flux-charcoal md:mx-0 md:w-full">
            <div className="aspect-[2/3]">
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={`${movie.title} poster`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-flux-muted">
                  <Film className="h-8 w-8 text-flux-magenta/70" />
                  <span className="text-xs font-medium">No Poster Available</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-flux-white md:text-4xl">
                {movie.title}
              </h1>
              {movie.tagline && (
                <p className="mt-1.5 text-sm italic text-flux-muted">“{movie.tagline}”</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-flux-muted">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-flux-border bg-flux-charcoal/80 px-2.5 py-1 text-flux-white">
                <Star className="h-3.5 w-3.5 fill-flux-terracotta text-flux-terracotta" />
                {movie.voteAverage.toFixed(1)}
                <span className="text-flux-muted">({movie.voteCount.toLocaleString()} votes)</span>
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-md border border-flux-border bg-flux-charcoal/80 px-2.5 py-1">
                <Calendar className="h-3.5 w-3.5 text-flux-magenta" />
                {releaseYear}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-md border border-flux-border bg-flux-charcoal/80 px-2.5 py-1">
                <Clock className="h-3.5 w-3.5 text-flux-sage" />
                {formatRuntime(movie.runtime)}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-md border border-flux-border bg-flux-charcoal/80 px-2.5 py-1 uppercase">
                <Globe className="h-3.5 w-3.5 text-flux-slate" />
                {movie.originalLanguage}
              </span>
            </div>

            {movie.genres.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {movie.genres.map((genre) => (
                  <span
                    key={genre.id}
                    className="rounded-full border border-flux-magenta/30 bg-flux-wine/30 px-3 py-1 text-xs font-medium text-flux-white"
                  >
                    {genre.name}
                  </span>
                ))}
              </div>
            )}

            <p className="max-w-3xl text-sm leading-relaxed text-flux-off-white/90 md:text-base">
              {movie.overview || 'No synopsis available for this title.'}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              {onToggleWatchlist && (
                <button
                  type="button"
                  disabled={isMutatingList}
                  onClick={onToggleWatchlist}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    isInWatchlist
                      ? 'border-flux-magenta bg-flux-wine text-flux-white'
                      : 'border-flux-border bg-flux-charcoal/80 text-flux-white hover:border-flux-magenta/70'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>{isInWatchlist ? 'In Watchlist' : 'Add to Watchlist'}</span>
                </button>
              )}

              {onToggleFavorite && (
                <button
                  type="button"
                  disabled={isMutatingList}
                  onClick={onToggleFavorite}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    isFavorite
                      ? 'border-flux-magenta bg-flux-wine text-flux-white'
                      : 'border-flux-border bg-flux-charcoal/80 text-flux-white hover:border-flux-magenta/70'
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" />
                  <span>{isFavorite ? 'Favorited' : 'Add to Favorites'}</span>
                </button>
              )}

              <Link
                to={`/reviews/${movie.id}`}
                className="inline-flex items-center gap-2 rounded-lg border border-flux-border bg-flux-charcoal/80 px-3.5 py-2 text-xs font-semibold text-flux-white transition-colors hover:border-flux-magenta/70"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 text-flux-magenta" />
                <span>{existingReview ? 'Edit Review' : 'Write Review'}</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
