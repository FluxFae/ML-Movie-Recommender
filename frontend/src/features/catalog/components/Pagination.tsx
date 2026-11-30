import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isFetching?: boolean;
}

const WINDOW_SIZE = 5;

function getPageWindow(currentPage: number, totalPages: number): number[] {
  const safeTotal = Math.max(1, totalPages);
  const half = Math.floor(WINDOW_SIZE / 2);
  let start = Math.max(1, currentPage - half);
  const end = Math.min(safeTotal, start + WINDOW_SIZE - 1);
  start = Math.max(1, end - WINDOW_SIZE + 1);

  const pages: number[] = [];
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  return pages;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  isFetching = false,
}: PaginationProps) {
  const safeTotal = Math.max(1, totalPages);
  const pages = getPageWindow(currentPage, safeTotal);
  const firstInWindow = pages[0] ?? 1;
  const lastInWindow = pages[pages.length - 1] ?? safeTotal;

  const baseBtnClass =
    'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 font-mono text-xs font-semibold tabular-nums transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <nav
      aria-label="Catalog pagination"
      className="flex flex-wrap items-center justify-between gap-4 border-t border-flux-border pt-6"
    >
      <p className="font-mono text-xs tabular-nums text-flux-muted">
        Page {currentPage} of {safeTotal}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1 || isFetching}
          className={`${baseBtnClass} gap-1 border-flux-border bg-flux-surface text-flux-white hover:border-flux-magenta/70 hover:text-flux-magenta`}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Previous</span>
        </button>

        {firstInWindow > 1 && (
          <>
            <button
              type="button"
              onClick={() => onPageChange(1)}
              disabled={isFetching}
              className={`${baseBtnClass} border-flux-border bg-flux-surface text-flux-muted hover:border-flux-magenta/70 hover:text-flux-white`}
            >
              1
            </button>
            {firstInWindow > 2 && (
              <span className="px-1 font-mono text-xs text-flux-muted">...</span>
            )}
          </>
        )}

        {pages.map((page) => {
          const isCurrent = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              disabled={isFetching && isCurrent}
              aria-current={isCurrent ? 'page' : undefined}
              className={
                isCurrent
                  ? `${baseBtnClass} border-flux-magenta bg-flux-wine text-flux-white shadow-[0_4px_12px_rgba(107,31,63,0.3)]`
                  : `${baseBtnClass} border-flux-border bg-flux-surface text-flux-muted hover:border-flux-magenta/70 hover:text-flux-white`
              }
            >
              {page}
            </button>
          );
        })}

        {lastInWindow < safeTotal && (
          <>
            {lastInWindow < safeTotal - 1 && (
              <span className="px-1 font-mono text-xs text-flux-muted">...</span>
            )}
            <button
              type="button"
              onClick={() => onPageChange(safeTotal)}
              disabled={isFetching}
              className={`${baseBtnClass} border-flux-border bg-flux-surface text-flux-muted hover:border-flux-magenta/70 hover:text-flux-white`}
            >
              {safeTotal}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= safeTotal || isFetching}
          className={`${baseBtnClass} gap-1 border-flux-border bg-flux-surface text-flux-white hover:border-flux-magenta/70 hover:text-flux-magenta`}
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </nav>
  );
}
