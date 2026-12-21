import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Film,
  RefreshCw,
  Sparkles,
  Star,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { RecommendedMovie } from '@ml-movie/contracts';
import { getTmdbImageUrl } from '../../../shared/api/client';

interface RecommendationsRailProps {
  movies: RecommendedMovie[];
  selectedMovieId: number | null;
  onSelectMovie: (movie: RecommendedMovie) => void;
  provider?: 'tmdb' | 'ml-model';
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
}

export function RecommendationsRail({
  movies,
  selectedMovieId,
  onSelectMovie,
  provider,
  isPending,
  isError,
  onRetry,
}: RecommendationsRailProps) {
  const providerLabel = provider === 'ml-model' ? 'ML Engine' : 'TMDB Baseline';
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, [movies.length, isPending, isError]);

  function updateScrollState() {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  function handleScrollByCards(direction: 1 | -1) {
    scrollRef.current?.scrollBy?.({ left: direction * 352, behavior: 'smooth' });
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-flux-white">
            <Sparkles className="h-4 w-4 text-flux-magenta" />
            Recommended Titles
          </h2>
          <p className="text-xs text-flux-muted">
            Top 10 related films served behind the RecommendationProvider port. Click any title to
            inspect the served recommendation facts below.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Scroll recommendations left"
            onClick={() => handleScrollByCards(-1)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-flux-border bg-flux-surface text-flux-muted transition-colors hover:border-flux-magenta/60 hover:text-flux-white ${
              canScrollLeft ? '' : 'opacity-40'
            }`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll recommendations right"
            onClick={() => handleScrollByCards(1)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-flux-border bg-flux-surface text-flux-muted transition-colors hover:border-flux-magenta/60 hover:text-flux-white ${
              canScrollRight ? '' : 'opacity-40'
            }`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {provider && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-flux-border bg-flux-surface px-3 py-1 font-mono text-xs text-flux-muted">
              <Cpu className="h-3.5 w-3.5 text-flux-sage" />
              <span>{providerLabel}</span>
            </span>
          )}
        </div>
      </div>

      {isPending ? (
        <div aria-label="Loading recommendations" className="flex gap-4 overflow-x-auto pb-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="w-40 shrink-0 overflow-hidden rounded-xl border border-flux-border bg-flux-surface/70"
            >
              <div className="aspect-[2/3] w-full animate-pulse bg-flux-dark-gray/70" />
              <div className="space-y-2 p-3">
                <div className="h-3 w-3/4 animate-pulse rounded bg-flux-dark-gray" />
                <div className="h-2.5 w-1/3 animate-pulse rounded bg-flux-dark-gray/70" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-flux-error/40 bg-flux-surface p-5 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-flux-error" />
            <p className="text-sm text-flux-muted">
              Unable to load recommendations for this title.
            </p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-flux-wine px-3.5 py-2 text-xs font-semibold text-flux-white transition-colors hover:bg-flux-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : movies.length === 0 ? (
        <div className="rounded-xl border border-flux-border bg-flux-surface p-6 text-sm text-flux-muted">
          No recommendations returned for this movie yet.
        </div>
      ) : (
        <div
          ref={scrollRef}
          role="group"
          aria-label="Recommendation candidates"
          onScroll={updateScrollState}
          className="flex snap-x gap-4 overflow-x-auto pb-3 [scrollbar-color:var(--color-flux-magenta)_var(--color-flux-dark-gray)] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-flux-magenta/70 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-flux-dark-gray"
        >
          {movies.map((movie, index) => {
            const posterUrl = getTmdbImageUrl(movie.posterPath, 'w342');
            const releaseYear = movie.releaseDate ? movie.releaseDate.slice(0, 4) : 'N/A';
            const isSelected = movie.id === selectedMovieId;
            const rank = index + 1;

            return (
              <button
                key={movie.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectMovie(movie)}
                className={`group w-40 shrink-0 snap-start overflow-hidden rounded-xl border text-left transition-all duration-200 ${
                  isSelected
                    ? 'border-flux-magenta bg-flux-wine/25 ring-2 ring-flux-magenta/40 shadow-[0_6px_20px_rgba(217,70,166,0.22)]'
                    : 'border-flux-border bg-flux-surface hover:-translate-y-0.5 hover:border-flux-magenta/70 hover:shadow-[0_6px_20px_rgba(107,31,63,0.22)]'
                }`}
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden bg-flux-charcoal">
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt={`${movie.title} poster`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-3 text-center text-flux-muted">
                      <Film className="h-6 w-6 text-flux-magenta/70" />
                      <span className="text-[11px]">No Poster</span>
                    </div>
                  )}

                  <div className="absolute left-2 top-2 rounded-full border border-flux-magenta/50 bg-flux-wine/90 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-flux-white">
                    #{rank}
                  </div>

                  <div className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-flux-border bg-flux-charcoal/90 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-flux-white">
                    <Star className="h-3 w-3 fill-flux-terracotta text-flux-terracotta" />
                    <span>{movie.voteAverage.toFixed(1)}</span>
                  </div>
                </div>

                <div className="space-y-1 p-3">
                  <h3
                    className={`line-clamp-1 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'text-flux-magenta'
                        : 'text-flux-white group-hover:text-flux-magenta'
                    }`}
                  >
                    {movie.title}
                  </h3>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[11px] tabular-nums text-flux-muted">
                      {releaseYear}
                    </p>
                    {typeof movie.score === 'number' && (
                      <p className="font-mono text-[11px] font-semibold tabular-nums text-flux-success">
                        {movie.score.toFixed(3)}
                      </p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
