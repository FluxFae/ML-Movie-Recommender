import { Database, FileText, FlaskConical, Link2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ChatResponse, RagRetrievalMetadata, RetrievedPlotChunk } from '@ml-movie/contracts';

interface RetrievedChunksPanelProps {
  chunks: RetrievedPlotChunk[];
  retrieval?: RagRetrievalMetadata;
  provider?: ChatResponse['provider'];
  activeTurnNumber?: number;
  isLoading?: boolean;
}

export function RetrievedChunksPanel({
  chunks,
  retrieval,
  provider,
  activeTurnNumber,
  isLoading = false,
}: RetrievedChunksPanelProps) {
  const isLiveRag = provider === 'slm' || provider === 'llm';

  return (
    <aside
      aria-label="Retrieved Plot Chunks"
      className="space-y-5 rounded-xl border border-flux-border bg-flux-surface p-6 shadow-[0_6px_20px_rgba(107,31,63,0.12)]"
    >
      <div className="space-y-2 border-b border-flux-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-flux-magenta">
            <Database className="h-3.5 w-3.5" />
            Vector Retrieval Inspector
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${
              isLiveRag
                ? 'border-flux-success/40 bg-flux-success/10 text-flux-success'
                : 'border-flux-terracotta/40 bg-flux-terracotta/10 text-flux-terracotta'
            }`}
          >
            <FlaskConical className="h-3 w-3" />
            {isLiveRag ? 'Live pgvector' : 'pgvector Preview'}
          </span>
        </div>

        <h2 className="text-lg font-bold tracking-tight text-flux-white">Retrieved Plot Chunks</h2>

        {retrieval ? (
          <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px] text-flux-muted">
            <span className="rounded-md border border-flux-border bg-flux-charcoal px-2 py-0.5">
              Top-{retrieval.topK}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-flux-border bg-flux-charcoal px-2 py-0.5">
              <Link2 className="h-3 w-3 text-flux-sage" />
              join: {retrieval.joinKey}
            </span>
            <span className="rounded-md border border-flux-border bg-flux-charcoal px-2 py-0.5">
              {retrieval.latencyMs}ms
            </span>
            {activeTurnNumber !== undefined && (
              <span className="text-flux-magenta">Turn #{activeTurnNumber}</span>
            )}
          </div>
        ) : (
          <p className="font-mono text-xs text-flux-muted">
            CMU Movie Summary Corpus • Joined on tmdb_id
          </p>
        )}
      </div>

      {isLoading ? (
        <div aria-label="Retrieving plot chunks" className="space-y-3">
          {Array.from({ length: 3 }, (_, idx) => (
            <div
              key={idx}
              className="space-y-2.5 rounded-lg border border-flux-border bg-flux-charcoal/70 p-4"
            >
              <div className="h-4 w-2/3 animate-pulse rounded bg-flux-dark-gray" />
              <div className="h-14 w-full animate-pulse rounded bg-flux-dark-gray/70" />
            </div>
          ))}
        </div>
      ) : chunks.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed border-flux-border bg-flux-charcoal/50 p-5 text-sm text-flux-muted">
          <div className="flex items-center gap-2 font-semibold text-flux-white">
            <Sparkles className="h-4 w-4 text-flux-magenta" />
            <span>Didactic RAG Transparency</span>
          </div>
          <p className="text-xs leading-relaxed">
            Ask any question about plot twists, endings, or character arcs. This inspector displays
            the exact multi-paragraph chunks retrieved from the CMU Movie Summary Corpus alongside
            their pgvector cosine similarity score and TMDB join ID.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {chunks.map((chunk, index) => {
            const scorePct = Math.round(chunk.similarityScore * 100);
            return (
              <article
                key={chunk.chunkId}
                className="space-y-2.5 rounded-xl border border-flux-border bg-flux-charcoal/75 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-flux-magenta/40 bg-flux-wine/40 px-2 py-0.5 font-mono text-[11px] font-semibold text-flux-white">
                        #{index + 1}
                      </span>
                      <Link
                        to={`/recommendations/${chunk.tmdbId}`}
                        className="text-sm font-semibold text-flux-white transition-colors hover:text-flux-magenta"
                      >
                        {chunk.movieTitle}
                      </Link>
                    </div>
                    <p className="font-mono text-[11px] text-flux-muted">
                      tmdb_id: {chunk.tmdbId} • {chunk.sectionLabel}
                    </p>
                  </div>

                  <span className="rounded-full border border-flux-success/40 bg-flux-success/10 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-flux-success">
                    {chunk.similarityScore.toFixed(2)} ({scorePct}%)
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-flux-dark-gray">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-flux-wine to-flux-magenta transition-all duration-300"
                    style={{ width: `${scorePct}%` }}
                  />
                </div>

                <p className="text-xs leading-relaxed text-flux-off-white/90">{chunk.excerpt}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] text-flux-muted">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3 w-3 text-flux-slate" />
                    {chunk.sourceCorpus}
                  </span>
                  <span>
                    {chunk.chunkId} • {chunk.tokenCount} tok
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </aside>
  );
}
