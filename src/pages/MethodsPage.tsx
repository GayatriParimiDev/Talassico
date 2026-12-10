import React from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';

const DATA_SOURCES = [
  {
    name: 'NCBI BLAST URL API (core_nt)',
    usedFor:
      'Server-side proxy submits nucleotide blastn queries against the core nucleotide (core_nt) database, polls the NCBI RID with exponential backoff and timeouts, and returns parsed GenBank accessions, identity %, query coverage %, bit scores, and E-values.',
    licenceNote:
      'GenBank sequence records are public domain/unrestricted by NCBI, though individual submitters may assert copyrights; check NCBI terms for high-volume automated commercial pipelines.',
    url: 'https://blast.ncbi.nlm.nih.gov/Blast.cgi',
  },
  {
    name: 'WoRMS REST API (marinespecies.org)',
    usedFor:
      'Authoritative marine species names, accepted AphiaID resolution from synonyms, taxonomic hierarchy, marine/brackish/freshwater flags, and English vernacular names.',
    licenceNote:
      'WoRMS data is generally licensed under Creative Commons Attribution (CC BY 4.0). Attribute WoRMS and check commercial redistribution terms.',
    url: 'https://www.marinespecies.org/rest/',
  },
  {
    name: 'OBIS API v3 (api.obis.org)',
    usedFor:
      'Georeferenced marine species occurrence coordinates, record counts, locality names, depths, and sampling dates plotted on the Species Map.',
    licenceNote:
      'Each OBIS dataset carries its own licence (commonly CC0, CC BY, or CC BY-NC). Always verify the source dataset licence before commercial use.',
    url: 'https://api.obis.org/',
  },
  {
    name: 'GBIF Species Match API v1',
    usedFor:
      'Taxonomic name resolution fallback and cross-verification when a species is non-marine, newly indexed, or absent from WoRMS.',
    licenceNote:
      'GBIF backbone and occurrence datasets carry individual CC0 / CC BY / CC BY-NC licences; verify dataset terms prior to commercial deployment.',
    url: 'https://www.gbif.org/developer/species',
  },
  {
    name: 'PubMed E-utilities (esearch, esummary, efetch)',
    usedFor:
      'Searching peer-reviewed aquatic disease, pathogen, parasite, and mortality publications, displaying metadata, short abstract snippets, and direct PubMed links.',
    licenceNote:
      'PubMed metadata is provided by the US National Library of Medicine; full-text articles remain subject to publisher copyright.',
    url: 'https://www.ncbi.nlm.nih.gov/books/NBK25501/',
  },
  {
    name: 'Gemini API (Server-Side Proxy)',
    usedFor:
      'Optional plain-language synthesis strictly constrained to retrieved PubMed paper titles/snippets and user-uploaded CSV correlation statistics.',
    licenceNote:
      'Outputs carry the notice "AI-generated summary. Verify against primary sources." Never generates species matches or literature citations.',
    url: 'https://ai.google.dev/',
  },
];

export function MethodsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-8">
      <header className="space-y-3 border-b border-[var(--t-border)] pb-6">
        <p className="text-xs font-mono text-[var(--t-secondary)]">Transparency &amp; Reproducibility</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--t-ink)]">
          Methods &amp; Data Sources
        </h1>
        <p className="text-base text-[var(--t-ink-muted)] leading-relaxed">
          Every biological identification, occurrence coordinate, and literature reference in
          Talassico is fetched live from public scientific APIs or computed directly on the
          researcher&apos;s own files.
        </p>
      </header>

      {/* Diagnostic Disclaimer */}
      <div
        role="note"
        className="rounded-xl border border-[var(--t-warn-border)] bg-[var(--t-warn-bg)] p-5 flex items-start gap-3.5"
      >
        <AlertTriangle className="w-5 h-5 text-[var(--t-warn)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold text-[var(--t-ink)]">
            Does not replace laboratory confirmation
          </h2>
          <p className="text-sm text-[var(--t-ink)] opacity-90 leading-relaxed">
            Talassico is an exploratory research workspace. Sequence alignments, taxonomic
            resolutions, and AI-summarized literature snippets do not replace wet-lab PCR assays,
            microbial culture, histopathology, or licensed aquatic veterinary diagnostics.
          </p>
        </div>
      </div>

      {/* Data Sources Table/List */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[var(--t-ink)]">
          Primary Scientific APIs &amp; Licences
        </h2>

        <div className="space-y-4">
          {DATA_SOURCES.map((src) => (
            <article
              key={src.name}
              className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">{src.name}</h3>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--t-secondary)] underline underline-offset-4"
                >
                  API docs
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
              <p className="text-sm text-[var(--t-ink-muted)] leading-relaxed">{src.usedFor}</p>
              <p className="text-xs text-[var(--t-ink-muted)] border-t border-[var(--t-border)] pt-2">
                <strong className="text-[var(--t-ink)]">Licence note:</strong> {src.licenceNote}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Limitations */}
      <section className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-6 space-y-3">
        <h2 className="font-display text-xl font-bold text-[var(--t-ink)]">Known Limitations</h2>
        <ul className="list-disc pl-5 space-y-2 text-sm text-[var(--t-ink-muted)] leading-relaxed">
          <li>
            <strong className="text-[var(--t-ink)]">NCBI BLAST queue latency:</strong> Live BLASTn queries against core_nt typically
            require 30 to 120 seconds and may occasionally be throttled by NCBI during peak global load.
          </li>
          <li>
            <strong className="text-[var(--t-ink)]">Occurrence sampling bias:</strong> OBIS plots up to 250 georeferenced records per
            query for responsive browser rendering; absence of points reflects sampling gaps, not true
            biological absence.
          </li>
          <li>
            <strong className="text-[var(--t-ink)]">Single-locus caution:</strong> Short marker fragments (e.g. partial 16S or COI) can
            share 99%+ identity across closely related species or strains.
          </li>
          <li>
            <strong className="text-[var(--t-ink)]">Local persistence:</strong> Workspace records are stored in your browser&apos;s
            IndexedDB. Export JSON or CSV backups before clearing browser storage.
          </li>
          <li>
            <strong className="text-[var(--t-ink)]">Otolith Explorer:</strong> Explicitly an educational growth-ring simulation, not
            measured otolith microchemistry or age-reading data.
          </li>
        </ul>
      </section>
    </div>
  );
}
