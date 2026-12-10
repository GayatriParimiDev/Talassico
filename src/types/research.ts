export type DataSourceOrigin = 'NCBI BLAST' | 'WoRMS' | 'GBIF' | 'OBIS' | 'PubMed';

export interface BlastHit {
  hitNum: number;
  accession: string;
  genbankUrl: string;
  definition: string;
  organism: string;
  hitLength: number;
  identity: number;
  alignLength: number;
  identityPct: number;
  coveragePct: number;
  evalue: number;
  bitScore: number;
}

export interface TaxonomyNode {
  rank: string;
  name: string;
}

export interface SpeciesIdentification {
  scientificName: string;
  authority?: string;
  commonName?: string;
  aphiaId?: number;
  wormsUrl?: string;
  gbifKey?: number;
  gbifUrl?: string;
  matchSource: 'WoRMS' | 'GBIF' | 'WoRMS + GBIF';
  status?: string;
  isMarine?: boolean;
  isBrackish?: boolean;
  isFreshwater?: boolean;
  taxonomyTree: TaxonomyNode[];
  synonyms?: string[];
  blastHits?: BlastHit[];
  queryLength?: number;
  sequencePreview?: string;
  retrievedAt: string;
}

export interface ObisOccurrence {
  id: string;
  decimalLatitude: number;
  decimalLongitude: number;
  eventDate?: string;
  depth?: number;
  locality?: string;
  datasetName?: string;
  basisOfRecord?: string;
  scientificName: string;
}

export interface ObisResponse {
  totalCount: number;
  records: ObisOccurrence[];
  sourceUrl: string;
}

export interface PubMedPaper {
  pmid: string;
  title: string;
  authors: string[];
  journal: string;
  year: string;
  pubDate: string;
  url: string;
  snippet?: string;
}

export interface GeminiSummaryResponse {
  summary: string;
  keyFindings: Array<{
    finding: string;
    pmids: string[];
  }>;
  gaps: string;
  sourcesUsed: Array<{
    pmid: string;
    title: string;
    url: string;
  }>;
  disclaimer: string;
}

export interface SavedSample {
  id: string;
  name: string;
  sequence: string;
  sequenceHeader?: string;
  identifiedSpecies: string;
  aphiaId?: number;
  gbifKey?: number;
  accession?: string;
  notes: string;
  tags: string[];
  date: string;
  updatedAt: string;
  linkedPapers: PubMedPaper[];
  teamId?: string;
  ownerId?: string;
  updatedBy?: string;
  syncVersion?: number;
  syncStatus?: 'local-only' | 'pending-push' | 'synced' | 'conflict';
}

export interface CorrelationPoint {
  x: number;
  y: number;
  rowIndex: number;
}

export interface CorrelationStats {
  xLabel: string;
  yLabel: string;
  n: number;
  pearsonR: number;
  rSquared: number;
  slope: number;
  intercept: number;
  meanX: number;
  meanY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  pApprox: number | null;
  points: CorrelationPoint[];
  trendLine: Array<{ x: number; y: number }>;
}

export interface GeminiCorrelationResponse {
  explanation: string;
  caveat: string;
  disclaimer: string;
}
