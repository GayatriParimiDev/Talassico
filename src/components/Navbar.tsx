import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { TalassicoLogoMark } from './illustrations/MarineSvgArt';

export type AppRoute = '/' | '/app' | '/methods' | '/roadmap' | '/about' | '/contact';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_ITEMS: Array<{ label: string; path: AppRoute }> = [
  { label: 'Workspace', path: '/app' },
  { label: 'Methods', path: '/methods' },
  { label: 'Roadmap', path: '/roadmap' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--t-border)] bg-[var(--t-canvas)] transition-colors duration-200">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 py-3.5">
        {/* Zone 1: Single-line brand lockup */}
        <a
          href="/"
          onClick={(e) => handleNav(e, '/')}
          className="flex items-center gap-2.5 text-[var(--t-ink)] whitespace-nowrap shrink-0 rounded"
        >
          <TalassicoLogoMark className="w-9 h-9" />
          <span className="font-display text-lg font-bold tracking-tight">Talassico</span>
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleNav(e, item.path)}
                aria-current={active ? 'page' : undefined}
                className={`group relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors rounded ${
                  active
                    ? 'text-[var(--t-ink)]'
                    : 'text-[var(--t-ink-muted)] hover:text-[var(--t-ink)]'
                }`}
              >
                {item.label}
                <span
                  className={`absolute left-0 bottom-0 h-[1.5px] bg-[var(--t-accent)] transition-all duration-200 ${
                    active ? 'w-full' : 'w-0 group-hover:w-full'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action + Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('/app');
            }}
            className="hidden sm:inline-flex items-center justify-center rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] active:translate-y-px transition-all whitespace-nowrap shrink-0"
          >
            Identify Sample
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-[var(--t-border)] text-[var(--t-ink)] hover:bg-[var(--t-surface-alt)] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[var(--t-border)] bg-[var(--t-canvas)] px-4 py-4 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleNav(e, item.path)}
                aria-current={active ? 'page' : undefined}
                className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${
                  active
                    ? 'bg-[var(--t-surface-tint)] text-[var(--t-ink)]'
                    : 'text-[var(--t-ink-muted)] hover:bg-[var(--t-surface-alt)] hover:text-[var(--t-ink)]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('/app');
            }}
            className="mt-3 w-full rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--t-accent-contrast)]"
          >
            Identify Sample
          </button>
        </nav>
      ) : null}
    </header>
  );
}
