import { ExternalLink, MessagesSquare, Film } from 'lucide-react';
import tmdbLogo from '../../assets/tmdb-logo.svg';

const linkClass =
  'inline-flex items-center gap-1 font-medium text-flux-magenta underline-offset-4 transition-colors hover:text-flux-white hover:underline';

export function CreditsPage() {
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-xl border border-flux-border bg-flux-surface p-6 shadow-[0_6px_20px_rgba(107,31,63,0.12)] md:p-8">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-flux-magenta/40 bg-flux-wine/40 px-3 py-1 font-mono text-xs uppercase tracking-wider text-flux-magenta">
            Attribution
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-flux-white">
            Credits &amp; Attribution
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-flux-muted">
            ML Movie uses movie metadata, images, and plot summaries produced by the projects below.
            Their licences require the attribution shown on this page.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="credits-tmdb"
        className="space-y-4 rounded-xl border border-flux-border bg-flux-surface p-6"
      >
        <div className="flex items-center gap-3">
          <Film className="h-5 w-5 shrink-0 text-flux-magenta" aria-hidden="true" />
          <h2 id="credits-tmdb" className="text-xl font-semibold tracking-tight text-flux-white">
            Movie Metadata &amp; Images
          </h2>
        </div>
        <div className="space-y-4 text-sm leading-relaxed text-flux-muted">
          <p>
            Movie details, ratings, genre labels, and poster and backdrop artwork shown throughout
            the catalog and recommendations come from{' '}
            <a
              href="https://www.themoviedb.org/"
              target="_blank"
              rel="noreferrer"
              className={linkClass}
            >
              themoviedb.org
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            .
          </p>
          <div className="flex flex-col gap-3 rounded-lg border border-flux-border bg-flux-charcoal p-4 sm:flex-row sm:items-center">
            <img src={tmdbLogo} alt="TMDB logo" className="h-6 w-auto shrink-0" />
            <p className="font-medium text-flux-white">
              This product uses the TMDb API but is not endorsed or certified by TMDb.
            </p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="credits-chat"
        className="space-y-4 rounded-xl border border-flux-border bg-flux-surface p-6"
      >
        <div className="flex items-center gap-3">
          <MessagesSquare className="h-5 w-5 shrink-0 text-flux-magenta" aria-hidden="true" />
          <h2 id="credits-chat" className="text-xl font-semibold tracking-tight text-flux-white">
            Plot RAG Chat
          </h2>
        </div>
        <div className="space-y-4 text-sm leading-relaxed text-flux-muted">
          <p>
            The plot summaries retrieved by the chat come from the{' '}
            <a
              href="http://www.cs.cmu.edu/~ark/personas/"
              target="_blank"
              rel="noreferrer"
              className={linkClass}
            >
              CMU Movie Summary Corpus
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>{' '}
            (CC-BY-SA-3.0) and{' '}
            <a
              href="https://www.wikipedia.org/"
              target="_blank"
              rel="noreferrer"
              className={linkClass}
            >
              Wikipedia
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>{' '}
            (CC-BY-SA-4.0). Each summary keeps its source page and licence metadata in the{' '}
            <a
              href="https://huggingface.co/datasets/FluxFae/ml-movie-catalog-2026"
              target="_blank"
              rel="noreferrer"
              className={linkClass}
            >
              ML Movie Catalog dataset
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            , published under CC-BY-SA-4.0.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <a
                href="https://creativecommons.org/licenses/by-sa/3.0/"
                target="_blank"
                rel="noreferrer"
                className={linkClass}
              >
                CC-BY-SA-3.0
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>{' '}
              — CMU Movie Summary Corpus plot summaries.
            </li>
            <li>
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noreferrer"
                className={linkClass}
              >
                CC-BY-SA-4.0
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>{' '}
              — English Wikipedia plot summaries and the published catalog.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
