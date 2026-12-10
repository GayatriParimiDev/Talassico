import React from 'react';
import { CheckCircle2, Clock } from 'lucide-react';

const LIVE_FEATURES = [
  {
    title: 'DNA Sequence & Species Identification',
    detail: 'Local GC%, N-ambiguity, and primer/adapter pre-processing plus live NCBI BLASTn (core_nt), WoRMS REST, and GBIF taxonomic resolution.',
  },
  {
    title: 'OBIS Occurrence Distribution Map',
    detail: 'Interactive Leaflet map with zoom-aware spatial clustering and OBIS dataset record counts.',
  },
  {
    title: 'PubMed Disease Literature & Grounded Synthesis',
    detail: 'Live PubMed E-utilities search with keyword/year filters and source-cited Gemini summaries.',
  },
  {
    title: 'Local IndexedDB Research Workspace',
    detail: 'Account-free sample notebook with notes, tags, linked papers, JSON import, and CSV/FASTA/JSON export.',
  },
  {
    title: 'Correlation Lab & Otolith Explorer',
    detail: 'Client-side Pearson CSV correlation charts plus an explicitly labeled educational otolith ring simulation.',
  },
];

const COMING_SOON = [
  {
    phase: 'Phase 2 · Coming soon',
    title: 'Multi-Locus eDNA & Metabarcoding Batch Pipeline',
    detail: 'Upload multi-FASTA amplicon batches (COI, 16S, 18S) for automated taxonomic assignment and host-pathogen co-occurrence tables.',
  },
  {
    phase: 'Phase 2 · Coming soon',
    title: 'Research Teams, RBAC & IndexedDB Cloud Sync',
    detail: 'Firebase Auth + Firestore Research Teams (Admin, Contributor, Viewer roles) with offline-first IndexedDB outbox reconciliation across lab members.',
  },
  {
    phase: 'Phase 3 · Coming soon',
    title: 'Marine Natural Products & Compound Discovery',
    detail: 'Connect marine invertebrate, sponge, and symbiont taxa to biosynthetic gene cluster (BGC) annotations and published bioactive metabolite screening.',
  },
  {
    phase: 'Phase 3 · Coming soon',
    title: 'Aquaculture Outbreak Early-Warning Alerts',
    detail: 'Pair environmental sea-surface temperature anomalies with historical pathogen incidence records for regional aquaculture advisory alerts.',
  },
];

export function RoadmapPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-10">
      <header className="space-y-3 border-b border-[var(--t-border)] pb-6">
        <p className="text-xs font-mono text-[var(--t-secondary)]">Product Roadmap</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--t-ink)]">
          From aquatic animal health MVP to marine biomedicine
        </h1>
        <p className="text-base text-[var(--t-ink-muted)] leading-relaxed">
          We keep our roadmap honest: everything in the top section is live right now; every item in
          the bottom section is unbuilt and marked <strong className="text-[var(--t-ink)]">Coming soon</strong>.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[var(--t-ink)]">Live in Current MVP</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {LIVE_FEATURES.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-tint)] p-5 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--t-secondary)] font-semibold">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Live</span>
              </div>
              <h3 className="font-display text-base font-semibold text-[var(--t-ink)]">{item.title}</h3>
              <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[var(--t-ink)]">Planned Modules (Coming soon)</h2>
        <div className="space-y-4">
          {COMING_SOON.map((item) => (
            <article
              key={item.title}
              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--t-ink-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[var(--t-accent-text)]" aria-hidden="true" />
                  {item.phase}
                </span>
                <span className="font-semibold text-[var(--t-ink)]">Coming soon</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">{item.title}</h3>
              <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">{item.detail}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
