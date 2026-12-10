import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Dna, MapPin, BookOpen, FolderArchive, BarChart3, CircleDot } from 'lucide-react';
import { HeroMarineScene } from '../components/illustrations/MarineSvgArt';

interface LandingPageProps {
  onNavigate: (path: string) => void;
  onOpenWorkspaceTab: (tab: string) => void;
}

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Sequence & Taxon Identification',
    description:
      'Paste a FASTA DNA fragment to run live NCBI BLASTn against core_nt, or look up accepted marine taxonomy across WoRMS and GBIF.',
    icon: Dna,
    tab: 'identify',
  },
  {
    num: '02',
    title: 'Biogeography & Pathogen Literature',
    description:
      'Inspect live OBIS occurrence clusters on a world map and search PubMed for peer-reviewed disease, parasite, and mortality studies.',
    icon: MapPin,
    tab: 'map',
  },
  {
    num: '03',
    title: 'Workspace & Correlation Analysis',
    description:
      'Save samples and linked citations locally in IndexedDB, export FASTA/CSV/JSON, or test environmental CSV correlations in-browser.',
    icon: FolderArchive,
    tab: 'workspace',
  },
];

const CAPABILITY_TILES = [
  {
    title: 'NCBI BLASTn (core_nt)',
    detail: 'Asynchronous submit, RID polling, identity %, coverage %, e-value, and GenBank links.',
    icon: Dna,
    status: 'Live API',
    tab: 'identify',
  },
  {
    title: 'OBIS Species Map',
    detail: 'Clustered marine occurrence coordinates and total record counts from api.obis.org.',
    icon: MapPin,
    status: 'Live API',
    tab: 'map',
  },
  {
    title: 'PubMed + Grounded AI',
    detail: 'E-utilities disease queries with Gemini summaries strictly citing retrieved PMIDs.',
    icon: BookOpen,
    status: 'Live API',
    tab: 'literature',
  },
  {
    title: 'Correlation Lab',
    detail: 'Client-side Pearson r, R², OLS trend line, and optional plain-language statistics.',
    icon: BarChart3,
    status: 'In-browser',
    tab: 'correlation',
  },
  {
    title: 'Otolith Explorer',
    detail: 'Interactive growth-ring diagram illustrating age and thermal regimes.',
    icon: CircleDot,
    status: 'Educational simulation',
    tab: 'otolith',
  },
  {
    title: 'Marine Biomedicine Discovery',
    detail: 'Bioactive metabolite screening and biosynthetic gene cluster matching.',
    icon: Dna,
    status: 'Coming soon',
    tab: null,
  },
];

export function LandingPage({ onNavigate, onOpenWorkspaceTab }: LandingPageProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="paper-grain">
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <motion.div
            className="lg:col-span-6 space-y-6"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <p className="text-xs font-mono text-[var(--t-secondary)] font-medium">
              Aquatic Animal Health · Early-Stage Research MVP
            </p>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[var(--t-ink)] leading-[1.08]">
              Source-linked marine identification and pathogen research, in one workspace.
            </h1>

            <p className="text-base sm:text-lg text-[var(--t-ink-muted)] leading-relaxed max-w-xl">
              Talassico connects university aquaculture labs and marine biology groups directly to
              live NCBI BLAST, WoRMS, OBIS, GBIF, and PubMed records—built first for aquatic animal
              disease, with a long-term path toward marine biomedicine.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/app')}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-6 py-3 text-sm font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] active:translate-y-px transition-all whitespace-nowrap"
              >
                Open Research Workspace
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <a
                href="/methods"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/methods');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--t-ink)] underline decoration-[var(--t-border-strong)] underline-offset-4 hover:decoration-[var(--t-accent)] transition-colors whitespace-nowrap"
              >
                Read Methods &amp; Data Sources
              </a>
            </div>

            <div className="border-t border-[var(--t-border)] pt-4 text-xs text-[var(--t-ink-muted)] flex flex-wrap gap-x-4 gap-y-1">
              <span>No invented species or papers</span>
              <span aria-hidden="true">·</span>
              <span>Local IndexedDB persistence</span>
              <span aria-hidden="true">·</span>
              <span>AI summaries strictly source-grounded</span>
            </div>
          </motion.div>

          <motion.div
            className="lg:col-span-6"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
          >
            <HeroMarineScene />
          </motion.div>
        </div>
      </section>

      {/* Workflow Chapters */}
      <section className="border-t border-[var(--t-border)] bg-[var(--t-surface-alt)] py-12 sm:py-14 transition-colors duration-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--t-ink)]">
              How a sample moves from bench to literature
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--t-ink-muted)]">
              Every step queries live public registries or computes directly on your own lab data.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.num}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.35, delay: index * 0.08 }}
                  className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[var(--t-accent-text)]">
                        {step.num}
                      </span>
                      <Icon className="w-4 h-4 text-[var(--t-ink-muted)]" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">{step.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenWorkspaceTab(step.tab)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--t-secondary)] hover:underline underline-offset-4 self-start"
                  >
                    Open module
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Capabilities & Honest Scope Matrix */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-14 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--t-ink)]">
              What is live today vs. on the roadmap
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--t-ink-muted)] max-w-2xl">
              Talassico is an early-stage startup MVP. Live registry integrations are usable today;
              marine biomedicine discovery modules are explicitly marked Coming soon.
            </p>
          </div>
          <a
            href="/roadmap"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/roadmap');
            }}
            className="text-sm font-semibold text-[var(--t-ink)] underline decoration-[var(--t-accent)] underline-offset-4 whitespace-nowrap"
          >
            View full roadmap
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CAPABILITY_TILES.map((item) => {
            const Icon = item.icon;
            const isComingSoon = item.status === 'Coming soon';
            return (
              <div
                key={item.title}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                  isComingSoon
                    ? 'border-[var(--t-border)] bg-[var(--t-surface-alt)]'
                    : 'border-[var(--t-border)] bg-[var(--t-surface)]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-[var(--t-ink-muted)]">{item.status}</span>
                    <Icon className="w-4 h-4 text-[var(--t-ink-muted)]" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-base font-semibold text-[var(--t-ink)]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">{item.detail}</p>
                </div>

                {item.tab ? (
                  <button
                    type="button"
                    onClick={() => onOpenWorkspaceTab(item.tab!)}
                    className="text-xs font-semibold text-[var(--t-ink)] hover:text-[var(--t-accent-text)] inline-flex items-center gap-1 self-start transition-colors"
                  >
                    Launch
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                ) : (
                  <span className="text-xs font-medium text-[var(--t-ink-muted)]">
                    Scheduled on roadmap
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
