# Talassico

Talassico is an early-stage research workspace for scientists studying aquatic animal health, marine disease literature, and marine biodiversity. Every species match, occurrence coordinate, and paper citation comes from live public scientific APIs or the researcher's own uploaded data.

## Features

- **Identify**: Validate FASTA or raw DNA sequences (`A, C, G, T, N`, 30–10,000 bp) and submit async `blastn` jobs against NCBI `core_nt`, or query accepted marine taxa via WoRMS REST and GBIF Species Match.
- **Species Map**: Plot live georeferenced OBIS occurrence records on a Leaflet map with zoom-aware spatial clustering and total record counts.
- **Disease & Literature**: Query PubMed E-utilities with aquatic disease/pathogen terms, filter results, and optionally summarize retrieved titles/snippets via Gemini (`GEMINI_MODEL`, default `gemini-4-hydrogen`) with strict PMID citations.
- **Research Workspace**: Store samples, sequences, notes, tags, and linked papers in browser IndexedDB (structured cleanly for future Firebase sync). Export CSV, FASTA, or JSON, and import JSON backups.
- **Correlation Lab**: Upload or paste a CSV to compute Pearson `r`, `R²`, OLS trend line, and sample size `n` in-browser with Recharts, plus an optional Gemini plain-language statistical summary.
- **Otolith Explorer**: Interactive educational SVG simulation of fish otolith growth rings (explicitly labeled as educational simulation, not measured data).

## Setup & Environment Variables

```bash
npm install
cp .env.example .env
npm run dev
```

Required environment variable in `.env` (server-side only, never exposed to browser):

- `GEMINI_API_KEY`: Used exclusively by Express `/api/gemini/*` proxy routes.
- `GEMINI_MODEL`: Optional Gemini model override (defaults to `gemini-4-hydrogen`).
- `PORT`: Optional server port (defaults to `3000`).

Run unit tests:

```bash
npx --yes tsx --test src/utils/logic.test.ts
```

Build for production:

```bash
npm run build
```

## Primary Data Sources

- **NCBI BLAST URL API** (`core_nt` via server proxy `/api/blast/*`)
- **WoRMS REST API** (`marinespecies.org/rest` via `/api/taxonomy/identify`)
- **GBIF Species Match API** (`api.gbif.org/v1/species/match` fallback/enrichment)
- **OBIS API v3** (`api.obis.org/v3/occurrence` via `/api/obis/occurrences`)
- **PubMed E-utilities** (`esearch`, `esummary`, `efetch` short snippets via `/api/pubmed/search`)

## Limitations & Disclaimer

- Talassico is an early-stage exploratory workspace and **does not replace laboratory PCR, culture, histopathology, or veterinary confirmation**.
- Verify upstream dataset licences (such as OBIS dataset CC licences and WoRMS CC BY 4.0) before commercial redistribution.
- Marine biomedicine and compound discovery features are marked **Coming soon** on the Roadmap.
