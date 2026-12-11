import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { parseFastaOrSequence } from './src/utils/sequence.ts';
import { parseBlastXml } from './src/utils/blastParser.ts';
import {
  defaultSleep,
  fetchWithRetry,
  isNcbiBusyResponse,
  parseNcbiRidAndRtoe,
  parseNcbiSearchInfoStatus,
} from './src/utils/blastServerHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const NCBI_TOOL = 'Talassico';
const NCBI_EMAIL = 'parimigayatri5@gmail.com';
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
const BLAST_TOTAL_POLL_WINDOW_MS = 115000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 15000): Promise<Response> {
  return fetchWithRetry(url, init, {
    timeoutMs,
    maxRetries: 1,
    baseDelayMs: 800,
  });
}

async function submitNcbiBlastPut(fastaQuery: string): Promise<{ rid: string; rtoe: number }> {
  const body = new URLSearchParams({
    CMD: 'Put',
    PROGRAM: 'blastn',
    DATABASE: 'core_nt',
    MEGABLAST: 'on',
    HITLIST_SIZE: '10',
    FORMAT_TYPE: 'XML',
    TOOL: NCBI_TOOL,
    EMAIL: NCBI_EMAIL,
    QUERY: fastaQuery,
  });

  const ncbiRes = await fetchWithRetry(
    'https://blast.ncbi.nlm.nih.gov/blast/Blast.cgi',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    },
    { timeoutMs: 20000, maxRetries: 3, baseDelayMs: 1200 }
  );

  const text = await ncbiRes.text();
  if (!ncbiRes.ok || isNcbiBusyResponse(ncbiRes.status, text)) {
    const err = new Error(
      'NCBI BLAST servers are currently busy or rate-limiting requests. Please wait a minute and retry — no placeholder results were substituted.'
    );
    (err as Error & { statusCode?: number }).statusCode = ncbiRes.status === 429 ? 429 : 503;
    throw err;
  }

  const { rid, rtoeSec } = parseNcbiRidAndRtoe(text);
  if (!rid) {
    const err = new Error(
      'NCBI BLAST did not issue a Request ID (RID). The queue may be temporarily overloaded; please retry shortly.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  return { rid, rtoe: rtoeSec };
}

async function pollNcbiStatusOnce(rid: string): Promise<'WAITING' | 'READY' | 'FAILED' | 'UNKNOWN'> {
  const infoUrl = `https://blast.ncbi.nlm.nih.gov/blast/Blast.cgi?CMD=Get&FORMAT_OBJECT=SearchInfo&RID=${encodeURIComponent(rid)}`;
  const infoRes = await fetchWithRetry(infoUrl, {}, { timeoutMs: 15000, maxRetries: 2, baseDelayMs: 1200 });
  const infoText = await infoRes.text();

  if (!infoRes.ok || isNcbiBusyResponse(infoRes.status, infoText)) {
    const err = new Error(
      'NCBI BLAST status endpoint is temporarily busy. Please retry shortly.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  return parseNcbiSearchInfoStatus(infoText);
}

async function fetchAndParseNcbiXml(rid: string) {
  const xmlUrl = `https://blast.ncbi.nlm.nih.gov/blast/Blast.cgi?CMD=Get&FORMAT_TYPE=XML&RID=${encodeURIComponent(rid)}`;
  const xmlRes = await fetchWithRetry(xmlUrl, {}, { timeoutMs: 25000, maxRetries: 2, baseDelayMs: 1500 });
  const xml = await xmlRes.text();

  if (!xmlRes.ok || isNcbiBusyResponse(xmlRes.status, xml)) {
    const err = new Error(
      `NCBI BLAST returned HTTP ${xmlRes.status} while downloading XML results for RID ${rid}.`
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  return parseBlastXml(xml);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  const geminiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 25,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: 'Too many AI summary requests from this IP. Please wait a few minutes and try again.',
    },
  });

  const blastSubmitLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: 'Too many NCBI BLAST submissions from this IP. Please wait a few minutes before retrying.',
    },
  });

  const blastPollLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 180,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: 'Too many NCBI BLAST status requests from this IP. Please slow down polling.',
    },
  });

  const registryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: 'Too many API requests from this IP. Please wait a moment and try again.',
    },
  });

  app.use('/api/gemini', geminiLimiter);
  app.use(['/api/blast/search', '/api/blast/submit'], blastSubmitLimiter);
  app.use(['/api/blast/status', '/api/blast/results', '/api/ncbi/fetch-fasta'], blastPollLimiter);
  app.use(['/api/taxonomy', '/api/obis', '/api/pubmed'], registryLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Talassico', geminiModel: GEMINI_MODEL });
  });

  // 1A. Unified Server-Side NCBI BLAST Search (submit -> poll RID with backoff -> parse XML hits)
  app.post('/api/blast/search', async (req, res) => {
    let clientClosed = false;
    req.on('close', () => {
      if (!res.writableEnded) clientClosed = true;
    });

    try {
      const rawSequence = typeof req.body?.sequence === 'string' ? req.body.sequence : '';
      const validation = parseFastaOrSequence(rawSequence);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error ?? 'Invalid nucleotide sequence.' });
      }

      const fastaQuery = `>${validation.header || 'Talassico_Query'}\n${validation.sequence}`;
      const { rid, rtoe } = await submitNcbiBlastPut(fastaQuery);
      const ncbiUrl = `https://blast.ncbi.nlm.nih.gov/Blast.cgi?CMD=Get&RID=${encodeURIComponent(rid)}`;

      const startedAt = Date.now();
      // Respect NCBI's estimated RTOE initially (clamped to 4s..8s), then poll every 5s..8s
      let waitMs = Math.min(8000, Math.max(4000, rtoe * 500));
      let attempt = 0;

      while (Date.now() - startedAt < BLAST_TOTAL_POLL_WINDOW_MS) {
        if (clientClosed) {
          return;
        }
        await defaultSleep(waitMs);
        if (clientClosed) {
          return;
        }

        const status = await pollNcbiStatusOnce(rid);
        if (status === 'READY') {
          const parsed = await fetchAndParseNcbiXml(rid);
          return res.json({
            status: 'READY',
            rid,
            ncbiUrl,
            queryLength: parsed.queryLength || validation.length,
            hits: parsed.hits,
            elapsedSec: Math.round((Date.now() - startedAt) / 1000),
          });
        }

        if (status === 'FAILED') {
          return res.status(502).json({
            rid,
            ncbiUrl,
            error: `NCBI BLAST search failed on the upstream server for RID ${rid}.`,
          });
        }

        if (status === 'UNKNOWN') {
          return res.status(503).json({
            rid,
            ncbiUrl,
            error: `NCBI BLAST job ${rid} expired or returned UNKNOWN status while NCBI was busy. Please retry.`,
          });
        }

        attempt++;
        waitMs = Math.min(8000, 4500 + attempt * 500);
      }

      return res.status(504).json({
        rid,
        ncbiUrl,
        error: `NCBI BLAST is busy and job ${rid} did not finish within ${Math.round(BLAST_TOTAL_POLL_WINDOW_MS / 1000)}s. You can inspect RID ${rid} directly on NCBI or retry shortly.`,
      });
    } catch (err) {
      const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 500;
      const message = err instanceof Error ? err.message : 'Failed to complete NCBI BLAST search.';
      if (!res.headersSent) {
        return res.status(statusCode).json({ error: message });
      }
    }
  });

  // 1B. Legacy granular NCBI BLAST Submit & Poll endpoints (kept resilient with retry/backoff)
  app.post('/api/blast/submit', async (req, res) => {
    try {
      const rawSequence = typeof req.body?.sequence === 'string' ? req.body.sequence : '';
      const validation = parseFastaOrSequence(rawSequence);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error ?? 'Invalid nucleotide sequence.' });
      }

      const fastaQuery = `>${validation.header || 'Talassico_Query'}\n${validation.sequence}`;
      const { rid, rtoe } = await submitNcbiBlastPut(fastaQuery);
      return res.json({
        rid,
        rtoe,
        queryLength: validation.length,
      });
    } catch (err) {
      const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 500;
      const message = err instanceof Error ? err.message : 'Failed to submit BLAST job.';
      return res.status(statusCode).json({ error: message });
    }
  });

  app.get('/api/blast/status', async (req, res) => {
    try {
      const rid = typeof req.query.rid === 'string' ? req.query.rid.trim() : '';
      if (!rid || !/^[A-Z0-9-]+$/i.test(rid)) {
        return res.status(400).json({ error: 'Invalid or missing BLAST Request ID (rid).' });
      }

      const status = await pollNcbiStatusOnce(rid);
      if (status === 'WAITING') {
        return res.json({ status: 'WAITING', rid });
      }

      if (status !== 'READY') {
        return res.json({
          status,
          rid,
          error:
            status === 'FAILED'
              ? 'NCBI BLAST search failed on the upstream server.'
              : 'NCBI BLAST job expired or was not found.',
        });
      }

      const parsed = await fetchAndParseNcbiXml(rid);
      return res.json({
        status: 'READY',
        rid,
        ...parsed,
      });
    } catch (err) {
      const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 500;
      const message = err instanceof Error ? err.message : 'Error polling NCBI BLAST status.';
      return res.status(statusCode).json({ error: message });
    }
  });

  // 2. Live NCBI GenBank FASTA Fetch (for fetching real reference nucleotide records by accession)
  app.get('/api/ncbi/fetch-fasta', async (req, res) => {
    try {
      const accession = typeof req.query.accession === 'string' ? req.query.accession.trim() : '';
      if (!accession || !/^[A-Za-z0-9_.]{4,24}$/.test(accession)) {
        return res.status(400).json({
          error: 'Enter a valid GenBank/RefSeq nucleotide accession (e.g. alphanumeric accession ID).',
        });
      }

      const url = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=${encodeURIComponent(accession)}&rettype=fasta&retmode=text&tool=${NCBI_TOOL}&email=${encodeURIComponent(NCBI_EMAIL)}`;
      const ncbiRes = await fetchWithRetry(url, {}, { timeoutMs: 15000, maxRetries: 2, baseDelayMs: 1000 });
      const text = await ncbiRes.text();

      if (!ncbiRes.ok || isNcbiBusyResponse(ncbiRes.status, text)) {
        return res.status(503).json({
          error: 'NCBI Entrez is currently busy or unavailable. Please retry in a moment.',
        });
      }

      if (!text.trim().startsWith('>')) {
        return res.status(404).json({
          error: `No nucleotide FASTA record found on GenBank for accession "${accession}".`,
        });
      }

      return res.json({ accession, fasta: text.trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch GenBank FASTA.';
      return res.status(500).json({ error: message });
    }
  });

  // 3A. Live WoRMS Marine Taxon Suggestions (autocomplete from real API, zero hardcoded lists)
  app.get('/api/taxonomy/suggest', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 3) {
        return res.json({ suggestions: [] });
      }
      const url = `https://www.marinespecies.org/rest/AphiaRecordsByName/${encodeURIComponent(q)}?like=true&marine_only=true`;
      const wRes = await fetchWithTimeout(url, {}, 8000);
      if (!wRes.ok || wRes.status === 204) {
        return res.json({ suggestions: [] });
      }
      const data = (await wRes.json()) as Array<Record<string, unknown>>;
      const seen = new Set<string>();
      const suggestions: Array<{ scientificName: string; aphiaId: number; status: string }> = [];
      for (const rec of data) {
        const name = String(rec.valid_name ?? rec.scientificname ?? '').trim();
        const aphiaId = Number(rec.valid_AphiaID ?? rec.AphiaID ?? 0);
        if (name && !seen.has(name)) {
          seen.add(name);
          suggestions.push({
            scientificName: name,
            aphiaId,
            status: String(rec.status ?? 'accepted'),
          });
        }
        if (suggestions.length >= 6) break;
      }
      return res.json({ suggestions });
    } catch {
      return res.json({ suggestions: [] });
    }
  });

  // 3B. Taxonomy Identification (WoRMS primary + GBIF fallback/enrichment)
  app.get('/api/taxonomy/identify', async (req, res) => {
    try {
      const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
      if (!name || name.length < 2) {
        return res.status(400).json({ error: 'Please enter a species name (at least 2 characters).' });
      }

      let wormsRecord: Record<string, unknown> | null = null;
      let wormsError: string | null = null;

      try {
        const exactUrl = `https://www.marinespecies.org/rest/AphiaRecordsByName/${encodeURIComponent(name)}?like=false&marine_only=false`;
        let wRes = await fetchWithTimeout(exactUrl, {}, 10000);
        if (wRes.status === 204 || !wRes.ok) {
          const fuzzyUrl = `https://www.marinespecies.org/rest/AphiaRecordsByName/${encodeURIComponent(name)}?like=true&marine_only=false`;
          wRes = await fetchWithTimeout(fuzzyUrl, {}, 10000);
        }
        if (wRes.ok && wRes.status !== 204) {
          const data = (await wRes.json()) as Array<Record<string, unknown>>;
          if (Array.isArray(data) && data.length > 0) {
            wormsRecord =
              data.find((r) => r.status === 'accepted') ??
              data[0];

            // Resolve valid accepted Aphia record if synonym
            if (wormsRecord && wormsRecord.valid_AphiaID && wormsRecord.valid_AphiaID !== wormsRecord.AphiaID) {
              const validRes = await fetchWithTimeout(
                `https://www.marinespecies.org/rest/AphiaRecordByAphiaID/${wormsRecord.valid_AphiaID}`,
                {},
                8000
              );
              if (validRes.ok) {
                wormsRecord = (await validRes.json()) as Record<string, unknown>;
              }
            }
          }
        }
      } catch (e) {
        wormsError = e instanceof Error ? e.message : 'WoRMS request failed';
      }

      // Query GBIF species match in parallel or fallback
      let gbifRecord: Record<string, unknown> | null = null;
      try {
        const gbifUrl = `https://api.gbif.org/v1/species/match?name=${encodeURIComponent(name)}&verbose=true`;
        const gRes = await fetchWithTimeout(gbifUrl, {}, 10000);
        if (gRes.ok) {
          const gData = (await gRes.json()) as Record<string, unknown>;
          if (gData.matchType && gData.matchType !== 'NONE' && gData.scientificName) {
            gbifRecord = gData;
          }
        }
      } catch {
        // Non-fatal if WoRMS succeeded
      }

      if (!wormsRecord && !gbifRecord) {
        return res.json({
          found: false,
          query: name,
          wormsError,
          message: `No matching taxon found in WoRMS or GBIF for "${name}". Check spelling or try a genus/binomial name.`,
        });
      }

      const aphiaId = wormsRecord?.AphiaID ? Number(wormsRecord.AphiaID) : undefined;
      const taxonomyTree: Array<{ rank: string; name: string }> = [];

      if (aphiaId) {
        try {
          const classRes = await fetchWithTimeout(
            `https://www.marinespecies.org/rest/AphiaClassificationByAphiaID/${aphiaId}`,
            {},
            8000
          );
          if (classRes.ok) {
            let node = (await classRes.json()) as {
              rank?: string;
              scientificname?: string;
              child?: unknown;
            } | null;
            while (node && node.scientificname) {
              if (node.rank && node.rank !== 'Biota') {
                taxonomyTree.push({ rank: node.rank, name: node.scientificname });
              }
              node = (node.child as typeof node) ?? null;
            }
          }
        } catch {
          // Fallback to flat fields below
        }
      }

      if (taxonomyTree.length === 0) {
        const src = wormsRecord ?? gbifRecord!;
        const ranks: Array<[string, string]> = [
          ['Kingdom', String(src.kingdom ?? '')],
          ['Phylum', String(src.phylum ?? '')],
          ['Class', String(src.class ?? '')],
          ['Order', String(src.order ?? '')],
          ['Family', String(src.family ?? '')],
          ['Genus', String(src.genus ?? '')],
          ['Species', String(src.scientificname ?? src.species ?? src.canonicalName ?? '')],
        ];
        for (const [rank, val] of ranks) {
          if (val && val !== 'undefined' && val !== 'null') {
            taxonomyTree.push({ rank, name: val });
          }
        }
      }

      let commonName: string | undefined;
      if (aphiaId) {
        try {
          const vernRes = await fetchWithTimeout(
            `https://www.marinespecies.org/rest/AphiaVernacularsByAphiaID/${aphiaId}`,
            {},
            6000
          );
          if (vernRes.ok && vernRes.status !== 204) {
            const verns = (await vernRes.json()) as Array<{ vernacular?: string; language_code?: string }>;
            const eng = verns.find((v) => v.language_code === 'eng') ?? verns[0];
            if (eng?.vernacular) commonName = eng.vernacular;
          }
        } catch {
          // Optional vernaculars
        }
      }

      const scientificName = String(
        wormsRecord?.valid_name ??
          wormsRecord?.scientificname ??
          gbifRecord?.canonicalName ??
          gbifRecord?.scientificName ??
          name
      );

      const matchSource =
        wormsRecord && gbifRecord ? 'WoRMS + GBIF' : wormsRecord ? 'WoRMS' : 'GBIF';

      return res.json({
        found: true,
        identification: {
          scientificName,
          authority: wormsRecord?.authority ? String(wormsRecord.authority) : undefined,
          commonName,
          aphiaId,
          wormsUrl: aphiaId ? `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${aphiaId}` : undefined,
          gbifKey: gbifRecord?.usageKey ? Number(gbifRecord.usageKey) : undefined,
          gbifUrl: gbifRecord?.usageKey ? `https://www.gbif.org/species/${gbifRecord.usageKey}` : undefined,
          matchSource,
          status: wormsRecord?.status
            ? String(wormsRecord.status)
            : gbifRecord?.status
              ? String(gbifRecord.status).toLowerCase()
              : undefined,
          isMarine: wormsRecord ? wormsRecord.isMarine === 1 : undefined,
          isBrackish: wormsRecord ? wormsRecord.isBrackish === 1 : undefined,
          isFreshwater: wormsRecord ? wormsRecord.isFreshwater === 1 : undefined,
          taxonomyTree,
          retrievedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Taxonomy identification failed.';
      return res.status(500).json({ error: message });
    }
  });

  // 4. OBIS Occurrence Records
  app.get('/api/obis/occurrences', async (req, res) => {
    try {
      const scientificName =
        typeof req.query.scientificName === 'string' ? req.query.scientificName.trim() : '';
      if (!scientificName) {
        return res.status(400).json({ error: 'scientificName query parameter is required.' });
      }
      const limit = Math.min(300, Math.max(10, Number(req.query.limit) || 200));

      const obisUrl = `https://api.obis.org/v3/occurrence?scientificname=${encodeURIComponent(scientificName)}&size=${limit}`;
      const obisRes = await fetchWithTimeout(obisUrl, {}, 15000);
      if (!obisRes.ok) {
        return res.status(502).json({ error: `OBIS API returned HTTP ${obisRes.status}.` });
      }

      const data = (await obisRes.json()) as {
        total?: number;
        results?: Array<Record<string, unknown>>;
      };

      const records = (data.results ?? [])
        .filter(
          (r) =>
            typeof r.decimalLatitude === 'number' &&
            typeof r.decimalLongitude === 'number' &&
            Number.isFinite(r.decimalLatitude) &&
            Number.isFinite(r.decimalLongitude)
        )
        .map((r, idx) => ({
          id: String(r.id ?? `${idx}-${r.decimalLatitude}-${r.decimalLongitude}`),
          decimalLatitude: Number(r.decimalLatitude),
          decimalLongitude: Number(r.decimalLongitude),
          eventDate: r.eventDate ? String(r.eventDate).slice(0, 10) : undefined,
          depth: typeof r.depth === 'number' ? r.depth : undefined,
          locality: r.locality ? String(r.locality) : r.country ? String(r.country) : undefined,
          datasetName: r.datasetName ? String(r.datasetName) : undefined,
          basisOfRecord: r.basisOfRecord ? String(r.basisOfRecord) : undefined,
          scientificName: String(r.scientificName ?? scientificName),
        }));

      return res.json({
        totalCount: typeof data.total === 'number' ? data.total : records.length,
        records,
        sourceUrl: `https://obis.org/taxon/${encodeURIComponent(scientificName)}`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch OBIS occurrences.';
      return res.status(500).json({ error: message });
    }
  });

  // 5. PubMed Disease & Pathogen Literature Search (esearch + esummary + short snippet)
  app.get('/api/pubmed/search', async (req, res) => {
    try {
      const species = typeof req.query.species === 'string' ? req.query.species.trim() : '';
      const keywords = typeof req.query.keywords === 'string' ? req.query.keywords.trim() : '';
      const yearFrom = typeof req.query.yearFrom === 'string' ? req.query.yearFrom.trim() : '';
      if (!species) {
        return res.status(400).json({ error: 'species query parameter is required.' });
      }

      const diseaseClause =
        '(disease[Title/Abstract] OR pathogen[Title/Abstract] OR parasite[Title/Abstract] OR infection[Title/Abstract] OR mortality[Title/Abstract] OR vibrio[Title/Abstract] OR virus[Title/Abstract])';
      const keywordClause = keywords ? ` AND (${keywords}[Title/Abstract])` : '';
      const term = `"${species}"[Title/Abstract] AND ${diseaseClause}${keywordClause}`;

      const searchParams = new URLSearchParams({
        db: 'pubmed',
        retmode: 'json',
        sort: 'relevance',
        retmax: '15',
        term,
        tool: NCBI_TOOL,
        email: NCBI_EMAIL,
      });

      if (yearFrom && /^\d{4}$/.test(yearFrom)) {
        searchParams.set('datetype', 'pdat');
        searchParams.set('mindate', `${yearFrom}/01/01`);
        searchParams.set('maxdate', '2026/12/31');
      }

      const esearchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${searchParams.toString()}`;
      const esearchRes = await fetchWithTimeout(esearchUrl, {}, 12000);
      if (!esearchRes.ok) {
        return res.status(502).json({ error: `PubMed esearch returned HTTP ${esearchRes.status}.` });
      }
      const esearchJson = (await esearchRes.json()) as {
        esearchresult?: { count?: string; idlist?: string[] };
      };
      const ids = esearchJson.esearchresult?.idlist ?? [];
      const totalCount = Number.parseInt(esearchJson.esearchresult?.count ?? '0', 10) || 0;

      if (ids.length === 0) {
        return res.json({ totalCount: 0, papers: [], query: term });
      }

      const summaryParams = new URLSearchParams({
        db: 'pubmed',
        retmode: 'json',
        id: ids.join(','),
        tool: NCBI_TOOL,
        email: NCBI_EMAIL,
      });
      const esummaryRes = await fetchWithTimeout(
        `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?${summaryParams.toString()}`,
        {},
        12000
      );
      if (!esummaryRes.ok) {
        return res.status(502).json({ error: `PubMed esummary returned HTTP ${esummaryRes.status}.` });
      }
      const esummaryJson = (await esummaryRes.json()) as {
        result?: Record<string, Record<string, unknown>>;
      };

      // Fetch brief XML abstract excerpts (<= 260 chars snippet only, never full abstracts)
      const snippetMap = new Map<string, string>();
      try {
        const efetchParams = new URLSearchParams({
          db: 'pubmed',
          retmode: 'xml',
          id: ids.slice(0, 10).join(','),
          tool: NCBI_TOOL,
          email: NCBI_EMAIL,
        });
        const efetchRes = await fetchWithTimeout(
          `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?${efetchParams.toString()}`,
          {},
          12000
        );
        if (efetchRes.ok) {
          const xml = await efetchRes.text();
          const articles = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/gi) ?? [];
          for (const art of articles) {
            const pmidM = art.match(/<PMID[^>]*>(\d+)<\/PMID>/i);
            const absMatches = art.match(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/gi) ?? [];
            if (pmidM && absMatches.length > 0) {
              const joined = absMatches
                .map((m) => m.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
                .join(' ');
              const clean = joined.slice(0, 260).trim();
              snippetMap.set(pmidM[1], joined.length > 260 ? `${clean}...` : clean);
            }
          }
        }
      } catch {
        // Snippets are optional enrichment; esummary still succeeds
      }

      const papers = ids
        .map((pmid) => {
          const rec = esummaryJson.result?.[pmid];
          if (!rec) return null;
          const authorsRaw = Array.isArray(rec.authors)
            ? (rec.authors as Array<{ name?: string }>).map((a) => a.name ?? '').filter(Boolean)
            : [];
          const pubDate = String(rec.pubdate ?? '');
          const yearMatch = pubDate.match(/\d{4}/);
          return {
            pmid,
            title: String(rec.title ?? 'Untitled PubMed record').replace(/\.$/, ''),
            authors: authorsRaw.slice(0, 4),
            journal: String(rec.source ?? rec.fulljournalname ?? 'Unknown journal'),
            year: yearMatch ? yearMatch[0] : 'n.d.',
            pubDate,
            url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
            snippet: snippetMap.get(pmid),
          };
        })
        .filter((p): p is NonNullable<typeof p> => p !== null);

      return res.json({
        totalCount,
        papers,
        query: term,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PubMed search failed.';
      return res.status(500).json({ error: message });
    }
  });

  // 6. Gemini Grounded Literature Summary
  app.post('/api/gemini/summarize-papers', async (req, res) => {
    try {
      const speciesName = typeof req.body?.speciesName === 'string' ? req.body.speciesName.trim() : '';
      const papers = Array.isArray(req.body?.papers) ? req.body.papers : [];

      if (papers.length === 0) {
        return res.status(400).json({
          error: 'At least one retrieved PubMed paper is required before summarizing.',
        });
      }

      const rawList = papers as Array<Record<string, unknown>>;
      const safePapers = rawList.slice(0, 12).map((p) => ({
        pmid: String(p.pmid ?? ''),
        title: String(p.title ?? ''),
        journal: String(p.journal ?? ''),
        year: String(p.year ?? ''),
        url: String(p.url ?? `https://pubmed.ncbi.nlm.nih.gov/${String(p.pmid ?? '')}/`),
        snippet: p.snippet ? String(p.snippet) : 'No abstract snippet retrieved.',
      }));

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: JSON.stringify({ speciesName, retrievedPapers: safePapers }),
        config: {
          systemInstruction:
            'You are a careful marine pathology research assistant. Summarize ONLY the facts explicitly stated in the provided retrievedPapers titles and snippets. ' +
            'Do NOT use outside knowledge, invent pathogen mechanisms, invent geographic locations, or extrapolate beyond the provided snippets. ' +
            'Every finding must cite the exact PMID(s) from retrievedPapers. If specific details (such as treatments, mortality rates, or diagnostics) are absent from the retrieved snippets, explicitly state "not found in the retrieved sources".',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Concise 2-4 sentence synthesis strictly grounded in the retrieved paper titles and snippets, citing PMIDs.',
              },
              keyFindings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    finding: { type: Type.STRING },
                    pmids: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              gaps: {
                type: Type.STRING,
                description: 'State clearly what details were not found in the retrieved sources.',
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        summary?: string;
        keyFindings?: Array<{ finding: string; pmids: string[] }>;
        gaps?: string;
      };

      return res.json({
        summary: parsed.summary || 'Not found in the retrieved sources.',
        keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings : [],
        gaps: parsed.gaps || 'Full experimental methods and quantitative outcomes were not found in the retrieved sources.',
        sourcesUsed: safePapers.map((p) => ({
          pmid: p.pmid,
          title: p.title,
          url: p.url,
        })),
        disclaimer: 'AI-generated summary. Verify against primary sources.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI literature summary.';
      return res.status(500).json({ error: message });
    }
  });

  // 7. Gemini Grounded Correlation Explanation
  app.post('/api/gemini/explain-correlation', async (req, res) => {
    try {
      const stats = req.body?.stats as Record<string, unknown> | undefined;
      if (!stats || typeof stats.pearsonR !== 'number' || typeof stats.n !== 'number') {
        return res.status(400).json({ error: 'Computed correlation statistics are required.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: JSON.stringify({
          xVariable: stats.xLabel,
          yVariable: stats.yLabel,
          sampleCountN: stats.n,
          pearsonR: stats.pearsonR,
          rSquared: stats.rSquared,
          slope: stats.slope,
          intercept: stats.intercept,
          xRange: [stats.minX, stats.maxX],
          yRange: [stats.minY, stats.maxY],
          pApprox: stats.pApprox,
        }),
        config: {
          systemInstruction:
            'You are a statistical assistant for marine researchers. Explain ONLY the provided computed correlation metrics in plain scientific language. ' +
            'Do NOT invent biological mechanisms, external environmental factors, or data points not present in the input. ' +
            'If asked why the relationship exists, state that the cause is "not found in the retrieved sources" and remind the user that correlation does not imply causation.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: { type: Type.STRING },
              caveat: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        explanation?: string;
        caveat?: string;
      };

      return res.json({
        explanation: parsed.explanation || 'Unable to generate explanation from provided statistics.',
        caveat:
          parsed.caveat ||
          'Correlation does not imply causation. Underlying confounding factors are not found in the retrieved sources.',
        disclaimer: 'AI-generated summary. Verify against primary sources.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to explain correlation.';
      return res.status(500).json({ error: message });
    }
  });

  // Mount Vite in dev, or serve static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed) return next();
        const startMarker = 'const transport = normalizeModuleRunnerTransport(';
        const endMarker = 'let willUnload = false;';
        const startIdx = transformed.code.indexOf(startMarker);
        const endIdx = startIdx >= 0 ? transformed.code.indexOf(endMarker, startIdx) : -1;
        const noopTransport =
          'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, async send() {} });\n';
        let patched =
          startIdx >= 0 && endIdx > startIdx
            ? `${transformed.code.slice(0, startIdx)}${noopTransport}${transformed.code.slice(endIdx)}`
            : transformed.code.replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR disabled */'
              );
        patched = patched.replace(
          'setupForwardConsoleHandler(transport, forwardConsole);',
          '/* HMR disabled */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        if (transformed.etag) {
          res.setHeader('ETag', transformed.etag);
        }
        return res.send(patched);
      } catch {
        return next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Talassico server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Talassico server:', err);
  process.exit(1);
});
