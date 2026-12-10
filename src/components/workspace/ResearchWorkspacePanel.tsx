import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { PubMedPaper, SavedSample } from '../../types/research';
import {
  parseImportedSamplesJson,
  samplesToCsv,
  samplesToFasta,
  samplesToJson,
} from '../../utils/exporters';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../ui/StateBlocks';

interface ResearchWorkspacePanelProps {
  samples: SavedSample[];
  loading?: boolean;
  pendingLinkedPapers: PubMedPaper[];
  onSaveSample: (sample: SavedSample) => Promise<void>;
  onDeleteSample: (id: string) => Promise<void>;
  onImportSamples: (samples: SavedSample[]) => Promise<void>;
  onLoadSpeciesIntoIdentify: (speciesName: string) => void;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ResearchWorkspacePanel({
  samples,
  loading = false,
  pendingLinkedPapers,
  onSaveSample,
  onDeleteSample,
  onImportSamples,
  onLoadSpeciesIntoIdentify,
}: ResearchWorkspacePanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [identifiedSpecies, setIdentifiedSpecies] = useState('');
  const [sequence, setSequence] = useState('');
  const [accession, setAccession] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [linkedPapers, setLinkedPapers] = useState<PubMedPaper[]>([]);

  const [formError, setFormError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const s of samples) {
      for (const t of s.tags) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return Array.from(set).sort();
  }, [samples]);

