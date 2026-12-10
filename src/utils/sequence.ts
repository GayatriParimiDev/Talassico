export interface SequenceValidationResult {
  valid: boolean;
  header: string;
  sequence: string;
  length: number;
  gcPercent: number;
  baseCounts: {
    A: number;
    C: number;
    G: number;
    T: number;
    N: number;
  };
  invalidCharacters: string[];
  error?: string;
}

export interface PrimerReference {
  id: string;
  name: string;
  targetMarker: string;
  sequence: string;
  category: 'barcoding-primer' | 'sequencing-adapter' | 'vector-primer';
}

export interface PrimerMatch {
  id: string;
  name: string;
  targetMarker: string;
  category: PrimerReference['category'];
  orientation: 'forward' | 'reverse-complement';
  start: number; // 1-based inclusive
  end: number; // 1-based inclusive
  length: number;
  matchedBases: string;
  mismatchCount: number;
  positionType: '5-prime' | '3-prime' | 'internal';
}

export type GcStatus =
  | 'optimal'
  | 'moderate-low'
  | 'moderate-high'
  | 'extreme-low'
  | 'extreme-high';

export type AmbiguityStatus = 'clean' | 'moderate' | 'excessive';

export type OverallSequenceQuality = 'Good' | 'Review Recommended' | 'Low Quality';

export interface SequenceQualityReport {
  gcPercent: number;
  gcStatus: GcStatus;
  gcSummary: string;
  nCount: number;
  nPercent: number;
  nStatus: AmbiguityStatus;
  primerMatches: PrimerMatch[];
  trimmableMatchCount: number;
  overallQuality: OverallSequenceQuality;
  advisories: string[];
}

export const MIN_SEQUENCE_LENGTH = 30;
export const MAX_SEQUENCE_LENGTH = 10000;

/**
 * Curated marine eDNA / barcoding primers and common NGS/Sanger adapters.
 * IUPAC ambiguity codes are supported during contamination scanning.
 */
export const MARINE_PRIMER_DICTIONARY: PrimerReference[] = [
  {
    id: 'coi-lco1490',
    name: 'Folmer LCO1490',
    targetMarker: 'Metazoan COI (5′)',
    sequence: 'GGTCAACAAATCATAAAGATATTGG',
    category: 'barcoding-primer',
  },
  {
    id: 'coi-hco2198',
    name: 'Folmer HCO2198',
    targetMarker: 'Metazoan COI (3′)',
    sequence: 'TAAACTTCAGGGTGACCAAAAAATCA',
    category: 'barcoding-primer',
  },
  {
    id: 'coi-mlcoiintf',
    name: 'Leray mlCOIintF',
    targetMarker: 'Marine COI metabarcode',
    sequence: 'GGWACWGGWTGAACWGTWTAYCCYCC',
    category: 'barcoding-primer',
  },
  {
    id: 'coi-jghco2198',
    name: 'Leray-XT jgHCO2198',
    targetMarker: 'Marine COI metabarcode',
    sequence: 'TANACYTCNGGRTGNCCRAARAAYCA',
    category: 'barcoding-primer',
  },
  {
    id: '16s-27f',
    name: 'Universal 27F',
    targetMarker: 'Bacterial 16S rRNA',
    sequence: 'AGAGTTTGATCMTGGCTCAG',
    category: 'barcoding-primer',
  },
  {
    id: '16s-1492r',
    name: 'Universal 1492R',
    targetMarker: 'Bacterial 16S rRNA',
    sequence: 'TACGGYTACCTTGTTACGACTT',
    category: 'barcoding-primer',
  },
  {
    id: '16s-515f',
    name: 'EMP 515F (Parada)',
    targetMarker: '16S V4 region',
    sequence: 'GTGYCAGCMGCCGCGGTAA',
    category: 'barcoding-primer',
  },
  {
    id: '16s-806r',
    name: 'EMP 806R (Apprill)',
    targetMarker: '16S V4 region',
    sequence: 'GGACTACNVGGGTWTCTAAT',
    category: 'barcoding-primer',
  },
  {
    id: '18s-1389f',
    name: '18S V9 1389F',
    targetMarker: 'Eukaryotic 18S V9',
    sequence: 'TTGTACACACCGCCC',
    category: 'barcoding-primer',
  },
  {
    id: '18s-1510r',
    name: '18S V9 1510R',
    targetMarker: 'Eukaryotic 18S V9',
    sequence: 'CCTTCYGCAGGTTCACCTAC',
    category: 'barcoding-primer',
  },
  {
    id: 'illumina-truseq-univ',
    name: 'Illumina TruSeq Adapter',
    targetMarker: 'NGS Library Adapter',
    sequence: 'AATGATACGGCGACCACCGAGA',
    category: 'sequencing-adapter',
  },
  {
    id: 'illumina-truseq-r1',
    name: 'Illumina Read 1 Primer',
    targetMarker: 'NGS Sequencing Primer',
    sequence: 'ACACTCTTTCCCTACACGACGC',
    category: 'sequencing-adapter',
  },
  {
    id: 'nextera-r1',
    name: 'Nextera Transposase R1',
    targetMarker: 'Nextera Tag Adapter',
    sequence: 'TCGTCGGCAGCGTCAGATGTGTATAAGAGACAG',
    category: 'sequencing-adapter',
  },
  {
    id: 'nextera-r2',
    name: 'Nextera Transposase R2',
    targetMarker: 'Nextera Tag Adapter',
    sequence: 'GTCTCGTGGGCTCGGAGATGTGTATAAGAGACAG',
    category: 'sequencing-adapter',
  },
  {
    id: 'm13-fwd',
    name: 'M13 Forward (-20)',
    targetMarker: 'Cloning / Sanger Vector',
    sequence: 'GTAAAACGACGGCCAGT',
    category: 'vector-primer',
  },
  {
    id: 'm13-rev',
    name: 'M13 Reverse',
    targetMarker: 'Cloning / Sanger Vector',
    sequence: 'CAGGAAACAGCTATGAC',
    category: 'vector-primer',
  },
];

