import type {
  BlastHit,
  CorrelationStats,
  GeminiCorrelationResponse,
  GeminiSummaryResponse,
  ObisResponse,
  PubMedPaper,
  SpeciesIdentification,
} from '../types/research';

export class ApiError extends Error {
  rid?: string;
  ncbiUrl?: string;
  statusCode: number;

  constructor(message: string, statusCode: number, rid?: string, ncbiUrl?: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.rid = rid;
    this.ncbiUrl = ncbiUrl;
  }
}

async function readJson<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    rid?: string;
    ncbiUrl?: string;
  };
  if (!res.ok) {
    throw new ApiError(
      payload.error || `Request failed with status ${res.status}`,
      res.status,
      payload.rid,
      payload.ncbiUrl
    );
  }
  return payload;
}

export async function runServerBlastSearch(
  sequence: string,
  externalSignal?: AbortSignal
): Promise<{
  status: 'READY';
  rid: string;
  ncbiUrl: string;
  queryLength: number;
  hits: BlastHit[];
  elapsedSec: number;
}> {
  const controller = new AbortController();
  const timeoutTimer = window.setTimeout(() => controller.abort(), 125000);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort);

  try {
    const res = await fetch('/api/blast/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sequence }),
      signal: controller.signal,
    });
    return await readJson(res);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (externalSignal?.aborted) {
        throw new Error('BLAST search cancelled by user.');
      }
      throw new Error(
        'NCBI BLAST request timed out after 125 seconds while waiting on NCBI servers. Please retry when queue load is lighter.'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutTimer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function fetchGenBankFasta(accession: string): Promise<{
  accession: string;
  fasta: string;
}> {
  const res = await fetch(`/api/ncbi/fetch-fasta?accession=${encodeURIComponent(accession)}`);
  return readJson(res);
}

export async function suggestMarineTaxa(query: string): Promise<{
  suggestions: Array<{ scientificName: string; aphiaId: number; status: string }>;
}> {
  const res = await fetch(`/api/taxonomy/suggest?q=${encodeURIComponent(query)}`);
  return readJson(res);
}

export async function identifyTaxonByName(name: string): Promise<{
  found: boolean;
  identification?: SpeciesIdentification;
  message?: string;
}> {
  const res = await fetch(`/api/taxonomy/identify?name=${encodeURIComponent(name)}`);
  return readJson(res);
}

export async function fetchObisOccurrences(scientificName: string, limit = 200): Promise<ObisResponse> {
  const res = await fetch(
    `/api/obis/occurrences?scientificName=${encodeURIComponent(scientificName)}&limit=${limit}`
  );
  return readJson(res);
}

export async function searchPubMedDisease(params: {
  species: string;
  keywords?: string;
  yearFrom?: string;
}): Promise<{
  totalCount: number;
  papers: PubMedPaper[];
  query?: string;
}> {
  const qs = new URLSearchParams({ species: params.species });
  if (params.keywords) qs.set('keywords', params.keywords);
  if (params.yearFrom) qs.set('yearFrom', params.yearFrom);
  const res = await fetch(`/api/pubmed/search?${qs.toString()}`);
  return readJson(res);
}

export async function summarizePubMedPapers(
  speciesName: string,
  papers: PubMedPaper[]
): Promise<GeminiSummaryResponse> {
  const res = await fetch('/api/gemini/summarize-papers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ speciesName, papers }),
  });
  return readJson(res);
}

export async function explainCorrelationStats(
  stats: CorrelationStats
): Promise<GeminiCorrelationResponse> {
  const res = await fetch('/api/gemini/explain-correlation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stats }),
  });
  return readJson(res);
}
