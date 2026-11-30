import { Settings } from 'lucide-react';

export function SettingsPage() {
  return (
    <section className="rounded-xl border border-flux-border bg-flux-surface p-8">
      <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-flux-terracotta">
        <Settings className="h-3.5 w-3.5" />
        Phase 5 • Scheduled
      </div>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-flux-white">User Settings</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-flux-muted">
        General profile preferences, personal library, favorites, and user reviews will be
        implemented here after core catalog, recommendations, and Cloudflare Access authentication
        are in place.
      </p>
    </section>
  );
}