const IUPAC_EXPAND: Record<string, string> = {
  A: 'A',
  C: 'C',
  G: 'G',
  T: 'T',
  R: 'AG',
  Y: 'CT',
  S: 'GC',
  W: 'AT',
  K: 'GT',
  M: 'AC',
  B: 'CGT',
  D: 'AGT',
  H: 'ACT',
  V: 'ACG',
  N: 'ACGT',
};

const IUPAC_COMPLEMENT: Record<string, string> = {
  A: 'T',
  T: 'A',
  C: 'G',
  G: 'C',
  R: 'Y',
  Y: 'R',
  S: 'S',
  W: 'W',
  K: 'M',
  M: 'K',
  B: 'V',
  V: 'B',
  D: 'H',
  H: 'D',
  N: 'N',
};

export function reverseComplementIupac(seq: string): string {
  let out = '';
  for (let i = seq.length - 1; i >= 0; i--) {
    const ch = seq[i].toUpperCase();
    out += IUPAC_COMPLEMENT[ch] ?? 'N';
  }
  return out;
}

/**
 * Parses raw FASTA or plain nucleotide text, validates bases (A, C, G, T, N only),
 * enforces length bounds (30..10,000 bp), and computes composition metrics.
 */
export function parseFastaOrSequence(raw: string): SequenceValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      header: '',
      sequence: '',
      length: 0,
      gcPercent: 0,
      baseCounts: { A: 0, C: 0, G: 0, T: 0, N: 0 },
      invalidCharacters: [],
      error: 'Enter a FASTA record or raw DNA nucleotide sequence.',
    };
  }

  const lines = trimmed.split(/\r?\n/);
  let header = '';
  const seqLines: string[] = [];
  let sawSecondHeader = false;

  for (const line of lines) {
    const cleanLine = line.trim();
    if (!cleanLine) continue;
    if (cleanLine.startsWith('>')) {
      if (seqLines.length === 0 && !header) {
        header = cleanLine.slice(1).trim();
      } else {
        sawSecondHeader = true;
        break;
      }
    } else {
      seqLines.push(cleanLine.replace(/\s+/g, ''));
    }
  }

  if (sawSecondHeader) {
    return {
      valid: false,
      header,
      sequence: '',
      length: 0,
      gcPercent: 0,
      baseCounts: { A: 0, C: 0, G: 0, T: 0, N: 0 },
      invalidCharacters: [],
      error: 'Please submit one FASTA sequence at a time.',
    };
  }

  const normalized = seqLines.join('').toUpperCase();
  if (!normalized) {
    return {
      valid: false,
      header,
      sequence: '',
      length: 0,
      gcPercent: 0,
      baseCounts: { A: 0, C: 0, G: 0, T: 0, N: 0 },
      invalidCharacters: [],
      error: 'No nucleotide bases found after FASTA header.',
    };
  }

  const invalidMatches = Array.from(new Set(normalized.match(/[^ACGTN]/g) ?? []));
  if (invalidMatches.length > 0) {
    return {
      valid: false,
      header,
      sequence: normalized,
      length: normalized.length,
      gcPercent: 0,
      baseCounts: { A: 0, C: 0, G: 0, T: 0, N: 0 },
      invalidCharacters: invalidMatches,
      error: `Invalid nucleotide characters detected (${invalidMatches.join(', ')}). Only A, C, G, T, and N are permitted.`,
    };
  }

  if (normalized.length < MIN_SEQUENCE_LENGTH) {
    return {
      valid: false,
      header,
      sequence: normalized,
      length: normalized.length,
      gcPercent: 0,
      baseCounts: countBases(normalized),
      invalidCharacters: [],
      error: `Sequence is ${normalized.length} bp. Minimum length for reliable BLASTn matching is ${MIN_SEQUENCE_LENGTH} bp.`,
    };
  }

  if (normalized.length > MAX_SEQUENCE_LENGTH) {
    return {
      valid: false,
      header,
      sequence: normalized,
      length: normalized.length,
      gcPercent: 0,
      baseCounts: countBases(normalized),
      invalidCharacters: [],
      error: `Sequence is ${normalized.length.toLocaleString()} bp. Maximum allowed length is ${MAX_SEQUENCE_LENGTH.toLocaleString()} bp.`,
    };
  }

  const baseCounts = countBases(normalized);
  const gcPercent = Number((((baseCounts.G + baseCounts.C) / normalized.length) * 100).toFixed(1));

  return {
    valid: true,
    header,
    sequence: normalized,
    length: normalized.length,
    gcPercent,
    baseCounts,
    invalidCharacters: [],
  };
}

