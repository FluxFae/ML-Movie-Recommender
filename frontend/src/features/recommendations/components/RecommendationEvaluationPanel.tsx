import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Database,
  Film,
  FlaskConical,
  Layers,
  Star,
} from 'lucide-react';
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
}: {
  stats: ServedScoreStats;
  selectedScore: number | null;
}) {
  return (
    <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
      <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
        Similarity Score Distribution
      </p>
      <div className="mt-2 grid grid-cols-3 gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">Min</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-flux-white">
            {formatScore(stats.min)}
          </p>
        </div>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">Median</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-flux-white">
            {formatScore(stats.median)}
          </p>
        </div>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">Max</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-flux-white">
            {formatScore(stats.max)}
          </p>
        </div>
      </div>
      <p className="mt-2 font-mono text-[11px] text-flux-muted">
        <span>
          {stats.scoredCount} of {stats.totalCount} results carry a provider score (cosine
          similarity, 0..1).
        </span>{' '}
        <span>
          {selectedScore !== null
            ? `Selected candidate: ${formatScore(selectedScore)}.`
            : 'Selected candidate carries no score.'}
        </span>
      </p>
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
    <div className="space-y-3 border-t border-flux-border pt-5">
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
        {metricCards.map((metric) => (
          <div
            key={metric.id}
            className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5"
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
              {metric.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
              {formatMetricValue(metric.cfValue)}
            </p>
            <p className="mt-1 font-mono text-[11px] text-flux-muted">
              vs {formatMetricValue(metric.baselineValue)} popularity
              {metric.lift !== null ? ` (${formatRelativeLift(metric.lift)})` : ''}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
              Temporal Leakage Gate
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                temporalLeakage.passed
                  ? 'border-flux-sage/40 bg-flux-sage/10 text-flux-sage'
                  : 'border-flux-error/40 bg-flux-error/10 text-flux-error'
              }`}
            >
              {temporalLeakage.passed ? 'Passed' : 'Failed'}
            </span>
          </div>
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
        </div>

        <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
              Baseline Beat Gate
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                baselineBeat.passed
                  ? 'border-flux-sage/40 bg-flux-sage/10 text-flux-sage'
                  : 'border-flux-error/40 bg-flux-error/10 text-flux-error'
              }`}
            >
              {baselineBeat.passed ? 'Passed' : 'Failed'}
            </span>
          </div>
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
        </div>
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
    <div className="space-y-3 border-t border-flux-border pt-5">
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
            <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
              {metric.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
              {metric.recommended}
            </p>
            <p className="mt-1 font-mono text-[11px] text-flux-muted">
              vs {metric.popularityBaseline} popularity
              {metric.reportedDelta ? ` (${metric.reportedDelta})` : ''}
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

export function RecommendationEvaluationPanel({
  anchorMovie,
  selectedMovie,
  selectedRank,
  recommendations,
  provider,
  modelVersion,
  metrics,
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
        <OfflineEvaluationBlock metrics={metrics} />
      </section>
    );
  }

  const facts = buildServedRecommendationFacts({
    provider,
    modelVersion,
    results: recommendations,
    selectedMovieId: selectedMovie.id,
  });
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

            <span
              className={`absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                facts.selectedScore !== null
                  ? 'border-flux-success/50 bg-flux-charcoal/90 text-flux-success'
                  : 'border-flux-border bg-flux-charcoal/90 text-flux-muted'
              }`}
            >
              {facts.selectedScore !== null ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Score {formatScore(facts.selectedScore)}</span>
                </>
              ) : (
                <>
                  <BarChart3 className="h-3 w-3" />
                  <span>No Similarity Score</span>
                </>
              )}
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
                  ? 'Served facts from this recommendations response, plus model-level offline holdout evidence served by MLOps.'
                  : `Served facts from this recommendations response, plus a static model-level offline holdout reported by ${RECOMMENDER_OFFLINE_EVIDENCE.providerLabel}.`}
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
              <ScoreDistribution stats={facts.scoreStats} selectedScore={facts.selectedScore} />
            ) : (
              <div className="rounded-lg border border-flux-warning/30 bg-flux-warning/10 p-3.5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-flux-warning">
                  {noScoresHeadline}
                </p>
                <p className="mt-1 text-xs text-flux-muted">{noScoresDetail}</p>
              </div>
            )}
          </div>

          <OfflineEvaluationBlock metrics={metrics} />
        </div>
      </div>
    </section>
  );
}
