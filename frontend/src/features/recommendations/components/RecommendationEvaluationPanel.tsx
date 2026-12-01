import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Film,
  FlaskConical,
  Layers,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { MovieDetail, MovieSummary } from '@ml-movie/contracts';
import { getTmdbImageUrl } from '../../../shared/api/client';
import {
  TOP_K_OPTIONS,
  buildRecommenderEvaluation,
  type TopKValue,
} from '../utils/recommenderEvaluation';

interface RecommendationEvaluationPanelProps {
  anchorMovie: MovieDetail;
  selectedMovie: MovieSummary | null;
  selectedRank: number;
  totalRecommendations: number;
  genreMap: ReadonlyMap<number, string>;
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function RecommendationEvaluationPanel({
  anchorMovie,
  selectedMovie,
  selectedRank,
  totalRecommendations,
  genreMap,
}: RecommendationEvaluationPanelProps) {
  const [k, setK] = useState<TopKValue>(5);

  if (!selectedMovie) {
    return (
      <section className="rounded-xl border border-flux-border bg-flux-surface p-6 text-sm text-flux-muted">
        Select a recommended title from the rail above to inspect why it entered the Top-K list and
        view Precision@K / Recall@K evaluation metrics.
      </section>
    );
  }

  const evaluation = buildRecommenderEvaluation(
    anchorMovie,
    selectedMovie,
    selectedRank,
    totalRecommendations,
    k,
    genreMap,
  );
  const posterUrl = getTmdbImageUrl(selectedMovie.posterPath, 'w500');
  const releaseYear = selectedMovie.releaseDate ? selectedMovie.releaseDate.slice(0, 4) : 'N/A';

  return (
    <section
      aria-label="Recommender Evaluation and Explainability"
      className="rounded-xl border border-flux-border bg-flux-surface p-6 shadow-[0_6px_20px_rgba(107,31,63,0.12)]"
    >
      <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:items-start">
        <div className="space-y-4 rounded-xl border border-flux-border bg-flux-charcoal/80 p-4">
          <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg border border-flux-border bg-flux-surface">
            {posterUrl ? (
              <img
                src={posterUrl}
                alt={`${selectedMovie.title} inspected recommendation`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-flux-muted">
                <Film className="h-8 w-8 text-flux-magenta/70" />
                <span className="text-xs font-medium">No Poster Available</span>
              </div>
            )}

            <span className="absolute left-2.5 top-2.5 rounded-full border border-flux-magenta/50 bg-flux-wine/90 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-flux-white">
              Rank #{evaluation.rank}
            </span>

            <span
              className={`absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                evaluation.inTopK
                  ? 'border-flux-success/50 bg-flux-charcoal/90 text-flux-success'
                  : 'border-flux-warning/50 bg-flux-charcoal/90 text-flux-warning'
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {evaluation.inTopK ? `In Top-${k}` : `Outside Top-${k}`}
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-semibold text-flux-white">{selectedMovie.title}</h3>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums text-flux-white">
                <Star className="h-3.5 w-3.5 fill-flux-terracotta text-flux-terracotta" />
                {selectedMovie.voteAverage.toFixed(1)}
              </span>
            </div>

            <p className="font-mono text-xs text-flux-muted">
              {releaseYear} • Candidate #{selectedMovie.id}
            </p>

            <p className="line-clamp-3 text-xs leading-relaxed text-flux-muted">
              {selectedMovie.overview || 'No synopsis available for this candidate.'}
            </p>

            <Link
              to={`/recommendations/${selectedMovie.id}`}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-flux-magenta/50 bg-flux-wine/40 px-3 py-2 text-xs font-semibold text-flux-white transition-colors hover:bg-flux-wine"
            >
              <span>Focus This Title</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-flux-border pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-magenta">
                <BarChart3 className="h-3.5 w-3.5" />
                Why This Entered Top-{k}
              </div>
              <h2 className="text-xl font-bold tracking-tight text-flux-white">
                Recommender Evaluation &amp; Explainability
              </h2>
              <p className="flex items-center gap-1.5 text-xs text-flux-muted">
                <FlaskConical className="h-3.5 w-3.5 text-flux-terracotta" />
                <span>
                  {evaluation.testSplitLabel} • Telemetry preview ready for MLOps integration
                </span>
              </p>
            </div>

            <div
              role="group"
              aria-label="Select K cutoff"
              className="inline-flex items-center gap-1 rounded-lg border border-flux-border bg-flux-charcoal p-1"
            >
              {TOP_K_OPTIONS.map((option) => {
                const isActive = option === k;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setK(option)}
                    className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-flux-wine text-flux-white shadow-[0_2px_8px_rgba(107,31,63,0.4)]'
                        : 'text-flux-muted hover:text-flux-white'
                    }`}
                  >
                    K = {option}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
                Precision@{k}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
                {formatPercent(evaluation.precisionAtK)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-flux-sage">
                {evaluation.confusionMatrix.truePositives} / {k} hits
              </p>
            </div>

            <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
                Recall@{k}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
                {formatPercent(evaluation.recallAtK)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-flux-muted">
                of {evaluation.confusionMatrix.totalRelevantInTestSplit} relevant
              </p>
            </div>

            <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
                NDCG@{k}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
                {evaluation.ndcgAtK.toFixed(2)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-flux-muted">Rank discount</p>
            </div>

            <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
                Candidate Fit
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-magenta">
                {formatPercent(evaluation.compositeScore)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-flux-muted">
                Rank #{evaluation.rank} / {totalRecommendations}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-muted">
              <Layers className="h-3.5 w-3.5 text-flux-magenta" />
              Test Split Evaluation Matrix (Top-{k})
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-flux-success/30 bg-flux-success/10 p-3">
                <p className="font-mono text-[11px] text-flux-success">True Positives (TP)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-flux-white">
                  {evaluation.confusionMatrix.truePositives}
                </p>
              </div>
              <div className="rounded-lg border border-flux-warning/30 bg-flux-warning/10 p-3">
                <p className="font-mono text-[11px] text-flux-warning">False Positives (FP)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-flux-white">
                  {evaluation.confusionMatrix.falsePositives}
                </p>
              </div>
              <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3">
                <p className="font-mono text-[11px] text-flux-muted">False Negatives (FN)</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-flux-white">
                  {evaluation.confusionMatrix.falseNegatives}
                </p>
              </div>
              <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3">
                <p className="font-mono text-[11px] text-flux-muted">Test Split Relevant</p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-flux-white">
                  {evaluation.confusionMatrix.totalRelevantInTestSplit}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-muted">
              <Activity className="h-3.5 w-3.5 text-flux-magenta" />
              Signal Breakdown vs “{anchorMovie.title}”
            </h3>

            <div className="space-y-2.5">
              {evaluation.featureBreakdown.map((feature) => {
                const scorePct = Math.round(feature.score * 100);
                const weightedPct = (feature.weightedContribution * 100).toFixed(1);
                return (
                  <div
                    key={feature.id}
                    className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-flux-white">
                          {feature.label}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                            feature.source === 'live-metadata'
                              ? 'border-flux-sage/40 bg-flux-sage/10 text-flux-sage'
                              : 'border-flux-terracotta/40 bg-flux-terracotta/10 text-flux-terracotta'
                          }`}
                        >
                          {feature.source === 'live-metadata' ? 'Live Metadata' : 'MLOps Preview'}
                        </span>
                      </div>

                      <span className="font-mono text-xs tabular-nums text-flux-white">
                        {scorePct}%{' '}
                        <span className="text-flux-muted">
                          (w {(feature.weight * 100).toFixed(0)}% → +{weightedPct} pts)
                        </span>
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-flux-dark-gray">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-flux-wine to-flux-magenta transition-all duration-300"
                        style={{ width: `${scorePct}%` }}
                      />
                    </div>

                    <p className="mt-1.5 font-mono text-[11px] text-flux-muted">
                      {feature.rawDetail}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