function scanPatternMatches(
  sequence: string,
  pattern: string,
  primer: PrimerReference,
  orientation: 'forward' | 'reverse-complement'
): PrimerMatch[] {
  const len = pattern.length;
  if (sequence.length < len) return [];

  // Allow 1 mismatch only for longer oligos (>= 18 bp) to avoid spurious short hits.
  const maxMismatches = len >= 18 ? 1 : 0;
  const candidates: PrimerMatch[] = [];

  for (let i = 0; i <= sequence.length - len; i++) {
    let mismatches = 0;
    for (let j = 0; j < len; j++) {
      const seqBase = sequence[i + j];
      const patBase = pattern[j];
      const allowed = IUPAC_EXPAND[patBase] ?? patBase;
      if (seqBase === 'N') {
        if (patBase !== 'N') {
          mismatches++;
        }
      } else if (!allowed.includes(seqBase)) {
        mismatches++;
      }
      if (mismatches > maxMismatches) break;
    }

    if (mismatches <= maxMismatches) {
      const start = i + 1;
      const end = i + len;
      const positionType: PrimerMatch['positionType'] =
        start <= 15 ? '5-prime' : end >= sequence.length - 14 ? '3-prime' : 'internal';

      candidates.push({
        id: primer.id,
        name: primer.name,
        targetMarker: primer.targetMarker,
        category: primer.category,
        orientation,
        start,
        end,
        length: len,
        matchedBases: sequence.slice(i, i + len),
        mismatchCount: mismatches,
        positionType,
      });
    }
  }

  // Deduplicate overlapping windows for the same primer & orientation by lowest mismatch
  const filtered: PrimerMatch[] = [];
  for (const cand of candidates) {
    const overlapIdx = filtered.findIndex(
      (existing) => !(cand.end < existing.start || cand.start > existing.end)
    );
    if (overlapIdx === -1) {
      filtered.push(cand);
    } else if (cand.mismatchCount < filtered[overlapIdx].mismatchCount) {
      filtered[overlapIdx] = cand;
    }
  }

  return filtered;
}

