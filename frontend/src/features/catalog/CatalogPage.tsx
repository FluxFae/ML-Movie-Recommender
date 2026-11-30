import { AlertCircle, BrainCircuit, Database, RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import heroBannerImage from '../../assets/Gemini_Generated_Image_Hero.jpg';
import { MovieCard } from './components/MovieCard';
import { Pagination } from './components/Pagination';
import { useCatalog, useGenres } from './hooks/useCatalog';

const MAX_PAGE = 500;
const SKELETON_COUNT = 20;

function parsePageParam(rawPage: string | null): number {
  if (!rawPage) {
    return 1;
  }
  const parsed = Number.parseInt(rawPage, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return Math.min(parsed, MAX_PAGE);
}

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePageParam(searchParams.get('page'));

  const catalogQuery = useCatalog(page);
  const genresQuery = useGenres();

  const genreMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const genre of genresQuery.data?.genres ?? []) {
      map.set(genre.id, genre.name);
    }
    return map;
  }, [genresQuery.data]);

  function handlePageChange(nextPage: number) {
    const clamped = Math.max(1, Math.min(nextPage, catalogQuery.data?.totalPages ?? MAX_PAGE));
    if (clamped === 1) {
      setSearchParams({});
    } else {
      setSearchParams({ page: String(clamped) });
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const movies = catalogQuery.data?.results ?? [];
  const totalPages = catalogQuery.data?.totalPages ?? 1;
  const sourceLabel = catalogQuery.data?.source === 'cache' ? 'Edge Cache' : 'TMDB Live';

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-xl border border-flux-border bg-flux-surface p-6 shadow-[0_6px_20px_rgba(107,31,63,0.12)] md:p-8">
        <div className="grid gap-6 lg:grid-cols-[1.05fr_1.35fr] lg:items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-flux-magenta/40 bg-flux-wine/40 px-3 py-1 font-mono text-xs uppercase tracking-wider text-flux-magenta">
              <BrainCircuit className="h-3.5 w-3.5" />
              Backend ML &amp; SLM Showcase
            </span>
            <h1 className="text-4xl font-bold tracking-tight text-flux-white">ML Movie</h1>
            <p className="max-w-2xl text-base leading-relaxed text-flux-muted">
              An interactive frontend surfacing backend Machine Learning recommendations, Small
              Language Model sentiment analysis, and conversational discovery—powered initially by
              the TMDB API and cached at the edge.
            </p>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-flux-border bg-flux-charcoal shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
            <img
              src={heroBannerImage}
              alt="ML Movie AI recommendation showcase"
              className="h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-flux-charcoal/40 via-transparent to-flux-wine/15"
            />
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-flux-white">
              Catalog Discovery Grid
            </h2>
            <p className="text-sm text-flux-muted">
              Category-diversified titles served in 20-item pages to keep TMDB edge caching lean.
            </p>
          </div>

          {catalogQuery.data && (
            <div className="inline-flex items-center gap-2 rounded-full border border-flux-border bg-flux-surface px-3 py-1 font-mono text-xs text-flux-muted">
              <Database className="h-3.5 w-3.5 text-flux-sage" />
              <span>{sourceLabel}</span>
              {catalogQuery.isFetching && <span className="text-flux-magenta">• Updating</span>}
            </div>
          )}
        </div>

        {catalogQuery.isPending ? (
          <div
            aria-label="Loading catalog"
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
          >
            {Array.from({ length: SKELETON_COUNT }, (_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-xl border border-flux-border bg-flux-surface/70"
              >
                <div className="aspect-[2/3] w-full animate-pulse bg-flux-dark-gray/70" />
                <div className="space-y-2 p-3.5">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-flux-dark-gray" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-flux-dark-gray/70" />
                </div>
              </div>
            ))}
          </div>
        ) : catalogQuery.isError ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-xl border border-flux-error/40 bg-flux-surface p-6 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-flux-error" />
              <div>
                <h3 className="text-sm font-semibold text-flux-white">
                  Unable to load catalog movies
                </h3>
                <p className="mt-1 text-sm text-flux-muted">
                  Verify that the Worker BFF is running and TMDB_READ_TOKEN is configured in
                  backend/.dev.vars.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void catalogQuery.refetch()}
              className="inline-flex items-center gap-2 rounded-lg bg-flux-wine px-4 py-2 text-sm font-semibold text-flux-white transition-colors hover:bg-flux-hover"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : movies.length === 0 ? (
          <div className="rounded-xl border border-flux-border bg-flux-surface p-8 text-center text-sm text-flux-muted">
            No movies found for page {page}.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {movies.map((movie) => (
                <MovieCard key={movie.id} movie={movie} genreMap={genreMap} />
              ))}
            </div>

            <Pagination
              currentPage={catalogQuery.data.page}
              totalPages={totalPages}
              onPageChange={handlePageChange}
              isFetching={catalogQuery.isFetching}
            />
          </>
        )}
      </section>
    </div>
  );
}
