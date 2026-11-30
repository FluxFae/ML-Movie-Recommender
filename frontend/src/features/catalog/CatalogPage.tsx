import { BrainCircuit, Film } from 'lucide-react';

export function CatalogPage() {
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-xl border border-flux-border bg-flux-surface p-8 shadow-[0_6px_20px_rgba(107,31,63,0.12)]">
        <div className="grid gap-6 md:grid-cols-[1.5fr_1fr] md:items-center">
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

          <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed border-flux-border bg-flux-charcoal/80 p-6 text-center">
            <div className="space-y-2">
              <Film className="mx-auto h-8 w-8 text-flux-magenta" />
              <p className="text-sm font-semibold text-flux-white">Hero Banner Slot</p>
              <p className="font-mono text-xs text-flux-muted">
                Custom artwork to be added in Phase 2
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-tight text-flux-white">
            Catalog Discovery Grid
          </h2>
          <span className="font-mono text-xs text-flux-muted">Phase 2 • TMDB Edge Cached</span>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {Array.from({ length: 10 }, (_, index) => (
            <div
              key={index}
              className="aspect-[2/3] rounded-xl border border-flux-border bg-flux-surface/70 p-4 flex flex-col justify-end"
            >
              <div className="space-y-1.5">
                <div className="h-3 w-3/4 rounded bg-flux-dark-gray" />
                <div className="h-2.5 w-1/2 rounded bg-flux-dark-gray/70" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