function primerSpecificityScore(primerSeq: string, mismatchCount: number): number {
  let exactBases = 0;
  for (const ch of primerSeq.toUpperCase()) {
    if (ch === 'A' || ch === 'C' || ch === 'G' || ch === 'T') {
      exactBases++;
    }
  }
  return exactBases - mismatchCount * 2;
}

export function detectPrimerContamination(
  sequence: string,
  dictionary: PrimerReference[] = MARINE_PRIMER_DICTIONARY
): PrimerMatch[] {
  if (!sequence || sequence.length < 15) return [];
  const normalized = sequence.toUpperCase();
  const candidates: Array<PrimerMatch & { score: number }> = [];

  for (const primer of dictionary) {
    const fwdPattern = primer.sequence.toUpperCase();
    for (const m of scanPatternMatches(normalized, fwdPattern, primer, 'forward')) {
      candidates.push({ ...m, score: primerSpecificityScore(fwdPattern, m.mismatchCount) });
    }

    const revPattern = reverseComplementIupac(fwdPattern);
    if (revPattern !== fwdPattern) {
      for (const m of scanPatternMatches(normalized, revPattern, primer, 'reverse-complement')) {
        candidates.push({ ...m, score: primerSpecificityScore(fwdPattern, m.mismatchCount) });
      }
    }
  }

  // Sort best-scoring matches first so overlapping degenerate variants (e.g. HCO2198 vs jgHCO2198)
  // collapse cleanly to the most specific oligo at that locus.
  candidates.sort((a, b) => b.score - a.score || a.mismatchCount - b.mismatchCount || a.start - b.start);

  const deduped: PrimerMatch[] = [];
  for (const cand of candidates) {
    const overlapsExisting = deduped.some((existing) => {
      const overlapStart = Math.max(existing.start, cand.start);
      const overlapEnd = Math.min(existing.end, cand.end);
      if (overlapEnd < overlapStart) return false;
      const overlapLen = overlapEnd - overlapStart + 1;
      const minLen = Math.min(existing.length, cand.length);
      return overlapLen / minLen >= 0.6;
    });
    if (!overlapsExisting) {
      const { score: _score, ...match } = cand;
      deduped.push(match);
    }
  }

  return deduped.sort((a, b) => a.start - b.start || a.mismatchCount - b.mismatchCount);
}

/**
 * Evaluates sequence GC content, ambiguous N proportion, and primer/adapter contamination
 * prior to BLAST submission.
 */