  const filteredSamples = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return samples.filter((s) => {
      const matchesTag = !selectedTag || s.tags.includes(selectedTag);
      const matchesText =
        !needle ||
        s.name.toLowerCase().includes(needle) ||
        s.identifiedSpecies.toLowerCase().includes(needle) ||
        s.notes.toLowerCase().includes(needle) ||
        s.tags.some((t) => t.toLowerCase().includes(needle));
      return matchesTag && matchesText;
    });
  }, [samples, searchTerm, selectedTag]);

  const openNewForm = () => {
    setEditingId(null);
    setName('');
    setIdentifiedSpecies('');
    setSequence('');
    setAccession('');
    setTagsRaw('');
    setDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setLinkedPapers(pendingLinkedPapers);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (sample: SavedSample) => {
    setEditingId(sample.id);
    setName(sample.name);
    setIdentifiedSpecies(sample.identifiedSpecies);
    setSequence(sample.sequence);
    setAccession(sample.accession ?? '');
    setTagsRaw(sample.tags.join(', '));
    setDate(sample.date);
    setNotes(sample.notes);
    setLinkedPapers(sample.linkedPapers);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Sample name is required.');
      return;
    }

    const cleanSeq = sequence.replace(/^>.*$/gm, '').replace(/\s+/g, '').toUpperCase();
    if (cleanSeq && /[^ACGTN]/.test(cleanSeq)) {
      setFormError('Sequence may only contain nucleotide bases A, C, G, T, or N.');
      return;
    }

    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const record: SavedSample = {
      id: editingId ?? `sample-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      identifiedSpecies: identifiedSpecies.trim() || 'Unidentified',
      sequence: cleanSeq,
      accession: accession.trim() || undefined,
      tags,
      date: date || new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
      notes: notes.trim(),
      linkedPapers,
    };

    await onSaveSample(record);
    setIsFormOpen(false);
    setEditingId(null);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedSamplesJson(text);
      if (!parsed.valid) {
        setImportError(parsed.error ?? 'Failed to import JSON.');
      } else {
        await onImportSamples(parsed.samples);
        setImportFeedback(`Imported ${parsed.samples.length} sample(s) into IndexedDB.`);
      }
    } catch {
      setImportError('Could not read the selected JSON file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Actions Bar */}
      <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--t-ink)]">
              Research Workspace (Local IndexedDB)
            </h2>
            <p className="mt-1 text-sm text-[var(--t-ink-muted)]">
              Save specimen sequences, species identifications, field notes, and linked PubMed papers locally with no account required.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openNewForm}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Sample
            </button>

            <button
              type="button"
              disabled={samples.length === 0}
              onClick={() => downloadTextFile('Talassico_samples.csv', samplesToCsv(samples), 'text/csv;charset=utf-8')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              disabled={!samples.some((s) => s.sequence.length > 0)}
              onClick={() => {
                const fasta = samplesToFasta(samples);
                if (fasta) downloadTextFile('Talassico_sequences.fasta', fasta, 'text/plain;charset=utf-8');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              FASTA
            </button>
            <button
              type="button"
              disabled={samples.length === 0}
              onClick={() =>
                downloadTextFile('Talassico_workspace.json', samplesToJson(samples), 'application/json')
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-alt)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              JSON
            </button>

            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-tint)] px-3 py-2 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)] cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Import JSON
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
              />
            </label>
          </div>
        </div>

        {/* Search & Tag Filter */}
        <div className="flex flex-col sm:flex-row gap-3 border-t border-[var(--t-border)] pt-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--t-ink-muted)] absolute left-3 top-2.5" aria-hidden="true" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search saved samples"
              placeholder="Search by sample name, species, tag, or notes..."
              className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] pl-9 pr-3.5 py-2 text-sm text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
            />
          </div>
          {allTags.length > 0 ? (
            <select
              aria-label="Filter by tag"
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
            >
              <option value="">All tags ({samples.length})</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {importError ? <ErrorBanner title="Import error" message={importError} /> : null}
      {importFeedback ? (
        <div className="rounded-xl border border-[var(--t-secondary)] bg-[var(--t-secondary-bg)] px-4 py-3 text-xs font-medium text-[var(--t-secondary)]">
          {importFeedback}
        </div>
      ) : null}

      {/* Create / Edit Sample Form */}
      {isFormOpen ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--t-border)] pb-3">
            <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">
              {editingId ? 'Edit Saved Sample' : 'Create Research Sample'}
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="text-xs font-medium text-[var(--t-ink-muted)] hover:text-[var(--t-ink)]"
            >
              Cancel
            </button>
          </div>

          {formError ? <ErrorBanner title="Validation error" message={formError} /> : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ws-name" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                Sample Name *
              </label>
              <input
                id="ws-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lab-04 gill swab"
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ws-species" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                Identified Species
              </label>
              <input
                id="ws-species"
                type="text"
                value={identifiedSpecies}
                onChange={(e) => setIdentifiedSpecies(e.target.value)}
                placeholder="Enter scientific species name"
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="ws-tags" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                Tags (comma-separated)
              </label>
              <input
                id="ws-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="e.g. aquaculture, gill, 16S"
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3.5 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ws-date" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                  Collection Date
                </label>
                <input
                  id="ws-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3 py-2 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ws-acc" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                  Accession (optional)
                </label>
                <input
                  id="ws-acc"
                  type="text"
                  value={accession}
                  onChange={(e) => setAccession(e.target.value)}
                  placeholder="GenBank accession"
                  className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3 py-2 font-mono text-xs text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="ws-seq" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
              DNA Sequence (optional, A/C/G/T/N)
            </label>
            <textarea
              id="ws-seq"
              rows={3}
              value={sequence}
              onChange={(e) => setSequence(e.target.value)}
              className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] p-3 font-mono text-xs text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ws-notes" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
              Lab Notes &amp; Observations
            </label>
            <textarea
              id="ws-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Water temperature, lesion appearance, PCR primers..."
              className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] p-3 text-sm text-[var(--t-ink)] focus:border-[var(--t-accent)] focus:outline-none"
            />
          </div>

          {linkedPapers.length > 0 ? (
            <div className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-3 text-xs space-y-1">
              <p className="font-semibold text-[var(--t-ink)]">Linked PubMed Papers ({linkedPapers.length})</p>
              {linkedPapers.map((p) => (
                <div key={p.pmid} className="flex items-center justify-between gap-2">
                  <span className="truncate text-[var(--t-ink)]">
                    <span className="font-mono text-[var(--t-secondary)] mr-1.5">PMID {p.pmid}</span>
                    {p.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLinkedPapers((prev) => prev.filter((item) => item.pmid !== p.pmid))}
                    className="text-[var(--t-danger)] hover:underline shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-5 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)]"
            >
              {editingId ? 'Save Changes' : 'Save to Workspace'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Saved Samples List */}
      {loading ? (
        <LoadingSkeleton variant="cards" rows={3} label="Loading saved workspace samples..." />
      ) : filteredSamples.length === 0 ? (
        <EmptyState
          title={samples.length === 0 ? 'No saved samples yet' : 'No samples match your filter'}
          description={
            samples.length === 0
              ? 'Identify a marine species or sequence and click "Save Sample", or add a new lab record above.'
              : 'Clear your search or tag filter to view all saved records.'
          }
        />
      ) : (
        <div className="space-y-3" data-testid="workspace-sample-list">
          {filteredSamples.map((sample) => (
            <article
              key={sample.id}
              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--t-ink-muted)] font-mono tabular-nums">
                    <span>{sample.date}</span>
                    {sample.accession ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Acc {sample.accession}</span>
                      </>
                    ) : null}
                    {sample.sequence ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{sample.sequence.length} bp</span>
                      </>
                    ) : null}
                    {sample.tags.length > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans text-[var(--t-secondary)]">{sample.tags.join(', ')}</span>
                      </>
                    ) : null}
                  </div>

                  <h3 className="mt-1 font-display text-lg font-semibold text-[var(--t-ink)]">
                    {sample.name}
                  </h3>

                  <button
                    type="button"
                    onClick={() => onLoadSpeciesIntoIdentify(sample.identifiedSpecies)}
                    className="mt-0.5 text-sm italic font-medium text-[var(--t-secondary)] hover:underline underline-offset-4 text-left"
                  >
                    {sample.identifiedSpecies}
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(sample)}
                    aria-label={`Edit ${sample.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-ink)] hover:border-[var(--t-accent)]"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteSample(sample.id)}
                    aria-label={`Delete ${sample.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--t-danger)] hover:border-[var(--t-danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>

              {sample.notes ? (
                <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">{sample.notes}</p>
              ) : null}

              {sample.sequence ? (
                <p className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] px-3 py-2 font-mono text-[11px] text-[var(--t-ink-muted)] break-all">
                  {sample.sequence.slice(0, 140)}
                  {sample.sequence.length > 140 ? `... (${sample.sequence.length} bp)` : ''}
                </p>
              ) : null}

              {sample.linkedPapers.length > 0 ? (
                <div className="border-t border-[var(--t-border)] pt-2.5 space-y-1">
                  <p className="text-xs font-semibold text-[var(--t-ink-muted)]">
                    Linked PubMed Literature ({sample.linkedPapers.length})
                  </p>
                  <ul className="space-y-1">
                    {sample.linkedPapers.map((p) => (
                      <li key={p.pmid} className="text-xs flex items-center gap-2">
                        <span className="font-mono text-[var(--t-secondary)] shrink-0">PMID {p.pmid}</span>
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--t-ink-muted)] hover:text-[var(--t-ink)] underline underline-offset-2 truncate"
                        >
                          {p.title}
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
