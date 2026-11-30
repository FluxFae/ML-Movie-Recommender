import { Film, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MovieSummary } from '@ml-movie/contracts';
import { getTmdbImageUrl } from '../../../shared/api/client';

interface MovieCardProps {
  movie: MovieSummary;
  genreMap: ReadonlyMap<number, string>;
}

export function MovieCard({ movie, genreMap }: MovieCardProps) {
  const posterUrl = getTmdbImageUrl(movie.posterPath, 'w500');
  const releaseYear = movie.releaseDate ? movie.releaseDate.slice(0, 4) : 'N/A';
  const genreNames = movie.genreIds
    .map((id) => genreMap.get(id))
    .filter((name): name is string => Boolean(name))
    .slice(0, 2);

  return (
    <Link
      to={`/recommendations/${movie.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-flux-border bg-flux-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-flux-magenta/70 hover:shadow-[0_6px_20px_rgba(107,31,63,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flux-magenta"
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
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-flux-muted">
            <Film className="h-8 w-8 text-flux-magenta/70" />
            <span className="text-xs font-medium">No Poster Available</span>
          </div>
        )}

        <div className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-flux-border bg-flux-charcoal/90 px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-flux-white backdrop-blur-sm">
          <Star className="h-3 w-3 fill-flux-terracotta text-flux-terracotta" />
          <span>{movie.voteAverage.toFixed(1)}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
        <div className="space-y-1">
          <h3 className="line-clamp-1 text-sm font-semibold text-flux-white transition-colors group-hover:text-flux-magenta">
            {movie.title}
          </h3>
          <p className="font-mono text-xs tabular-nums text-flux-muted">{releaseYear}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {genreNames.length > 0 ? (
            genreNames.map((genre) => (
              <span
                key={genre}
                className="rounded-md border border-flux-border bg-flux-charcoal/80 px-2 py-0.5 text-[11px] font-medium text-flux-muted"
              >
                {genre}
              </span>
            ))
          ) : (
            <span className="rounded-md border border-flux-border bg-flux-charcoal/80 px-2 py-0.5 text-[11px] font-medium text-flux-muted">
              Cinema
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