export function analyzeSequenceQuality(validation: SequenceValidationResult): SequenceQualityReport {
  const { gcPercent, baseCounts, length, sequence } = validation;
  const advisories: string[] = [];

  let gcStatus: GcStatus = 'optimal';
  let gcSummary = 'Optimal GC balance (35–65%) for marine COI/16S/18S markers.';

  if (gcPercent < 25) {
    gcStatus = 'extreme-low';
    gcSummary = 'Extremely AT-rich (<25% GC); verify for homopolymer runs or low-complexity sequence.';
    advisories.push(`Very low GC content (${gcPercent}%). Low-complexity AT runs can produce weak or nonspecific BLAST alignments.`);
  } else if (gcPercent < 35) {
    gcStatus = 'moderate-low';
    gcSummary = 'Moderately AT-rich (25–34.9% GC); typical of some invertebrate mtDNA/COI regions.';
    advisories.push(`Moderately low GC content (${gcPercent}%). Common in some crustacean/mollusk mtDNA, otherwise verify read quality.`);
  } else if (gcPercent > 75) {
    gcStatus = 'extreme-high';
    gcSummary = 'Extremely GC-rich (>75% GC); check for GC-clamp artifacts or sequencing bias.';
    advisories.push(`Very high GC content (${gcPercent}%). Inspect chromatogram/quality scores for GC bias or adapter concatemers.`);
  } else if (gcPercent > 65) {
    gcStatus = 'moderate-high';
    gcSummary = 'Moderately GC-rich (65.1–75% GC); inspect if unexpected for the target taxon.';
    advisories.push(`Elevated GC content (${gcPercent}%). Acceptable for some bacterial genomes, unusual for standard metazoan COI.`);
  }

  const nCount = baseCounts.N;
  const nPercent = length > 0 ? Number(((nCount / length) * 100).toFixed(1)) : 0;
  let nStatus: AmbiguityStatus = 'clean';

  if (nPercent > 5) {
    nStatus = 'excessive';
    advisories.push(`High ambiguous base rate (${nPercent}% N, ${nCount} bases). Trim poor-quality read tails before running BLASTn.`);
  } else if (nCount > 0) {
    nStatus = 'moderate';
    advisories.push(`Contains ${nCount} ambiguous N base(s) (${nPercent}%). Low-level ambiguity is tolerated by BLASTn.`);
  }

  const primerMatches = detectPrimerContamination(sequence);
  const trimmableMatchCount = primerMatches.filter(
    (m) => m.positionType === '5-prime' || m.positionType === '3-prime'
  ).length;

  if (primerMatches.length > 0) {
    advisories.push(
      `Detected ${primerMatches.length} potential primer/adapter match(es). Terminal primers should be trimmed so conserved primer regions do not bias species identity %.`
    );
  }

  let overallQuality: OverallSequenceQuality = 'Good';
  if (gcStatus === 'extreme-low' || gcStatus === 'extreme-high' || nStatus === 'excessive') {
    overallQuality = 'Low Quality';
  } else if (
    primerMatches.length > 0 ||
    gcStatus === 'moderate-low' ||
    gcStatus === 'moderate-high' ||
    nStatus === 'moderate'
  ) {
    overallQuality = 'Review Recommended';
  }

  return {
    gcPercent,
    gcStatus,
    gcSummary,
    nCount,
    nPercent,
    nStatus,
    primerMatches,
    trimmableMatchCount,
    overallQuality,
    advisories,
  };
}

export interface TrimPrimerResult {
  trimmedText: string;
  removed5PrimeBp: number;
  removed3PrimeBp: number;
  validation: SequenceValidationResult;
}

/**
 * Safely trims detected 5' and 3' terminal primers/adapters while preserving any FASTA header.
 */
export function trimTerminalPrimers(rawInput: string, matches: PrimerMatch[]): TrimPrimerResult {
  const parsed = parseFastaOrSequence(rawInput);
  if (!parsed.sequence) {
    return {
      trimmedText: rawInput,
      removed5PrimeBp: 0,
      removed3PrimeBp: 0,
      validation: parsed,
    };
  }

  const seq = parsed.sequence;
  let sliceStart = 0;
  let sliceEnd = seq.length;

  for (const m of matches) {
    if (m.positionType === '5-prime' && m.end > sliceStart && m.end < seq.length - 10) {
      sliceStart = m.end;
    } else if (m.positionType === '3-prime' && m.start - 1 < sliceEnd && m.start - 1 > sliceStart + 10) {
      sliceEnd = m.start - 1;
    }
  }

  const trimmedSeq = sliceStart < sliceEnd ? seq.slice(sliceStart, sliceEnd) : seq;
  const wrapped = trimmedSeq.replace(/(.{70})/g, '$1\n').trim();
  const trimmedText = parsed.header ? `>${parsed.header}\n${wrapped}` : wrapped;

  return {
    trimmedText,
    removed5PrimeBp: sliceStart,
    removed3PrimeBp: seq.length - sliceEnd,
    validation: parseFastaOrSequence(trimmedText),
  };
}

function countBases(seq: string): { A: number; C: number; G: number; T: number; N: number } {
  const counts = { A: 0, C: 0, G: 0, T: 0, N: 0 };
  for (let i = 0; i < seq.length; i++) {
    const ch = seq[i];
    if (ch === 'A' || ch === 'C' || ch === 'G' || ch === 'T' || ch === 'N') {
      counts[ch]++;
    }
  }
  return counts;
}

