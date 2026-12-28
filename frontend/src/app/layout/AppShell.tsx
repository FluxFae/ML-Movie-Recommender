import { useQuery } from '@tanstack/react-query';
import { Film, Info, LogOut, MessagesSquare, Settings, Sparkles } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import fluxLogo from '../../assets/logo-flux.svg';
import { fetchHealth } from '../../shared/api/client';
import { getLogoutUrl } from '../../shared/auth/logout';

const navItems = [
  { to: '/', label: 'Catalog', icon: Film, end: true },
  { to: '/recommendations', label: 'Recommendations', icon: Sparkles, end: false },
  { to: '/chat', label: 'Plot RAG Chat', icon: MessagesSquare, end: false },
  { to: '/settings', label: 'User Settings', icon: Settings, end: false },
  { to: '/credits', label: 'Credits', icon: Info, end: false },
] as const;

export function AppShell() {
  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: false,
    staleTime: 60_000,
  });

  const statusLabel = healthQuery.isLoading
    ? 'Checking BFF...'
    : healthQuery.isError
      ? 'BFF Offline'
      : healthQuery.data?.tmdbConfigured
        ? 'BFF + TMDB Ready'
        : 'BFF Online (TMDB Pending)';

  const statusDotClass = healthQuery.isLoading
    ? 'bg-flux-warning'
    : healthQuery.isError
      ? 'bg-flux-error'
      : healthQuery.data?.tmdbConfigured
        ? 'bg-flux-success'
        : 'bg-flux-terracotta';

  return (
    <div className="flex min-h-screen bg-flux-charcoal text-flux-white">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-flux-border bg-flux-charcoal px-4 py-6">
        <div className="space-y-8">
          <div className="flex items-center gap-3 px-2">
            <img src={fluxLogo} alt="Flux logo" className="h-9 w-9 shrink-0" />
            <div>
              <p className="text-base font-bold tracking-tight text-flux-white">ML Movie</p>
              <p className="font-mono text-[11px] uppercase tracking-wider text-flux-muted">
                ML & SLM Integration
              </p>
            </div>
          </div>

          <nav aria-label="Primary navigation" className="space-y-1.5">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200',
                    isActive
                      ? 'border border-flux-magenta/40 bg-flux-wine text-flux-white shadow-[0_4px_12px_rgba(107,31,63,0.3)]'
                      : 'text-flux-muted hover:bg-flux-surface hover:text-flux-white',
                  ].join(' ')
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="space-y-3">
          <div className="rounded-lg border border-flux-border bg-flux-surface px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${statusDotClass}`} aria-hidden="true" />
              <span className="font-mono text-xs text-flux-muted">{statusLabel}</span>
            </div>
          </div>

          <a
            href={getLogoutUrl()}
            className="flex items-center gap-3 rounded-lg border border-flux-border px-3 py-2.5 text-sm font-medium text-flux-muted transition-colors duration-200 hover:border-flux-magenta/40 hover:bg-flux-surface hover:text-flux-white"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Log out</span>
          </a>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto px-8 py-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
