import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { EmptySpecimenDishSvg } from '../components/illustrations/MarineSvgArt';

export function NotFoundPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-20 text-center flex flex-col items-center">
      <EmptySpecimenDishSvg className="w-20 h-20 mb-4" />
      <p className="font-mono text-xs text-[var(--t-accent-text)] font-semibold">404 · Page Not Found</p>
      <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[var(--t-ink)]">
        This specimen tray is empty.
      </h1>
      <p className="mt-3 text-sm sm:text-base text-[var(--t-ink-muted)] max-w-md">
        The route you requested does not exist in Talassico. Return to the home page or open the
        research workspace.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--t-ink)] hover:bg-[var(--t-surface-alt)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Home
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/app')}
          className="rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)]"
        >
          Open Workspace
        </button>
      </div>
    </div>
  );
}
