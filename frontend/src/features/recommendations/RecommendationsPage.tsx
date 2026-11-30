import { MessageSquare, Sparkles } from 'lucide-react';
import { useParams } from 'react-router-dom';

export function RecommendationsPage() {
  const { movieId } = useParams<{ movieId?: string }>();

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-flux-border bg-flux-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-magenta">
            <Sparkles className="h-3.5 w-3.5" />
            Movie Focus &amp; Details
          </div>
          {movieId && (
            <span className="rounded-full border border-flux-magenta/40 bg-flux-wine/40 px-3 py-1 font-mono text-xs text-flux-white">
              Selected Movie ID: #{movieId}
            </span>
          )}
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-flux-white">
          Recommendations &amp; Movie Details
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-flux-muted">
          Select a movie from Catalog (or open this view directly with the featured fallback) to
          inspect metadata, synopsis, genres, and ML-driven recommendations.
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-flux-white">Recommended Next (Top 10 Rail)</h2>
          <span className="font-mono text-xs text-flux-muted">
            Phase 3 • /api/movies/:id/recommendations
          </span>
        </div>
        <div className="rounded-xl border border-dashed border-flux-border bg-flux-surface/60 p-6 text-sm text-flux-muted">
          Horizontal 10-movie recommendation rail will render here once Phase 3 connects the BFF
          recommendation port.
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-flux-white">
            <MessageSquare className="h-4 w-4 text-flux-magenta" />
            AI Discovery Chat
          </h2>
          <span className="font-mono text-xs text-flux-muted">Phase 3 • /api/chat</span>
        </div>
        <div className="rounded-xl border border-dashed border-flux-border bg-flux-surface/60 p-6 text-sm text-flux-muted">
          Conversational movie assistant window backed by the ChatProvider port.
        </div>
      </section>
    </div>
  );
}
