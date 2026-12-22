import {
  Activity,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Database,
  Film,
  FlaskConical,
  Layers,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  MovieDetail,
  RecommendationsMetricsResponse,
  RecommendedMovie,
} from '@ml-movie/contracts';
import { getTmdbImageUrl } from '../../../shared/api/client';
import {
  buildServedRecommendationFacts,
  type ServedScoreStats,
} from '../utils/recommenderEvaluation';
import { RECOMMENDER_OFFLINE_EVIDENCE } from '../utils/recommenderOfflineEvidence';

interface RecommendationEvaluationPanelProps {
  anchorMovie: MovieDetail;
  selectedMovie: RecommendedMovie | null;
  selectedRank: number;
  recommendations: readonly RecommendedMovie[];
  provider?: 'tmdb' | 'ml-model';
  modelVersion?: string;
  metrics?: RecommendationsMetricsResponse | null;
  onSelectCandidateId: (movieId: number) => void;
}

interface ScoredCandidate {
  id: number;
  title: string;
  score: number;
  rank: number;
}

const integerFormatter = new Intl.NumberFormat('en-US');

function formatInteger(value: number): string {
  return integerFormatter.format(value);
}

function formatScore(value: number): string {
  return value.toFixed(3);
}

function formatMetricValue(value: number): string {
  return String(value);
}

