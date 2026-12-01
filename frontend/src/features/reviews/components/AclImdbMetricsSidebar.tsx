import { BarChart3, FlaskConical, Grid2x2 } from 'lucide-react';
import type { SentimentModelMetrics } from '@ml-movie/contracts';

interface AclImdbMetricsSidebarProps {
  metrics: SentimentModelMetrics;
  provider: 'stub' | 'slm';
  modelName: string;
}

function formatMetricPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function AclImdbMetricsSidebar({
  metrics,
  provider,
  modelName,
}: AclImdbMetricsSidebarProps) {
  const { tp, fp, fn, tn } = metrics.confusionMatrix;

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
        <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-muted">
          <Grid2x2 className="h-3.5 w-3.5 text-flux-magenta" />
          Confusion Matrix ({metrics.splitSize.toLocaleString()} reviews)
        </h3>

        <div className="overflow-hidden rounded-lg border border-flux-border">
          <table className="w-full border-collapse text-center font-mono text-xs">
            <thead>
              <tr className="border-b border-flux-border bg-flux-charcoal text-flux-muted">
                <th className="p-2.5 text-left font-medium">Actual \ Pred</th>
                <th className="border-l border-flux-border p-2.5 font-medium text-flux-success">
                  Pos
                </th>
                <th className="border-l border-flux-border p-2.5 font-medium text-flux-error">
                  Neg
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-flux-border bg-flux-charcoal/50">
                <th className="p-2.5 text-left font-medium text-flux-muted">Actual Pos</th>
                <td className="border-l border-flux-border bg-flux-success/10 p-2.5 font-bold tabular-nums text-flux-success">
                  {tp.toLocaleString()}
                  <span className="block text-[10px] font-normal text-flux-muted">TP</span>
                </td>
                <td className="border-l border-flux-border bg-flux-warning/10 p-2.5 font-bold tabular-nums text-flux-warning">
                  {fn.toLocaleString()}
                  <span className="block text-[10px] font-normal text-flux-muted">FN</span>
                </td>
              </tr>
              <tr className="bg-flux-charcoal/50">
                <th className="p-2.5 text-left font-medium text-flux-muted">Actual Neg</th>
                <td className="border-l border-flux-border bg-flux-warning/10 p-2.5 font-bold tabular-nums text-flux-warning">
                  {fp.toLocaleString()}
                  <span className="block text-[10px] font-normal text-flux-muted">FP</span>
                </td>
                <td className="border-l border-flux-border bg-flux-success/10 p-2.5 font-bold tabular-nums text-flux-success">
                  {tn.toLocaleString()}
                  <span className="block text-[10px] font-normal text-flux-muted">TN</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </aside>
  );
}
