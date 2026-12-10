import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { TalassicoLogoMark } from './illustrations/MarineSvgArt';
import type { ThemeMode } from '../utils/theme';

interface FooterProps {
  onNavigate: (path: string) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function Footer({ onNavigate, theme, onToggleTheme }: FooterProps) {
  const link = (path: string, label: string) => (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(path);
      }}
      className="text-sm text-[var(--t-ink-muted)] hover:text-[var(--t-ink)] underline-offset-4 hover:underline transition-colors"
    >
      {label}
    </a>
  );

  return (
    <footer className="border-t border-[var(--t-border)] bg-[var(--t-canvas)] mt-16 transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-10 pb-16 sm:pb-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2.5">
              <TalassicoLogoMark className="w-8 h-8" />
              <span className="font-display text-base font-bold text-[var(--t-ink)]">Talassico</span>
            </div>
            <p className="mt-3 text-sm text-[var(--t-ink-muted)] leading-relaxed max-w-sm">
              An early-stage research workspace for aquatic animal health, pathogen literature, and
              marine biodiversity data. Does not replace laboratory diagnostics.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--t-ink)]">Platform</p>
              <ul className="space-y-1.5">
                <li>{link('/app', 'Research App')}</li>
                <li>{link('/methods', 'Methods & Sources')}</li>
                <li>{link('/roadmap', 'Roadmap')}</li>
              </ul>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--t-ink)]">Project</p>
              <ul className="space-y-1.5">
                <li>{link('/about', 'About & Founder')}</li>
                <li>{link('/contact', 'Contact')}</li>
              </ul>
            </div>
          </div>

          <div className="text-sm text-[var(--t-ink-muted)] space-y-2.5">
            <p className="text-xs font-semibold text-[var(--t-ink)]">Live Primary Sources</p>
            <p className="text-xs leading-relaxed">
              NCBI BLAST (core_nt) · WoRMS REST · OBIS v3 · GBIF Match · PubMed E-utilities
            </p>
            <p className="text-xs">Solo founder MVP · Ahmedabad, Gujarat, India</p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] transition-colors"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[var(--t-accent-text)]" aria-hidden="true" />
                    <span>Appearance: Dark (switch to Light)</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[var(--t-accent-text)]" aria-hidden="true" />
                    <span>Appearance: Light (switch to Dark)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-[var(--t-border)] pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[var(--t-ink-muted)]">
          <span>Talassico Research Workspace · Early-stage MVP</span>
          <span>Verify all identifications and dataset licences before commercial or clinical use.</span>
        </div>
      </div>
    </footer>
  );
}