function formatRelativeLift(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

function formatDelta(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(3)}`;
}

function ScoreTile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
      <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">{label}</p>
      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">{value}</p>
      <p className="mt-1 font-mono text-[11px] text-flux-muted">{hint}</p>
    </div>
  );
}

function ScoreDistribution({
  stats,
  selectedScore,
  selectedId,
  candidates,
  onSelectCandidateId,
}: {
  stats: ServedScoreStats;
  selectedScore: number | null;
  selectedId: number;
  candidates: readonly ScoredCandidate[];
  onSelectCandidateId: (movieId: number) => void;
}) {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const hovered = candidates.find((candidate) => candidate.id === hoveredId) ?? null;
  const delta = selectedScore !== null ? selectedScore - stats.median : null;

  const normalize = (value: number): number => {
    if (stats.max <= stats.min) {
      return 0.5;
    }
    return Math.min(1, Math.max(0, (value - stats.min) / (stats.max - stats.min)));
  };
  const toX = (value: number): number => 18 + normalize(value) * 384;
  const medianX = toX(stats.median);
  const selectedX = selectedScore !== null ? toX(selectedScore) : null;

  return (
    <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
          Similarity Score Distribution
        </p>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-flux-muted">
          <span>
            MIN <strong className="font-semibold text-flux-white">{formatScore(stats.min)}</strong>
          </span>
          <span aria-hidden="true">•</span>
          <span>
            MEDIAN{' '}
            <strong className="font-semibold text-flux-white">{formatScore(stats.median)}</strong>
          </span>
          <span aria-hidden="true">•</span>
          <span>
            MAX <strong className="font-semibold text-flux-white">{formatScore(stats.max)}</strong>
          </span>
        </div>
      </div>

      <div className="mt-3 grid gap-4 md:grid-cols-[190px_1fr] md:items-center">
        <div className="border-b border-flux-border pb-3 md:border-b-0 md:border-r md:pb-0 md:pr-4">
          <span className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
            Selected Score
          </span>
          {selectedScore !== null ? (
            <>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-flux-success">
                {formatScore(selectedScore)}
              </p>
              {delta !== null && (
                <p
                  className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                    delta >= 0 ? 'text-flux-success' : 'text-flux-warning'
                  }`}
                >
                  {formatDelta(delta)} vs p50
                </p>
              )}
            </>
          ) : (
            <p className="mt-1 font-mono text-sm font-semibold text-flux-muted">
              No Similarity Score
            </p>
          )}
        </div>

        <div className="min-w-0">
          <div className="mb-2 flex min-h-[16px] items-center gap-1.5 font-mono text-[11px]">
            <span className="shrink-0 text-flux-magenta">Click ticks to inspect the slate:</span>
            {hovered && (
              <span
                className="truncate text-flux-white"
                title={`${hovered.title} (${formatScore(hovered.score)})`}
              >
                {`${hovered.title} (${formatScore(hovered.score)})`}
              </span>
            )}
          </div>
          <div className="rounded-lg border border-flux-border bg-flux-surface/70 px-2 py-1.5">
            <svg
              viewBox="0 0 420 58"
              className="h-14 w-full overflow-visible"
              role="group"
              aria-label="Candidate similarity rug plot"
            >
              <line
                x1={18}
                y1={29}
                x2={402}
                y2={29}
                stroke="currentColor"
                className="text-flux-border"
                strokeWidth={3}
                strokeLinecap="round"
              />
              <line
                x1={toX(stats.min)}
                y1={29}
                x2={toX(stats.max)}
                y2={29}
                stroke="currentColor"
                className="text-flux-magenta/50"
                strokeWidth={8}
                strokeLinecap="round"
              />
              <line
                x1={medianX}
                y1={12}
                x2={medianX}
                y2={46}
                stroke="currentColor"
                className="text-flux-muted"
                strokeWidth={1.5}
                strokeDasharray="2.5 2.5"
              />
              <text
                x={medianX}
                y={8}
                textAnchor="middle"
                className="fill-flux-muted font-mono text-[8px]"
              >
                p50
              </text>

              {candidates.map((candidate) => {
                const x = toX(candidate.score);
                const isSelected = candidate.id === selectedId;
                return (
                  <g
                    key={candidate.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`#${candidate.rank} ${candidate.title}: ${formatScore(candidate.score)}`}
                    className="cursor-pointer focus:outline-none"
                    onMouseEnter={() => setHoveredId(candidate.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => onSelectCandidateId(candidate.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelectCandidateId(candidate.id);
                      }
                    }}
                  >
                    <title>{`#${candidate.rank} ${candidate.title} (${formatScore(candidate.score)})`}</title>
                    <line
                      x1={x}
                      y1={isSelected ? 8 : 16}
                      x2={x}
                      y2={isSelected ? 50 : 42}
                      stroke="transparent"
                      strokeWidth={18}
                      strokeLinecap="round"
                    />
                    <line
                      x1={x}
                      y1={isSelected ? 10 : 19}
                      x2={x}
                      y2={isSelected ? 48 : 39}
                      stroke="currentColor"
                      className={
                        isSelected
                          ? 'text-flux-magenta'
                          : 'text-flux-medium-gray hover:text-flux-white'
                      }
                      strokeWidth={isSelected ? 4.5 : 3}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

              {selectedX !== null && (
                <circle
                  cx={selectedX}
                  cy={29}
                  r={6}
                  fill="currentColor"
                  className="text-flux-success"
                  stroke="#1a1a1a"
                  strokeWidth={2.5}
                />
              )}
            </svg>
          </div>

          <div className="mt-1.5 font-mono text-[11px] text-flux-muted">
            <span>
              {stats.scoredCount} of {stats.totalCount} results carry a provider score (cosine
              similarity, 0..1).
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ServedOfflineEvaluationBlock({ metrics }: { metrics: RecommendationsMetricsResponse }) {
  const cf = metrics.models.collaborativeFilteringSvd;
  const baseline = metrics.models.popularityBaseline;
  const metricCards = [
    {
      id: 'ndcg',
      label: 'NDCG@10',
      cfValue: cf.ndcgAtK,
      baselineValue: baseline.ndcgAtK,
      lift: metrics.relativeLiftPct.ndcgAtK,
    },
    {
      id: 'precision',
      label: 'Precision@10',
      cfValue: cf.precisionAtK,
      baselineValue: baseline.precisionAtK,
      lift: metrics.relativeLiftPct.precisionAtK,
    },
    {
      id: 'recall',
      label: 'Recall@10',
      cfValue: cf.recallAtK,
      baselineValue: baseline.recallAtK,
      lift: metrics.relativeLiftPct.recallAtK,
    },
    {
      id: 'coverage',
      label: 'Catalog Coverage@10',
      cfValue: cf.catalogCoverage,
      baselineValue: baseline.catalogCoverage,
      lift: null,
    },
  ];
  const { temporalLeakage, baselineBeat } = metrics.gates;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-muted">
          <Layers className="h-3.5 w-3.5 text-flux-magenta" />
          Offline Evaluation — Served by MLOps
        </h3>
        <span className="rounded-full border border-flux-sage/40 bg-flux-sage/10 px-2 py-0.5 font-mono text-[10px] text-flux-sage">
          Model-Level Holdout
        </span>
      </div>

      <p className="break-words font-mono text-[11px] text-flux-muted">
        Model: {metrics.model.name} ({metrics.model.similarity}) • {metrics.model.nFactors} latent
        factors • Generated {metrics.generatedAt}.
      </p>
      <p className="font-mono text-[11px] text-flux-muted">
        Model-level holdout over 10,000 evaluated users — the same figures for every title.
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metricCards.map((metric) => {
          const maxValue = Math.max(metric.cfValue, metric.baselineValue);
          const barWidth = maxValue > 0 ? Math.min(100, (metric.cfValue / maxValue) * 100) : 0;
          return (
            <div
              key={metric.id}
              className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
                  {metric.label}
                </p>
                {metric.lift !== null && (
                  <span className="shrink-0 rounded-full border border-flux-success/40 bg-flux-success/10 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-flux-success">
                    {formatRelativeLift(metric.lift)} lift
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
                {formatMetricValue(metric.cfValue)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-flux-muted">
                vs {formatMetricValue(metric.baselineValue)} popularity
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-flux-dark-gray">
                <div
                  className="h-full rounded-full bg-flux-success"
                  style={{ width: `${barWidth}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <details className="group rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-flux-muted">
              <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
              Temporal Leakage Gate
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                temporalLeakage.passed
                  ? 'border-flux-sage/40 bg-flux-sage/10 text-flux-sage'
                  : 'border-flux-error/40 bg-flux-error/10 text-flux-error'
              }`}
            >
              {temporalLeakage.passed ? 'Passed' : 'Failed'}
            </span>
          </summary>
          <ul className="mt-2 space-y-1 font-mono text-[11px] text-flux-muted">
            <li>Eligible users {formatInteger(temporalLeakage.eligibleUsers)}</li>
            <li>
              Train ratings {formatInteger(temporalLeakage.trainRatings)} • Test ratings{' '}
              {formatInteger(temporalLeakage.testRatings)}
            </li>
            <li>
              Per-user max train &lt;= min test:{' '}
              {temporalLeakage.perUserMaxTrainLeMinTest ? 'Yes' : 'No'}
            </li>
            <li>
              User-item overlap {formatInteger(temporalLeakage.userItemOverlapCount)} • Seen-item
              leakage {formatInteger(temporalLeakage.seenItemLeakageCount)}
            </li>
          </ul>
        </details>

        <details className="group rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-flux-muted">
              <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
              Baseline Beat Gate
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                baselineBeat.passed
                  ? 'border-flux-sage/40 bg-flux-sage/10 text-flux-sage'
                  : 'border-flux-error/40 bg-flux-error/10 text-flux-error'
              }`}
            >
              {baselineBeat.passed ? 'Passed' : 'Failed'}
            </span>
          </summary>
          <ul className="mt-2 space-y-1 font-mono text-[11px] text-flux-muted">
            <li>Reference K {baselineBeat.referenceK}</li>
            <li>
              NDCG@10 {formatMetricValue(baselineBeat.cfNdcgAt10)} vs baseline{' '}
              {formatMetricValue(baselineBeat.baselineNdcgAt10)}
            </li>
            <li>
              Precision@10 {formatMetricValue(baselineBeat.cfPrecisionAt10)} vs baseline{' '}
              {formatMetricValue(baselineBeat.baselinePrecisionAt10)}
            </li>
            <li>
              Recall@10 {formatMetricValue(baselineBeat.cfRecallAt10)} vs baseline{' '}
              {formatMetricValue(baselineBeat.baselineRecallAt10)}
            </li>
          </ul>
        </details>
      </div>
    </div>
  );
}

function OfflineEvaluationBlock({ metrics }: { metrics?: RecommendationsMetricsResponse | null }) {
  if (metrics) {
    return <ServedOfflineEvaluationBlock metrics={metrics} />;
  }
  const evidence = RECOMMENDER_OFFLINE_EVIDENCE;
  const { holdout, dataset } = evidence;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-muted">
          <Layers className="h-3.5 w-3.5 text-flux-magenta" />
          Offline Evaluation — Reported by {evidence.providerLabel}
        </h3>
        <span className="rounded-full border border-flux-sage/40 bg-flux-sage/10 px-2 py-0.5 font-mono text-[10px] text-flux-sage">
          Static Snapshot
        </span>
      </div>

      <p className="break-words font-mono text-[11px] text-flux-muted">
        Provenance: {evidence.artifactRepository} @ {evidence.artifactCommit} (dataset artifact,
        model_version {evidence.modelVersion}). Source: {evidence.sourceDocument}{' '}
        {evidence.sourceSection}, snapshot {evidence.sourceSnapshot}.
      </p>
      <p className="font-mono text-[11px] text-flux-muted">
        Static snapshot bundled in the app (served metrics unavailable) — model-level holdout over
        10,000 evaluated users, the same figures for every title.
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {evidence.holdoutMetrics.map((metric) => (
          <div
            key={metric.id}
            className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
                {metric.label}
              </p>
              {metric.reportedDelta && (
                <span className="shrink-0 rounded-full border border-flux-success/40 bg-flux-success/10 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-flux-success">
                  {metric.reportedDelta} lift
                </span>
              )}
            </div>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
              {metric.recommended}
            </p>
            <p className="mt-1 font-mono text-[11px] text-flux-muted">
              vs {metric.popularityBaseline} popularity
            </p>
          </div>
        ))}
      </div>

      <ul className="grid gap-1.5 font-mono text-[11px] text-flux-muted sm:grid-cols-2">
        <li>
          Training matrix: {formatInteger(dataset.trainingUsers)} users x{' '}
          {formatInteger(dataset.trainingItems)} items
        </li>
        <li>{formatInteger(dataset.positiveInteractions)} positive interactions</li>
        <li>{formatInteger(dataset.linkedRatings)} linked ratings</li>
        <li>
          {formatInteger(holdout.evaluatedUsers)} evaluated users at K = {holdout.cutoffK}
        </li>
        <li>
          Export: {formatInteger(dataset.itemToItemRows)} item-to-item rows,{' '}
          {dataset.neighboursPerItem} neighbours per item
        </li>
        <li>Latent factors: {dataset.latentFactors} per item</li>
        <li>
          Coverage: {formatInteger(dataset.servedMovies)} of {formatInteger(dataset.catalogMovies)}{' '}
          catalog movies ({dataset.servedCoveragePercent}%)
        </li>
      </ul>

      <p className="font-mono text-[11px] text-flux-muted">
        {holdout.split}; positives are {holdout.positives}; {holdout.itemFloor}; {holdout.userFloor}
        ; scored at K = {holdout.cutoffK} against a popularity baseline on the identical holdout.
      </p>

      <p className="flex items-start gap-1.5 font-mono text-[11px] text-flux-muted">
        <Database className="mt-0.5 h-3 w-3 shrink-0 text-flux-sage" />
        <span>{evidence.provenanceNote}</span>
      </p>
    </div>
  );
}

export function RecommendationOfflineEvaluation({
  metrics,
}: {
  metrics?: RecommendationsMetricsResponse | null;
}) {
  return (
    <section
      aria-label="Model-Level Offline Evaluation"
      className="rounded-xl border border-dashed border-flux-border bg-flux-surface p-6 shadow-[0_6px_20px_rgba(107,31,63,0.08)]"
    >
      <OfflineEvaluationBlock metrics={metrics} />
    </section>
  );
}

export function RecommendationEvaluationPanel({
  anchorMovie,
  selectedMovie,
  selectedRank,
  recommendations,
  provider,
  modelVersion,
  metrics,
  onSelectCandidateId,
}: RecommendationEvaluationPanelProps) {
  if (!selectedMovie) {
    return (
      <section
        aria-label="Recommender Evaluation and Explainability"
        className="space-y-6 rounded-xl border border-flux-border bg-flux-surface p-6 shadow-[0_6px_20px_rgba(107,31,63,0.12)]"
      >
        <p className="text-sm text-flux-muted">
          Select a recommended title from the rail above to inspect the served recommendation facts
          for “{anchorMovie.title}”.
        </p>
      </section>
    );
  }

  const facts = buildServedRecommendationFacts({
    provider,
    modelVersion,
    results: recommendations,
    selectedMovieId: selectedMovie.id,
  });
  const scoredCandidates: ScoredCandidate[] = recommendations.flatMap((movie, index) =>
    typeof movie.score === 'number'
      ? [{ id: movie.id, title: movie.title, score: movie.score, rank: index + 1 }]
      : [],
  );
  const posterUrl = getTmdbImageUrl(selectedMovie.posterPath, 'w500');
  const releaseYear = selectedMovie.releaseDate ? selectedMovie.releaseDate.slice(0, 4) : 'N/A';
  const noScoresHeadline = 'No Similarity Scores In This Response';
  const noScoresDetail =
    facts.provider === 'tmdb'
      ? `${facts.providerLabel} does not return per-item cosine similarity scores, so no score statistics are shown.`
      : 'This response carried no per-item score fields, so no score statistics are shown.';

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
              Rank #{selectedRank}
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
          <div className="space-y-1 border-b border-flux-border pb-4">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-magenta">
              <BarChart3 className="h-3.5 w-3.5" />
              Live Serving Telemetry
            </div>
            <h2 className="text-xl font-bold tracking-tight text-flux-white">
              Recommender Evaluation &amp; Explainability
            </h2>
            <p className="flex items-center gap-1.5 text-xs text-flux-muted">
              <FlaskConical className="h-3.5 w-3.5 text-flux-terracotta" />
              <span>
                {metrics
                  ? 'Served facts from this recommendations response. Model-level offline evidence is shown separately below.'
                  : `Served facts from this recommendations response. Model-level offline evidence is shown separately below, reported by ${RECOMMENDER_OFFLINE_EVIDENCE.providerLabel}.`}
              </span>
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-muted">
              <Activity className="h-3.5 w-3.5 text-flux-magenta" />
              Served Now — This Response
            </h3>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ScoreTile
                label="Provider"
                value={facts.providerLabel}
                hint={
                  facts.isModelBacked
                    ? 'Model-backed recommendations'
                    : facts.provider === 'tmdb'
                      ? 'TMDB fallback — no ML answer for this title'
                      : 'Response not reported yet'
                }
              />
              <ScoreTile
                label="Model Version"
                value={facts.modelVersion ?? 'Not reported'}
                hint={
                  facts.modelVersion
                    ? 'Reported by the serving provider'
                    : 'Provider did not report a model version'
                }
              />
              <ScoreTile
                label="Results"
                value={formatInteger(facts.resultCount)}
                hint="returned for this movie"
              />
              <ScoreTile
                label="Similarity Scores"
                value={
                  facts.scoreStats
                    ? `${facts.scoreStats.scoredCount} / ${facts.scoreStats.totalCount}`
                    : 'No scores'
                }
                hint={facts.scoreStats ? 'items with a provider score' : 'no per-item score fields'}
              />
            </div>

            {facts.scoreStats ? (
              <ScoreDistribution
                stats={facts.scoreStats}
                selectedScore={facts.selectedScore}
                selectedId={selectedMovie.id}
                candidates={scoredCandidates}
                onSelectCandidateId={onSelectCandidateId}
              />
            ) : (
              <div className="rounded-lg border border-flux-warning/30 bg-flux-warning/10 p-3.5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-flux-warning">
                  {noScoresHeadline}
                </p>
                <p className="mt-1 text-xs text-flux-muted">{noScoresDetail}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
