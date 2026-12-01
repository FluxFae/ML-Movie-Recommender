import { AlertCircle, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { MovieListType } from '@ml-movie/contracts';
import { useCatalog, useGenres } from '../catalog/hooks/useCatalog';
import {
  useAddMovieListItem,
  useRemoveMovieListItem,
  useUpsertUserReview,
  useUserSettings,
} from '../settings/hooks/useUserSettings';
import { MovieHero } from './components/MovieHero';
import { RecommendationEvaluationPanel } from './components/RecommendationEvaluationPanel';
import { RecommendationsRail } from './components/RecommendationsRail';
import { useMovieDetail, useMovieRecommendations } from './hooks/useMovieDetails';
import { getLastViewedMovieId, setLastViewedMovieId } from './utils/lastViewedMovie';

function parseMovieId(rawId: string | undefined): number | null {
  if (!rawId) {
    return null;
  }
  const parsed = Number.parseInt(rawId, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function RecommendationsPage() {
  const { movieId: rawMovieId } = useParams<{ movieId?: string }>();
  const urlMovieId = parseMovieId(rawMovieId);
  const storedMovieId = urlMovieId === null ? getLastViewedMovieId() : null;

  const needsCatalogFallback = urlMovieId === null && storedMovieId === null;
  const fallbackCatalogQuery = useCatalog(1, { enabled: needsCatalogFallback });
  const fallbackMovieId = needsCatalogFallback
    ? (fallbackCatalogQuery.data?.results[0]?.id ?? null)
    : null;

  const activeMovieId = urlMovieId ?? storedMovieId ?? fallbackMovieId;

  useEffect(() => {
    if (activeMovieId !== null) {
      setLastViewedMovieId(activeMovieId);
    }
  }, [activeMovieId]);

  const detailQuery = useMovieDetail(activeMovieId);
  const recommendationsQuery = useMovieRecommendations(activeMovieId);
  const genresQuery = useGenres();
  const userSettingsQuery = useUserSettings();
  const addListMutation = useAddMovieListItem();
  const removeListMutation = useRemoveMovieListItem();
  const upsertReviewMutation = useUpsertUserReview();

  const [selectedRecId, setSelectedRecId] = useState<number | null>(null);

  const genreMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const genre of genresQuery.data?.genres ?? []) {
      map.set(genre.id, genre.name);
    }
    return map;
  }, [genresQuery.data]);

  const isResolvingMovie = needsCatalogFallback && fallbackCatalogQuery.isPending;

  const focusedMovie = detailQuery.data;
  const recommendations = useMemo(
    () => recommendationsQuery.data?.results ?? [],
    [recommendationsQuery.data],
  );
  const matchedIndex =
    selectedRecId !== null ? recommendations.findIndex((item) => item.id === selectedRecId) : -1;
  const resolvedIndex = matchedIndex >= 0 ? matchedIndex : 0;
  const selectedRecommendation = recommendations[resolvedIndex] ?? null;
  const selectedRank = selectedRecommendation ? resolvedIndex + 1 : 0;

  const isInWatchlist = Boolean(
    focusedMovie &&
    userSettingsQuery.data?.watchlist.some((item) => item.movieId === focusedMovie.id),
  );
  const isFavorite = Boolean(
    focusedMovie &&
    userSettingsQuery.data?.favorites.some((item) => item.movieId === focusedMovie.id),
  );
  const existingReview = focusedMovie
    ? userSettingsQuery.data?.reviews.find((review) => review.movieId === focusedMovie.id)
    : undefined;

  async function handleToggleList(listType: MovieListType, currentlyPresent: boolean) {
    if (!focusedMovie) {
      return;
    }
    if (currentlyPresent) {
      await removeListMutation.mutateAsync({ listType, movieId: focusedMovie.id });
      return;
    }
    await addListMutation.mutateAsync({
      movieId: focusedMovie.id,
      movieTitle: focusedMovie.title,
      posterPath: focusedMovie.posterPath,
      releaseYear: focusedMovie.releaseDate ? focusedMovie.releaseDate.slice(0, 4) : '',
      listType,
    });
  }

  async function handleSaveReview(input: { rating: number; reviewText: string }) {
    if (!focusedMovie) {
      return;
    }
    await upsertReviewMutation.mutateAsync({
      movieId: focusedMovie.id,
      movieTitle: focusedMovie.title,
      posterPath: focusedMovie.posterPath,
      rating: input.rating,
      reviewText: input.reviewText,
    });
  }

  return (
    <div className="space-y-8">
      {isResolvingMovie || detailQuery.isPending ? (
        <section
          aria-label="Loading movie details"
          className="rounded-xl border border-flux-border bg-flux-surface p-8"
        >
          <div className="grid gap-6 md:grid-cols-[220px_1fr]">
            <div className="mx-auto aspect-[2/3] w-44 animate-pulse rounded-xl bg-flux-dark-gray/70 md:mx-0 md:w-full" />
            <div className="space-y-4">
              <div className="h-9 w-2/3 animate-pulse rounded bg-flux-dark-gray" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-flux-dark-gray/70" />
              <div className="h-24 w-full animate-pulse rounded bg-flux-dark-gray/60" />
            </div>
          </div>
        </section>
      ) : detailQuery.isError ? (
        <section
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-flux-error/40 bg-flux-surface p-6 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-flux-error" />
            <div>
              <h1 className="text-base font-semibold text-flux-white">
                Unable to load movie details
              </h1>
              <p className="mt-1 text-sm text-flux-muted">
                Check that the Worker BFF is running and the requested movie ID is valid.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="inline-flex items-center gap-2 rounded-lg bg-flux-wine px-4 py-2 text-sm font-semibold text-flux-white transition-colors hover:bg-flux-hover"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </section>
      ) : focusedMovie ? (
        <MovieHero
          key={`hero-${focusedMovie.id}`}
          movie={focusedMovie}
          isInWatchlist={isInWatchlist}
          isFavorite={isFavorite}
          existingReview={existingReview}
          isMutatingList={addListMutation.isPending || removeListMutation.isPending}
          isSavingReview={upsertReviewMutation.isPending}
          onToggleWatchlist={() => void handleToggleList('watchlist', isInWatchlist)}
          onToggleFavorite={() => void handleToggleList('favorite', isFavorite)}
          onSaveReview={handleSaveReview}
        />
      ) : (
        <section className="rounded-xl border border-flux-border bg-flux-surface p-8 text-sm text-flux-muted">
          No featured movie is available yet. Open Catalog to pick a title.
        </section>
      )}

      <RecommendationsRail
        movies={recommendations}
        selectedMovieId={selectedRecommendation?.id ?? null}
        onSelectMovie={(movie) => setSelectedRecId(movie.id)}
        provider={recommendationsQuery.data?.provider}
        isPending={isResolvingMovie || recommendationsQuery.isPending}
        isError={recommendationsQuery.isError}
        onRetry={() => void recommendationsQuery.refetch()}
      />

      {focusedMovie && (
        <RecommendationEvaluationPanel
          key={`eval-${focusedMovie.id}`}
          anchorMovie={focusedMovie}
          selectedMovie={selectedRecommendation}
          selectedRank={selectedRank}
          totalRecommendations={recommendations.length}
          genreMap={genreMap}
        />
      )}
    </div>
  );
}
