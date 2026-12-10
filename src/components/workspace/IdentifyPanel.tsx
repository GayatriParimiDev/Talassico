import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Dna,
  Search,
  ExternalLink,
  BookmarkPlus,
  MapPin,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Scissors,
  Upload,
  Download,
} from 'lucide-react';
import type { BlastHit, SpeciesIdentification } from '../../types/research';
import {
  analyzeSequenceQuality,
  parseFastaOrSequence,
  trimTerminalPrimers,
} from '../../utils/sequence';
import {
  ApiError,
  fetchGenBankFasta,
  identifyTaxonByName,
  runServerBlastSearch,
  suggestMarineTaxa,
} from '../../api/aquaClient';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../ui/StateBlocks';

interface IdentifyPanelProps {
  activeSpecies: SpeciesIdentification | null;
  onSpeciesIdentified: (species: SpeciesIdentification, rawSequence?: string) => void;
  onSaveSample: (species: SpeciesIdentification, rawSequence?: string) => void;
  onOpenTab: (tab: 'map' | 'literature') => void;
}

export function IdentifyPanel({
  activeSpecies,
  onSpeciesIdentified,
  onSaveSample,
  onOpenTab,
}: IdentifyPanelProps) {
  const shouldReduceMotion = useReducedMotion();
  const [mode, setMode] = useState<'name' | 'sequence'>('name');
  const [speciesInput, setSpeciesInput] = useState('');
  const [taxonSuggestions, setTaxonSuggestions] = useState<
    Array<{ scientificName: string; aphiaId: number; status: string }>
  >([]);
  const [sequenceInput, setSequenceInput] = useState('');
  const [accessionInput, setAccessionInput] = useState('');
  const [fetchingAccession, setFetchingAccession] = useState(false);
  const [accessionError, setAccessionError] = useState<string | null>(null);

  const [isLoadingName, setIsLoadingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [notFoundMsg, setNotFoundMsg] = useState<string | null>(null);

  // Unified server-side BLAST state
  const [blastState, setBlastState] = useState<'idle' | 'running' | 'ready' | 'error'>('idle');
  const [blastRid, setBlastRid] = useState<string | null>(null);
  const [blastNcbiUrl, setBlastNcbiUrl] = useState<string | null>(null);
  const [blastElapsedSec, setBlastElapsedSec] = useState(0);
  const [blastHits, setBlastHits] = useState<BlastHit[]>([]);
  const [blastQueryLength, setBlastQueryLength] = useState<number>(0);
  const [blastError, setBlastError] = useState<string | null>(null);
  const [scannerIndex, setScannerIndex] = useState(0);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [trimFeedback, setTrimFeedback] = useState<string | null>(null);

  const elapsedTimerRef = useRef<number | null>(null);
  const blastAbortRef = useRef<AbortController | null>(null);
  const fastaFileInputRef = useRef<HTMLInputElement | null>(null);

  const seqValidation = useMemo(() => parseFastaOrSequence(sequenceInput), [sequenceInput]);
  const seqQuality = useMemo(
    () => (seqValidation.valid ? analyzeSequenceQuality(seqValidation) : null),
    [seqValidation]
  );

  useEffect(() => {
    return () => {
      if (elapsedTimerRef.current) window.clearInterval(elapsedTimerRef.current);
      blastAbortRef.current?.abort();
    };
  }, []);

  // Debounced live WoRMS autocomplete suggestions
  useEffect(() => {
    const clean = speciesInput.trim();
    if (mode !== 'name' || clean.length < 3) {
      setTaxonSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void suggestMarineTaxa(clean)
        .then((res) => {
          if (!cancelled) {
            setTaxonSuggestions(res.suggestions ?? []);
          }
        })
        .catch(() => {
          if (!cancelled) setTaxonSuggestions([]);
        });
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [speciesInput, mode]);

  // Animated DNA scanner wave while server BLAST job runs
  useEffect(() => {
    if (blastState !== 'running') return;
    const id = window.setInterval(() => {
      setScannerIndex((prev) => (prev + 3) % Math.max(24, Math.min(120, seqValidation.sequence.length || 60)));
    }, 120);
    return () => window.clearInterval(id);
  }, [blastState, seqValidation.sequence.length]);

  const stopElapsedTimer = () => {
    if (elapsedTimerRef.current) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  };

  const handleNameSearch = async (targetName?: string) => {
    const query = (targetName ?? speciesInput).trim();
    if (!query) {
      setNameError('Enter a scientific or common marine species name.');
      return;
    }
    setSpeciesInput(query);
    setTaxonSuggestions([]);
    setIsLoadingName(true);
    setNameError(null);
    setNotFoundMsg(null);
    setSavedFeedback(false);

    try {
      const res = await identifyTaxonByName(query);
      if (!res.found || !res.identification) {
        setNotFoundMsg(res.message || `No matching taxon found in WoRMS or GBIF for "${query}".`);
      } else {
        onSpeciesIdentified(res.identification, mode === 'sequence' ? seqValidation.sequence : undefined);
      }
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Taxonomy lookup failed.');
    } finally {
      setIsLoadingName(false);
    }
  };

  const startServerBlast = async () => {
    if (!seqValidation.valid) return;

    stopElapsedTimer();
    blastAbortRef.current?.abort();
    const controller = new AbortController();
    blastAbortRef.current = controller;

    setBlastState('running');
    setBlastError(null);
    setBlastHits([]);
    setBlastRid(null);
    setBlastNcbiUrl(null);
    setBlastElapsedSec(0);
    setSavedFeedback(false);

    const startedAt = Date.now();
    elapsedTimerRef.current = window.setInterval(() => {
      setBlastElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    try {
      const result = await runServerBlastSearch(sequenceInput, controller.signal);
      stopElapsedTimer();
      setBlastRid(result.rid);
      setBlastNcbiUrl(result.ncbiUrl);
      setBlastHits(result.hits);
      setBlastQueryLength(result.queryLength);
      setBlastState('ready');

      if (result.hits.length > 0 && result.hits[0].organism && result.hits[0].organism !== 'Unknown organism') {
        try {
          const tax = await identifyTaxonByName(result.hits[0].organism);
          if (tax.found && tax.identification) {
            onSpeciesIdentified(
              {
                ...tax.identification,
                blastHits: result.hits,
                queryLength: result.queryLength,
                sequencePreview: seqValidation.sequence.slice(0, 120),
              },
              seqValidation.sequence
            );
          }
        } catch {
          // Keep BLAST hits visible even if taxonomy enrichment fails
        }
      }
    } catch (err) {
      stopElapsedTimer();
      if (err instanceof ApiError) {
        if (err.rid) setBlastRid(err.rid);
        if (err.ncbiUrl) setBlastNcbiUrl(err.ncbiUrl);
      }
      setBlastState('error');
      setBlastError(err instanceof Error ? err.message : 'Failed to complete NCBI BLAST search.');
    }
  };

  const handleSequenceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await startServerBlast();
  };

  const handleCancelBlast = () => {
    blastAbortRef.current?.abort();
    stopElapsedTimer();
    setBlastState('idle');
  };

  const handleFetchAccession = async () => {
    const clean = accessionInput.trim();
    if (!clean) {
      setAccessionError('Enter a GenBank/RefSeq nucleotide accession ID to fetch.');
      return;
    }
    setFetchingAccession(true);
    setAccessionError(null);
    setTrimFeedback(null);
    try {
      const res = await fetchGenBankFasta(clean);
      setSequenceInput(res.fasta);
    } catch (err) {
      setAccessionError(err instanceof Error ? err.message : 'Failed to fetch FASTA from NCBI GenBank.');
    } finally {
      setFetchingAccession(false);
    }
  };

  const handleInspectBlastOrganism = async (hit: BlastHit) => {
    setMode('name');
    setSpeciesInput(hit.organism);
    await handleNameSearch(hit.organism);
  };

  const handleFastaFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setSequenceInput(content);
      setTrimFeedback(null);
      setAccessionError(null);
    } finally {
      e.target.value = '';
    }
  };

  const handleTrimPrimers = () => {
    if (!seqQuality || seqQuality.trimmableMatchCount === 0) return;
    const res = trimTerminalPrimers(sequenceInput, seqQuality.primerMatches);
    setSequenceInput(res.trimmedText);
    const parts: string[] = [];
    if (res.removed5PrimeBp > 0) parts.push(`${res.removed5PrimeBp} bp from 5′ end`);
    if (res.removed3PrimeBp > 0) parts.push(`${res.removed3PrimeBp} bp from 3′ end`);
    setTrimFeedback(parts.length > 0 ? `Trimmed ${parts.join(' and ')}.` : 'No terminal primers required trimming.');
  };

  const scannerPreview = seqValidation.sequence.slice(0, 120);

  return (
    <div className="space-y-6">
      {/* Mode Switcher + Input Form */}
      <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--t-border)] pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--t-ink)]">
              Species &amp; Sequence Identification
            </h2>
            <p className="mt-1 text-sm text-[var(--t-ink-muted)]">
              Query live taxonomy via WoRMS &amp; GBIF, or run server-side BLASTn against NCBI core_nt.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Identification input mode"
            className="inline-flex rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-1 self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'name'}
              onClick={() => setMode('name')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'name'
                  ? 'bg-[var(--t-ink)] text-[var(--t-canvas)]'
                  : 'text-[var(--t-ink-muted)] hover:text-[var(--t-ink)]'
              }`}
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              Species Name
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'sequence'}
              onClick={() => setMode('sequence')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === 'sequence'
                  ? 'bg-[var(--t-ink)] text-[var(--t-canvas)]'
                  : 'text-[var(--t-ink-muted)] hover:text-[var(--t-ink)]'
              }`}
            >
              <Dna className="w-3.5 h-3.5" aria-hidden="true" />
              DNA Sequence (BLAST)
            </button>
          </div>
        </div>

        {mode === 'name' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleNameSearch();
            }}
            className="mt-5 space-y-3"
          >
            <div>
              <label htmlFor="species-name-input" className="block text-xs font-semibold text-[var(--t-ink)] mb-1.5">
                Scientific or Marine Taxon Name
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="species-name-input"
                  type="text"
                  value={speciesInput}
                  onChange={(e) => setSpeciesInput(e.target.value)}
                  placeholder="Enter a marine genus or species name (3+ characters for live WoRMS suggestions)"
                  className="flex-1 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-4 py-2.5 text-sm text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isLoadingName}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  {isLoadingName ? 'Querying WoRMS...' : 'Identify Species'}
                </button>
              </div>
            </div>

            {taxonSuggestions.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--t-ink-muted)] pt-1">
                <span className="font-medium">WoRMS live matches:</span>
                {taxonSuggestions.map((sug) => (
                  <button
                    key={`${sug.aphiaId}-${sug.scientificName}`}
                    type="button"
                    onClick={() => void handleNameSearch(sug.scientificName)}
                    className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] px-2.5 py-1 italic font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] transition-colors whitespace-nowrap"
                  >
                    {sug.scientificName}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--t-ink-muted)]">
                Queries the World Register of Marine Species (WoRMS) REST API with GBIF Species Match fallback.
              </p>
            )}
          </form>
        ) : (
          <form onSubmit={handleSequenceSubmit} className="mt-5 space-y-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="fasta-sequence-input" className="text-xs font-semibold text-[var(--t-ink)]">
                  FASTA or Raw DNA Sequence (A, C, G, T, N only · 30–10,000 bp)
                </label>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <input
                    ref={fastaFileInputRef}
                    type="file"
                    accept=".fasta,.fa,.fna,.txt"
                    onChange={(e) => void handleFastaFileUpload(e)}
                    className="hidden"
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => fastaFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3 py-1.5 font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    Upload FASTA file
                  </button>
                </div>
              </div>

              <textarea
                id="fasta-sequence-input"
                rows={6}
                value={sequenceInput}
                onChange={(e) => {
                  setSequenceInput(e.target.value);
                  if (trimFeedback) setTrimFeedback(null);
                }}
                placeholder=">Sample_Header&#10;Paste DNA nucleotide bases (A, C, G, T, N) or upload a .fasta file..."
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] p-3.5 font-mono text-xs leading-relaxed text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
              />

              {/* Live GenBank Accession Fetcher */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-0.5">
                <label htmlFor="genbank-accession-input" className="text-xs text-[var(--t-ink-muted)] whitespace-nowrap">
                  Or fetch real record from NCBI GenBank:
                </label>
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <input
                    id="genbank-accession-input"
                    type="text"
                    value={accessionInput}
                    onChange={(e) => {
                      setAccessionInput(e.target.value);
                      if (accessionError) setAccessionError(null);
                    }}
                    placeholder="Enter nucleotide accession ID"
                    className="flex-1 rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={fetchingAccession || !accessionInput.trim()}
                    onClick={() => void handleFetchAccession()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3 py-1.5 text-xs font-semibold text-[var(--t-ink)] hover:border-[var(--t-accent)] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    {fetchingAccession ? 'Fetching...' : 'Fetch FASTA'}
                  </button>
                </div>
              </div>
              {accessionError ? <ErrorBanner title="GenBank fetch error" message={accessionError} /> : null}
            </div>

            {/* Pre-submission Sequence Quality & Primer Contamination Utility */}
            {sequenceInput.trim() === '' ? (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] px-4 py-3 text-xs">
                <span className="text-[var(--t-ink-muted)]">
                  Pre-processing runs locally before server-side NCBI BLAST submission: checks GC%, ambiguous N rate, and 16 marine barcoding primers/adapters.
                </span>
                <button
                  type="submit"
                  disabled
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] opacity-50 whitespace-nowrap shrink-0"
                >
                  <Dna className="w-3.5 h-3.5" aria-hidden="true" />
                  Run NCBI BLASTn
                </button>
              </div>
            ) : !seqValidation.valid ? (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-[var(--t-danger)] bg-[var(--t-surface-alt)] px-4 py-3 text-xs">
                <div className="flex items-start gap-2 text-[var(--t-danger)]" role="status">
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{seqValidation.error}</span>
                </div>
                <button
                  type="submit"
                  disabled
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] opacity-50 whitespace-nowrap shrink-0"
                >
                  <Dna className="w-3.5 h-3.5" aria-hidden="true" />
                  Run NCBI BLASTn
                </button>
              </div>
            ) : seqQuality ? (
              <section
                aria-label="Sequence quality pre-processing report"
                className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-4 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--t-border)] pb-3">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    {seqQuality.overallQuality === 'Good' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--t-secondary)]">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Quality: Good
                      </span>
                    ) : seqQuality.overallQuality === 'Review Recommended' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--t-warn)]">
                        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                        Quality: Review Recommended
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--t-danger)]">
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        Quality: Low Quality
                      </span>
                    )}
                    <span className="text-[var(--t-ink-muted)]" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[var(--t-ink)]">
                      {seqValidation.length.toLocaleString()} bp
                    </span>
                    <span className="text-[var(--t-ink-muted)]" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[var(--t-ink-muted)]">
                      A:{seqValidation.baseCounts.A} C:{seqValidation.baseCounts.C} G:{seqValidation.baseCounts.G} T:{seqValidation.baseCounts.T} N:{seqValidation.baseCounts.N}
                    </span>
                  </div>

                  {trimFeedback ? (
                    <span className="text-xs font-medium text-[var(--t-secondary)]" role="status">
                      {trimFeedback}
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--t-ink)]">GC Content &amp; Base Ambiguity</span>
                      <span className="font-mono tabular-nums font-semibold text-[var(--t-ink)]">
                        GC {seqQuality.gcPercent.toFixed(1)}% · N {seqQuality.nPercent.toFixed(1)}%
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div
                        className="relative h-3 w-full rounded bg-[var(--t-surface-alt)] overflow-hidden"
                        role="img"
                        aria-label={`GC content ${seqQuality.gcPercent}% (reference window 35% to 65%)`}
                      >
                        <div
                          className="absolute inset-y-0 bg-[var(--t-secondary-bg)] border-x border-[var(--t-secondary)]"
                          style={{ left: '35%', width: '30%' }}
                          title="Typical marine marker GC window (35–65%)"
                        />
                        <div
                          className={`absolute inset-y-0 w-1.5 -ml-[3px] rounded-sm ${
                            seqQuality.gcStatus === 'optimal'
                              ? 'bg-[var(--t-secondary)]'
                              : seqQuality.gcStatus === 'extreme-low' || seqQuality.gcStatus === 'extreme-high'
                                ? 'bg-[var(--t-danger)]'
                                : 'bg-[var(--t-warn)]'
                          }`}
                          style={{ left: `${Math.min(99, Math.max(1, seqQuality.gcPercent))}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-[var(--t-ink-muted)]">
                        <span>0%</span>
                        <span>35%–65% target</span>
                        <span>100%</span>
                      </div>
                    </div>

                    <p className="text-xs text-[var(--t-ink-muted)] leading-relaxed">
                      {seqQuality.gcSummary}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--t-ink)]">
                        Primer &amp; Adapter Contamination
                      </span>
                      {seqQuality.trimmableMatchCount > 0 ? (
                        <button
                          type="button"
                          onClick={handleTrimPrimers}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-2.5 py-1 text-xs font-semibold text-[var(--t-ink)] hover:border-[var(--t-accent)] transition-colors"
                        >
                          <Scissors className="w-3.5 h-3.5 text-[var(--t-accent-text)]" aria-hidden="true" />
                          Trim Terminal Primers
                        </button>
                      ) : null}
                    </div>

                    {seqQuality.primerMatches.length === 0 ? (
                      <div className="flex items-start gap-2 text-xs text-[var(--t-secondary)] pt-1">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Clean: no Folmer/Leray COI, 16S, 18S, M13, or Illumina/Nextera adapter sequences detected on either strand.
                        </span>
                      </div>
                    ) : (
                      <ul className="space-y-1.5 text-xs">
                        {seqQuality.primerMatches.map((match) => (
                          <li
                            key={`${match.id}-${match.start}-${match.orientation}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--t-border)] bg-[var(--t-surface-alt)] px-2.5 py-1.5"
                          >
                            <div>
                              <span className="font-semibold text-[var(--t-ink)]">{match.name}</span>
                              <span className="text-[var(--t-ink-muted)] ml-1.5">({match.targetMarker})</span>
                            </div>
                            <div className="font-mono tabular-nums text-[11px] text-[var(--t-warn)]">
                              bp {match.start}–{match.end} ·{' '}
                              {match.orientation === 'forward' ? '5′→3′' : 'RevComp'} ·{' '}
                              {match.positionType === '5-prime'
                                ? '5′ end'
                                : match.positionType === '3-prime'
                                  ? '3′ end'
                                  : 'Internal'}{' '}
                              · {match.mismatchCount} mm
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {seqQuality.advisories.length > 0 ? (
                  <ul className="space-y-1 text-xs text-[var(--t-warn)] bg-[var(--t-warn-bg)] rounded-lg border border-[var(--t-warn-border)] px-3.5 py-2.5">
                    {seqQuality.advisories.map((adv, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{adv}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                  <span className="text-xs text-[var(--t-ink-muted)]">
                    {seqQuality.overallQuality === 'Good'
                      ? 'Sequence passed local pre-processing checks and is ready for server-side NCBI BLASTn (core_nt).'
                      : 'Review quality advisories above before submitting to server-side NCBI BLASTn (core_nt).'}
                  </span>
                  <button
                    type="submit"
                    disabled={!seqValidation.valid || blastState === 'running'}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Dna className="w-3.5 h-3.5" aria-hidden="true" />
                    {blastState === 'running' ? 'BLAST Running...' : 'Run NCBI BLASTn'}
                  </button>
                </div>
              </section>
            ) : null}
          </form>
        )}
      </div>

      {/* Animated Sequence Scanner + Table Skeleton */}
      {blastState === 'running' ? (
        <div
          className="rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[var(--t-ink)]">
                Running server-side NCBI BLASTn (core_nt)...
              </h3>
              <p className="text-xs text-[var(--t-ink-muted)] mt-0.5">
                Our server submits the query, polls the NCBI RID with automatic retry/backoff, and parses XML alignments. Usually takes 25 to 90 seconds.
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-[var(--t-ink)]">
              <span className="tabular-nums">Elapsed: {blastElapsedSec}s</span>
              <button
                type="button"
                onClick={handleCancelBlast}
                className="rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3 py-1.5 font-semibold hover:border-[var(--t-accent)]"
              >
                Cancel
              </button>
            </div>
          </div>

          <div
            className="rounded-lg border border-[var(--t-border)] bg-[var(--t-canvas)] p-3 font-mono text-xs tracking-wider break-all leading-relaxed"
            aria-hidden="true"
          >
            {scannerPreview.split('').map((base, idx) => {
              const dist = Math.abs(idx - scannerIndex);
              const active = !shouldReduceMotion && dist <= 3;
              return (
                <span
                  key={idx}
                  className={
                    active
                      ? 'bg-[var(--t-accent)] text-[var(--t-accent-contrast)] font-bold rounded-[2px] px-[1px]'
                      : 'text-[var(--t-ink-muted)]'
                  }
                >
                  {base}
                </span>
              );
            })}
            {seqValidation.sequence.length > 120 ? (
              <span className="text-[var(--t-ink-muted)]"> ... ({seqValidation.sequence.length} bp total)</span>
            ) : null}
          </div>

          <LoadingSkeleton
            variant="table"
            rows={4}
            label="Waiting for NCBI core_nt alignment XML..."
          />
        </div>
      ) : null}

      {nameError ? (
        <ErrorBanner title="Taxonomy lookup failed" message={nameError} onRetry={() => void handleNameSearch()} />
      ) : null}
      {blastError ? (
        <ErrorBanner
          title="NCBI BLAST error"
          message={blastError}
          onRetry={seqValidation.valid ? () => void startServerBlast() : undefined}
          actionLink={
            blastNcbiUrl && blastRid
              ? { label: `Inspect RID ${blastRid} directly on NCBI BLAST`, href: blastNcbiUrl }
              : undefined
          }
        />
      ) : null}
      {isLoadingName ? <LoadingSkeleton variant="list" rows={3} label="Querying WoRMS & GBIF taxonomy..." /> : null}
      {notFoundMsg ? <EmptyState title="No taxon match found" description={notFoundMsg} /> : null}

      {/* BLAST Hits Table */}
      {blastState === 'ready' ? (
        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">
                NCBI BLASTn Results (core_nt)
              </h3>
              <p className="text-xs text-[var(--t-ink-muted)] font-mono tabular-nums">
                RID {blastRid} · Query {blastQueryLength} bp · {blastHits.length} hit(s) returned
              </p>
            </div>
            {blastNcbiUrl ? (
              <a
                href={blastNcbiUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--t-secondary)] underline underline-offset-4"
              >
                View RID on NCBI
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            ) : null}
          </div>

          {blastHits.length === 0 ? (
            <EmptyState
              title="No significant alignments found"
              description="NCBI BLAST completed against core_nt and returned zero matching nucleotide records for this query."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--t-border)] text-xs text-[var(--t-ink-muted)]">
                    <th scope="col" className="py-2 pr-4 font-semibold">Organism &amp; Description</th>
                    <th scope="col" className="py-2 px-3 font-semibold">Accession</th>
                    <th scope="col" className="py-2 px-3 font-semibold text-right">Identity</th>
                    <th scope="col" className="py-2 px-3 font-semibold text-right">Coverage</th>
                    <th scope="col" className="py-2 px-3 font-semibold text-right">E-value</th>
                    <th scope="col" className="py-2 pl-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--t-border)]">
                  {blastHits.map((hit) => (
                    <tr key={`${hit.hitNum}-${hit.accession}`} className="hover:bg-[var(--t-surface-alt)]">
                      <td className="py-3 pr-4 max-w-md">
                        <p className="font-semibold italic text-[var(--t-ink)]">{hit.organism}</p>
                        <p className="text-xs text-[var(--t-ink-muted)] line-clamp-2 mt-0.5">{hit.definition}</p>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                        <a
                          href={hit.genbankUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--t-secondary)] underline underline-offset-4"
                        >
                          {hit.accession}
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                        {hit.identityPct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                        {hit.coveragePct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                        {hit.evalue.toExponential(1)}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleInspectBlastOrganism(hit)}
                          className="rounded-lg border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] transition-colors"
                        >
                          Load Taxon
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {/* Active Species Result Card */}
      {activeSpecies ? (
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          aria-label="Identified species result"
          className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 border-b border-[var(--t-border)] pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--t-ink-muted)] font-mono">
                <span>Source: {activeSpecies.matchSource}</span>
                {activeSpecies.status ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Status: {activeSpecies.status}</span>
                  </>
                ) : null}
                {activeSpecies.isMarine ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[var(--t-secondary)] font-semibold">Marine</span>
                  </>
                ) : null}
                {activeSpecies.isBrackish ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Brackish</span>
                  </>
                ) : null}
                {activeSpecies.isFreshwater ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Freshwater</span>
                  </>
                ) : null}
              </div>

              <h3 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold italic text-[var(--t-ink)]">
                {activeSpecies.scientificName}
              </h3>
              <p className="mt-1 text-sm text-[var(--t-ink-muted)]">
                {activeSpecies.commonName
                  ? `Common name: ${activeSpecies.commonName}`
                  : 'No English vernacular name listed in WoRMS'}
                {activeSpecies.authority ? ` · ${activeSpecies.authority}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenTab('map')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3.5 py-2 text-xs font-semibold text-[var(--t-ink)] hover:border-[var(--t-accent)] transition-colors whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[var(--t-accent-text)]" aria-hidden="true" />
                Species Map
              </button>
              <button
                type="button"
                onClick={() => onOpenTab('literature')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3.5 py-2 text-xs font-semibold text-[var(--t-ink)] hover:border-[var(--t-accent)] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--t-secondary)]" aria-hidden="true" />
                Disease Papers
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSample(
                    activeSpecies,
                    mode === 'sequence' && seqValidation.valid ? seqValidation.sequence : undefined
                  );
                  setSavedFeedback(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] transition-colors whitespace-nowrap"
              >
                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                {savedFeedback ? 'Saved to Workspace' : 'Save Sample'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <h4 className="text-xs font-semibold text-[var(--t-ink)] mb-3">Taxonomic Lineage</h4>
              {activeSpecies.taxonomyTree.length > 0 ? (
                <ol className="flex flex-wrap items-center gap-y-2 gap-x-1.5 text-sm">
                  {activeSpecies.taxonomyTree.map((node, i) => (
                    <li key={`${node.rank}-${node.name}`} className="inline-flex items-center gap-1.5">
                      <span className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] px-2.5 py-1 text-xs">
                        <span className="text-[var(--t-ink-muted)] mr-1">{node.rank}:</span>
                        <span className="font-medium text-[var(--t-ink)]">{node.name}</span>
                      </span>
                      {i < activeSpecies.taxonomyTree.length - 1 ? (
                        <span className="text-[var(--t-ink-muted)]" aria-hidden="true">/</span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-[var(--t-ink-muted)]">Lineage hierarchy not returned by upstream API.</p>
              )}
            </div>

            <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-4 space-y-2.5">
              <h4 className="text-xs font-semibold text-[var(--t-ink)]">Evidence &amp; Registry Links</h4>
              <ul className="space-y-2 text-xs">
                {activeSpecies.wormsUrl ? (
                  <li className="flex items-center justify-between gap-2">
                    <span className="text-[var(--t-ink-muted)] font-mono tabular-nums">
                      WoRMS AphiaID {activeSpecies.aphiaId}
                    </span>
                    <a
                      href={activeSpecies.wormsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--t-secondary)] underline underline-offset-4"
                    >
                      Verify
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </li>
                ) : null}
                {activeSpecies.gbifUrl ? (
                  <li className="flex items-center justify-between gap-2">
                    <span className="text-[var(--t-ink-muted)] font-mono tabular-nums">
                      GBIF Key {activeSpecies.gbifKey}
                    </span>
                    <a
                      href={activeSpecies.gbifUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--t-secondary)] underline underline-offset-4"
                    >
                      Verify
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </li>
                ) : null}
                {activeSpecies.blastHits && activeSpecies.blastHits[0] ? (
                  <li className="flex items-center justify-between gap-2">
                    <span className="text-[var(--t-ink-muted)] font-mono tabular-nums">
                      Top GenBank {activeSpecies.blastHits[0].accession}
                    </span>
                    <a
                      href={activeSpecies.blastHits[0].genbankUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--t-secondary)] underline underline-offset-4"
                    >
                      GenBank
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </li>
                ) : null}
              </ul>
              <p className="pt-2 border-t border-[var(--t-border)] text-[11px] text-[var(--t-ink-muted)] leading-relaxed">
                Retrieved live at {new Date(activeSpecies.retrievedAt).toLocaleTimeString()}. Does not
                replace wet-lab PCR or histological confirmation.
              </p>
            </div>
          </div>
        </motion.section>
      ) : null}
    </div>
  );
}
