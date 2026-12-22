import { BarChart3, FlaskConical, Grid2x2 } from 'lucide-react';
import { useState } from 'react';
import type { SentimentModelMetrics } from '@ml-movie/contracts';

interface AclImdbMetricsSidebarProps {
  metrics: SentimentModelMetrics;
  provider: 'stub' | 'slm';
  modelName: string;
  activePrediction: 'positive' | 'negative' | null;
}

type MatrixMode = 'counts' | 'percent';

function formatMetricPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function formatCell(value: number, rowTotal: number, mode: MatrixMode): string {
  if (mode === 'counts') {
    return value.toLocaleString();
  }
  return rowTotal > 0 ? `${((value / rowTotal) * 100).toFixed(1)}%` : '0.0%';
}

export function AclImdbMetricsSidebar({
  metrics,
  provider,
  modelName,
  activePrediction,
}: AclImdbMetricsSidebarProps) {
  const { tp, fp, fn, tn } = metrics.confusionMatrix;
  const [matrixMode, setMatrixMode] = useState<MatrixMode>('counts');
  const positiveRowTotal = tp + fn;
  const negativeRowTotal = fp + tn;
  const predictedColumn =
    activePrediction === 'positive' ? 'Pos' : activePrediction === 'negative' ? 'Neg' : null;

  return (
    <aside
      aria-label="ACL-IMDB Model Evaluation Metrics"
      className="space-y-5 rounded-xl border border-flux-border bg-flux-surface p-6 shadow-[0_6px_20px_rgba(107,31,63,0.12)]"
    >
      <div className="space-y-2 border-b border-flux-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-flux-magenta">
            <BarChart3 className="h-3.5 w-3.5" />
            Test Set Benchmark
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${
              provider === 'slm'
                ? 'border-flux-success/40 bg-flux-success/10 text-flux-success'
                : 'border-flux-terracotta/40 bg-flux-terracotta/10 text-flux-terracotta'
            }`}
          >
            <FlaskConical className="h-3 w-3" />
            {provider === 'slm' ? 'Live SLM' : 'MLOps Preview'}
          </span>
        </div>

        <h2 className="text-lg font-bold tracking-tight text-flux-white">ACL-IMDB Model Metrics</h2>
        <p className="font-mono text-xs text-flux-muted">
          {metrics.dataset} • {modelName}
        </p>
        <p className="text-[11px] text-flux-muted">
          {provider === 'slm'
            ? 'Holdout evaluation metrics fetched live from the MLOps serving service (cached 5 minutes).'
            : 'Offline holdout benchmark snapshot shown because live MLOps metrics are unavailable.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
            Precision
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
            {formatMetricPercent(metrics.precision)}
          </p>
        </div>

        <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">Recall</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-white">
            {formatMetricPercent(metrics.recall)}
          </p>
        </div>

        <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">F1-Score</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-magenta">
            {formatMetricPercent(metrics.f1)}
          </p>
        </div>

        <div className="rounded-lg border border-flux-border bg-flux-charcoal/70 p-3.5">
          <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">Accuracy</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-flux-sage">
            {formatMetricPercent(metrics.accuracy)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-muted">
            <Grid2x2 className="h-3.5 w-3.5 text-flux-magenta" />
            Confusion Matrix ({metrics.splitSize.toLocaleString()} reviews)
          </h3>
          <div
            role="group"
            aria-label="Confusion matrix display mode"
            className="inline-flex overflow-hidden rounded-md border border-flux-border bg-flux-charcoal/70 font-mono text-[11px]"
          >
            <button
              type="button"
              onClick={() => setMatrixMode('counts')}
              aria-pressed={matrixMode === 'counts'}
              className={`px-2.5 py-1 transition-colors ${
                matrixMode === 'counts'
                  ? 'bg-flux-wine text-flux-white'
                  : 'text-flux-muted hover:text-flux-white'
              }`}
            >
              Counts
            </button>
            <button
              type="button"
              onClick={() => setMatrixMode('percent')}
              aria-pressed={matrixMode === 'percent'}
              className={`border-l border-flux-border px-2.5 py-1 transition-colors ${
                matrixMode === 'percent'
                  ? 'bg-flux-wine text-flux-white'
                  : 'text-flux-muted hover:text-flux-white'
              }`}
            >
              % (Row)
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-flux-border">
          <table className="w-full border-collapse text-center font-mono text-xs">
            <thead>
              <tr className="border-b border-flux-border bg-flux-charcoal text-flux-muted">
                <th className="p-2.5 text-left font-medium">Actual \ Pred</th>
                <th
                  data-predicted={activePrediction === 'positive' ? 'true' : undefined}
                  className={`border-l border-flux-border p-2.5 font-medium ${
                    activePrediction === 'positive'
                      ? 'bg-flux-success/20 text-flux-success'
                      : 'text-flux-success'
                  }`}
                >
                  Pos
                </th>
                <th
                  data-predicted={activePrediction === 'negative' ? 'true' : undefined}
                  className={`border-l border-flux-border p-2.5 font-medium ${
                    activePrediction === 'negative'
                      ? 'bg-flux-error/20 text-flux-error'
                      : 'text-flux-error'
                  }`}
                >
                  Neg
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-flux-border bg-flux-charcoal/50">
                <th className="p-2.5 text-left font-medium text-flux-muted">Actual Pos</th>
                <td
                  data-predicted={activePrediction === 'positive' ? 'true' : undefined}
                  className={`border-l border-flux-border bg-flux-success/10 p-2.5 font-bold tabular-nums text-flux-success ${
                    activePrediction === 'positive' ? 'ring-1 ring-inset ring-flux-success/60' : ''
                  }`}
                >
                  <span>{formatCell(tp, positiveRowTotal, matrixMode)}</span>
                  <span className="block text-[10px] font-normal text-flux-muted">TP</span>
                </td>
                <td className="border-l border-flux-border bg-flux-warning/10 p-2.5 font-bold tabular-nums text-flux-warning">
                  <span>{formatCell(fn, positiveRowTotal, matrixMode)}</span>
                  <span className="block text-[10px] font-normal text-flux-muted">FN</span>
                </td>
              </tr>
              <tr className="bg-flux-charcoal/50">
                <th className="p-2.5 text-left font-medium text-flux-muted">Actual Neg</th>
                <td className="border-l border-flux-border bg-flux-warning/10 p-2.5 font-bold tabular-nums text-flux-warning">
                  <span>{formatCell(fp, negativeRowTotal, matrixMode)}</span>
                  <span className="block text-[10px] font-normal text-flux-muted">FP</span>
                </td>
                <td
                  data-predicted={activePrediction === 'negative' ? 'true' : undefined}
                  className={`border-l border-flux-border bg-flux-success/10 p-2.5 font-bold tabular-nums text-flux-success ${
                    activePrediction === 'negative' ? 'ring-1 ring-inset ring-flux-success/60' : ''
                  }`}
                >
                  <span>{formatCell(tn, negativeRowTotal, matrixMode)}</span>
                  <span className="block text-[10px] font-normal text-flux-muted">TN</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-[11px] text-flux-muted">
          {predictedColumn
            ? `Active column highlighted for the latest chat prediction: ${
                activePrediction === 'positive' ? 'Positive' : 'Negative'
              }.`
            : 'Analyze a review to highlight the predicted column.'}
        </p>
      </div>
    </aside>
  );
}
