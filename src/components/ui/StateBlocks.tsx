import React from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { EmptySpecimenDishSvg } from '../illustrations/MarineSvgArt';

export type SkeletonVariant = 'list' | 'table' | 'cards' | 'map';

export function LoadingSkeleton({
  rows = 3,
  label = 'Loading scientific data...',
  variant = 'list',
}: {
  rows?: number;
  label?: string;
  variant?: SkeletonVariant;
}) {
  return (
    <div
      className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-mono text-[var(--t-ink-muted)]">{label}</span>
        <div className="h-3 w-20 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
      </div>

      {variant === 'table' ? (
        <div className="space-y-2.5 pt-2 border-t border-[var(--t-border)]">
          <div className="grid grid-cols-12 gap-3 pb-1">
            <div className="col-span-5 h-3 rounded bg-[var(--t-surface-alt)]" />
            <div className="col-span-2 h-3 rounded bg-[var(--t-surface-alt)]" />
            <div className="col-span-2 h-3 rounded bg-[var(--t-surface-alt)]" />
            <div className="col-span-3 h-3 rounded bg-[var(--t-surface-alt)]" />
          </div>
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="grid grid-cols-12 gap-3 py-2 border-t border-[var(--t-border)]">
              <div className="col-span-5 h-4 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
              <div className="col-span-2 h-4 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
              <div className="col-span-2 h-4 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
              <div className="col-span-3 h-4 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
            </div>
          ))}
        </div>
      ) : variant === 'map' ? (
        <div className="space-y-3 pt-2 border-t border-[var(--t-border)]">
          <div className="flex flex-wrap gap-4">
            <div className="h-4 w-36 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
            <div className="h-4 w-28 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
          </div>
          <div className="h-56 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] flex items-center justify-center">
            <span className="text-xs font-mono text-[var(--t-ink-muted)]">Loading OBIS spatial coordinates...</span>
          </div>
        </div>
      ) : variant === 'cards' ? (
        <div className="space-y-3 pt-2 border-t border-[var(--t-border)]">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-4 space-y-2">
              <div className="h-3 w-40 rounded bg-[var(--t-border)] motion-safe:animate-pulse" />
              <div className="h-4 w-5/6 rounded bg-[var(--t-border)] motion-safe:animate-pulse" />
              <div className="h-3 w-2/3 rounded bg-[var(--t-border)] motion-safe:animate-pulse" />
            </div>
          ))}
        </div>
      ) : (
        Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="space-y-2 pt-2 border-t border-[var(--t-border)]">
            <div className="h-4 w-3/4 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-[var(--t-surface-alt)] motion-safe:animate-pulse" />
          </div>
        ))
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-8 text-center flex flex-col items-center justify-center">
      <EmptySpecimenDishSvg className="w-16 h-16 mb-3" />
      <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--t-ink-muted)] leading-relaxed">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({
  title = 'Upstream request error',
  message,
  onRetry,
  actionLink,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  actionLink?: { label: string; href: string };
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[var(--t-warn-border)] bg-[var(--t-warn-bg)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[var(--t-warn)] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-[var(--t-ink)]">{title}</p>
          <p className="text-sm text-[var(--t-ink)] opacity-90 mt-0.5">{message}</p>
          {actionLink ? (
            <a
              href={actionLink.href}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-block text-xs font-semibold text-[var(--t-accent-text)] underline underline-offset-4 hover:opacity-85"
            >
              {actionLink.label}
            </a>
          ) : null}
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-surface)] text-[var(--t-ink)] hover:bg-[var(--t-surface-alt)] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function AiDisclaimerNote() {
  return (
    <div className="mt-4 flex items-center gap-2 border-t border-[var(--t-border)] pt-3 text-xs text-[var(--t-ink-muted)]">
      <Info className="w-3.5 h-3.5 text-[var(--t-secondary)] shrink-0" aria-hidden="true" />
      <span className="font-medium">AI-generated summary. Verify against primary sources.</span>
    </div>
  );
}
