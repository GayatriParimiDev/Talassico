import React from 'react';
import { ExternalLink, Mail } from 'lucide-react';
import { DeveloperAvatarArt } from '../components/illustrations/MarineSvgArt';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-10">
      {/* Project Mission */}
      <section className="space-y-4 border-b border-[var(--t-border)] pb-8">
        <p className="text-xs font-mono text-[var(--t-secondary)]">About Talassico</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--t-ink)]">
          Built for marine animal health first, with a long-term path to marine biomedicine.
        </h1>
        <p className="text-base text-[var(--t-ink-muted)] leading-relaxed">
          Talassico is an early-stage startup MVP designed for university biology labs,
          aquaculture health teams, and marine biotech groups. Rather than scattering DNA searches,
          species checklists, distribution maps, and pathology literature across five browser tabs,
          Talassico brings live NCBI BLAST, WoRMS, OBIS, GBIF, and PubMed workflows into a single
          source-linked notebook.
        </p>
        <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">
          <strong className="text-[var(--t-ink)]">Current focus:</strong> Aquatic animal disease surveillance and pathogen literature
          synthesis. <strong className="text-[var(--t-ink)]">Long-term direction:</strong> Marine biomedicine and bioactive compound
          discovery.
        </p>
      </section>

      {/* About the Developer */}
      <section aria-labelledby="developer-heading" className="space-y-6">
        <h2 id="developer-heading" className="font-display text-2xl sm:text-3xl font-bold text-[var(--t-ink)]">
          About the developer
        </h2>

        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <DeveloperAvatarArt className="w-24 h-24 shrink-0" />
            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-bold text-[var(--t-ink)]">
                Parimi Gayatri Srivarshini
              </h3>
              <p className="text-sm text-[var(--t-ink-muted)]">
                Software Developer · Ahmedabad, Gujarat, India
              </p>
              <p className="text-xs font-semibold text-[var(--t-secondary)]">
                Solo founder, looking for a marine biology advisor and lab partners.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[var(--t-border)] pt-5 text-sm">
            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold text-[var(--t-ink-muted)]">Education</h4>
              <p className="font-medium text-[var(--t-ink)]">
                BCA, Gujarat Vidyapith, Ahmedabad
              </p>
              <p className="text-xs text-[var(--t-ink-muted)]">Graduated April 2026</p>
            </div>

            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold text-[var(--t-ink-muted)]">Experience</h4>
              <p className="font-medium text-[var(--t-ink)]">
                Software Development Intern, YugaYatra Retail (OPC) Pvt Ltd
              </p>
              <p className="text-xs text-[var(--t-ink-muted)]">
                May to October 2026 · Worked on the Rishtawaala product and led one module.
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--t-border)] pt-5">
            <h4 className="text-xs font-semibold text-[var(--t-ink-muted)]">Interests &amp; Projects</h4>
            <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">
              Focused on AI and data platforms, including crime-intelligence analytics projects
              (a datathon submission for a state police analytics platform) and a personal animated
              developer portfolio.
            </p>
          </div>

          {/* Why I built this */}
          <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-5 space-y-2">
            <h4 className="font-display text-base font-semibold text-[var(--t-ink)]">
              Why I built this
            </h4>
            <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">
              Talassico was inspired by a public Smart India Hackathon 2025 problem statement on
              AI-driven ocean, fisheries, and molecular biodiversity data. It is an independent solo
              build—not an SIH entry, not a government project, and not endorsed by any agency or
              institution.
            </p>
            <p className="text-sm font-medium text-[var(--t-secondary)]">
              Solo founder, looking for a marine biology advisor and lab partners.
            </p>
          </div>

          {/* Links */}
          <div className="flex flex-wrap items-center gap-4 border-t border-[var(--t-border)] pt-4 text-xs font-medium">
            <a
              href="https://github.com/GayatriParimiDev"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--t-ink)] underline decoration-[var(--t-accent)] underline-offset-4 hover:text-[var(--t-accent-text)]"
            >
              GitHub (github.com/GayatriParimiDev)
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href="https://gayatrianimeportfolio.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--t-ink)] underline decoration-[var(--t-accent)] underline-offset-4 hover:text-[var(--t-accent-text)]"
            >
              Portfolio (gayatrianimeportfolio.vercel.app)
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href="https://www.linkedin.com/search/results/people/?keywords=Parimi%20Gayatri%20Srivarshini"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[var(--t-ink)] underline decoration-[var(--t-accent)] underline-offset-4 hover:text-[var(--t-accent-text)]"
            >
              LinkedIn
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href="mailto:parimigayatri5@gmail.com"
              className="inline-flex items-center gap-1.5 text-[var(--t-ink)] underline decoration-[var(--t-accent)] underline-offset-4 hover:text-[var(--t-accent-text)]"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              parimigayatri5@gmail.com
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
