import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, FileText, Link2 } from 'lucide-react';
import type { GeminiSummaryResponse, PubMedPaper, SpeciesIdentification } from '../../types/research';
import { searchPubMedDisease, summarizePubMedPapers } from '../../api/aquaClient';
import { AiDisclaimerNote, EmptyState, ErrorBanner, LoadingSkeleton } from '../ui/StateBlocks';

interface LiteraturePanelProps {
  activeSpecies: SpeciesIdentification | null;
  linkedPapers: PubMedPaper[];
  onToggleLinkPaper: (paper: PubMedPaper) => void;
}

export function LiteraturePanel({
  activeSpecies,
  linkedPapers,
  onToggleLinkPaper,
}: LiteraturePanelProps) {
  const [speciesQuery, setSpeciesQuery] = useState(activeSpecies?.scientificName ?? '');
  const [keywordFilter, setKeywordFilter] = useState('');
  const [yearFrom, setYearFrom] = useState('');
  const [localFilterText, setLocalFilterText] = useState('');

  const [papers, setPapers] = useState<PubMedPaper[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [aiSummary, setAiSummary] = useState<GeminiSummaryResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const lastFetchedRef = React.useRef<string>('');

  useEffect(() => {
    const target = activeSpecies?.scientificName?.trim();
    if (target && target !== lastFetchedRef.current) {
      lastFetchedRef.current = target;
      setSpeciesQuery(target);
      void runSearch(target, keywordFilter, yearFrom);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSpecies?.scientificName]);

  const runSearch = async (targetSpecies: string, kw: string, yr: string) => {
    const clean = targetSpecies.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setAiSummary(null);
    setAiError(null);
    setHasSearched(true);

    try {
      const res = await searchPubMedDisease({
        species: clean,
        keywords: kw.trim() || undefined,
        yearFrom: yr || undefined,
      });
      setPapers(res.papers);
      setTotalCount(res.totalCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PubMed search failed.');
      setPapers([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredPapers = useMemo(() => {
    const needle = localFilterText.trim().toLowerCase();
    if (!needle) return papers;
    return papers.filter(
      (p) =>
        p.title.toLowerCase().includes(needle) ||
        p.journal.toLowerCase().includes(needle) ||
        (p.snippet ?? '').toLowerCase().includes(needle)
    );
  }, [papers, localFilterText]);

  const handleSummarize = async () => {
    if (filteredPapers.length === 0) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await summarizePubMedPapers(speciesQuery || 'Marine species', filteredPapers);
      setAiSummary(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate AI summary.');
    } finally {
      setAiLoading(false);
    }
  };

  const linkedIds = useMemo(() => new Set(linkedPapers.map((p) => p.pmid)), [linkedPapers]);

  return (
    <div className="space-y-6">
      {/* PubMed Query Bar */}
      <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--t-ink)]">
              Disease &amp; Pathogen Literature (PubMed)
            </h2>
            <p className="mt-1 text-sm text-[var(--t-ink-muted)]">
              Queries PubMed E-utilities with aquatic disease, pathogen, parasite, and mortality terms.
            </p>
          </div>
          {papers.length > 0 ? (
            <button
              type="button"
              onClick={() => void handleSummarize()}
              disabled={aiLoading || filteredPapers.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-tint)] px-4 py-2 text-xs font-semibold text-[var(--t-ink)] hover:border-[var(--t-accent)] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--t-secondary)]" aria-hidden="true" />
              {aiLoading ? 'Summarising...' : 'Summarise these papers'}
            </button>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(speciesQuery, keywordFilter, yearFrom);
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <div className="sm:col-span-5">
            <label htmlFor="lit-species" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
              Species / Taxon
            </label>
            <input
              id="lit-species"
              type="text"
              value={speciesQuery}
              onChange={(e) => setSpeciesQuery(e.target.value)}
              placeholder="Enter scientific species name"
              className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="lit-keyword" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
              Pathogen / Keyword
            </label>
            <input
              id="lit-keyword"
              type="text"
              value={keywordFilter}
              onChange={(e) => setKeywordFilter(e.target.value)}
              placeholder="e.g. parasite, lesion, mortality"
              className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="lit-year" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
              Published Since
            </label>
            <select
              id="lit-year"
              value={yearFrom}
              onChange={(e) => setYearFrom(e.target.value)}
              className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
            >
              <option value="">All years</option>
              <option value="2024">2024+</option>
              <option value="2022">2022+</option>
              <option value="2020">2020+</option>
              <option value="2015">2015+</option>
            </select>
          </div>

          <div className="sm:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={loading || !speciesQuery.trim()}
              className="w-full rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] disabled:opacity-50 transition-colors"
            >
              {loading ? 'Searching...' : 'Search PubMed'}
            </button>
          </div>
        </form>

        {papers.length > 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[var(--t-border)] pt-3">
            <p className="text-xs font-mono text-[var(--t-ink-muted)]">
              Showing {filteredPapers.length} of {totalCount.toLocaleString()} PubMed matches
            </p>
            <input
              type="search"
              value={localFilterText}
              onChange={(e) => setLocalFilterText(e.target.value)}
              aria-label="Filter retrieved papers by keyword"
              placeholder="Filter retrieved titles..."
              className="sm:w-64 rounded-lg border border-[var(--t-border)] bg-[var(--t-canvas)] px-3 py-1.5 text-xs text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
            />
          </div>
        ) : null}
      </div>

      {/* Gemini Grounded Summary Box */}
      {aiLoading ? <LoadingSkeleton rows={3} label="Generating grounded synthesis from retrieved PubMed papers..." /> : null}
      {aiError ? <ErrorBanner title="Gemini summary error" message={aiError} onRetry={() => void handleSummarize()} /> : null}

      {aiSummary ? (
        <section
          aria-label="AI Literature Synthesis"
          className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-tint)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">
              Retrieved Literature Synthesis
            </h3>
            <span className="text-xs font-mono text-[var(--t-secondary)]">
              {aiSummary.sourcesUsed.length} source(s) passed
            </span>
          </div>

          <p className="text-sm text-[var(--t-ink)] leading-relaxed">{aiSummary.summary}</p>

          {aiSummary.keyFindings.length > 0 ? (
            <ul className="space-y-2 border-t border-[var(--t-border)] pt-3">
              {aiSummary.keyFindings.map((item, idx) => (
                <li key={idx} className="text-sm text-[var(--t-ink)] leading-relaxed">
                  <span>{item.finding}</span>{' '}
                  {item.pmids.length > 0 ? (
                    <span className="font-mono text-xs text-[var(--t-secondary)]">
                      [PMID: {item.pmids.join(', ')}]
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] p-3 text-xs text-[var(--t-ink-muted)]">
            <strong className="text-[var(--t-ink)]">Not found in retrieved sources:</strong> {aiSummary.gaps}
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[var(--t-ink)]">Sources cited:</p>
            <ul className="space-y-1 text-xs">
              {aiSummary.sourcesUsed.map((src) => (
                <li key={src.pmid} className="flex items-baseline gap-2">
                  <span className="font-mono text-[var(--t-secondary)] shrink-0">PMID {src.pmid}</span>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--t-ink-muted)] hover:text-[var(--t-ink)] underline underline-offset-2 line-clamp-1"
                  >
                    {src.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <AiDisclaimerNote />
        </section>
      ) : null}

      {error ? (
        <ErrorBanner
          title="PubMed request error"
          message={error}
          onRetry={() => void runSearch(speciesQuery, keywordFilter, yearFrom)}
        />
      ) : null}

      {loading ? <LoadingSkeleton variant="cards" rows={4} label="Searching PubMed E-utilities..." /> : null}

      {!loading && !error && hasSearched && filteredPapers.length === 0 ? (
        <EmptyState
          title="No matching disease papers found"
          description="PubMed returned no records matching these disease/pathogen terms for this taxon. Try broadening the keyword or year filter."
        />
      ) : null}

      {!hasSearched && !loading ? (
        <EmptyState
          title="Search aquatic pathology literature"
          description="Identify a species or enter a taxon name above to query live PubMed disease and pathogen studies."
        />
      ) : null}

      {/* Paper List */}
      {!loading && filteredPapers.length > 0 ? (
        <div className="space-y-3">
          {filteredPapers.map((paper) => {
            const isLinked = linkedIds.has(paper.pmid);
            return (
              <article
                key={paper.pmid}
                className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 transition-colors hover:border-[var(--t-border-strong)]"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--t-ink-muted)] font-mono tabular-nums">
                      <span>PMID {paper.pmid}</span>
                      <span aria-hidden="true">·</span>
                      <span>{paper.year}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{paper.journal}</span>
                    </div>

                    <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--t-ink)] leading-snug">
                      <a
                        href={paper.url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline underline-offset-4"
                      >
                        {paper.title}
                      </a>
                    </h3>

                    {paper.authors.length > 0 ? (
                      <p className="text-xs text-[var(--t-ink-muted)]">
                        {paper.authors.join(', ')}
                        {paper.authors.length >= 4 ? ' et al.' : ''}
                      </p>
                    ) : null}

                    {paper.snippet ? (
                      <p className="mt-2 text-xs text-[var(--t-ink-muted)] leading-relaxed max-w-3xl">
                        {paper.snippet}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                    <a
                      href={paper.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3 py-1.5 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      PubMed
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onToggleLinkPaper(paper)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        isLinked
                          ? 'border-[var(--t-secondary)] bg-[var(--t-secondary-bg)] text-[var(--t-secondary)]'
                          : 'border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-ink-muted)] hover:border-[var(--t-border-strong)] hover:text-[var(--t-ink)]'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {isLinked ? 'Linked' : 'Link to Sample'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
