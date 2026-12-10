import type { BlastHit } from '../types/research';

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`, 'i');
  const match = block.match(re);
  return match ? decodeXmlEntities(match[1].trim()) : '';
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Extracts a likely binomial or organism name from a BLAST Hit_def line.
 */
export function extractOrganismFromDef(definition: string): string {
  if (!definition) return 'Unknown organism';

  const cleaned = definition
    .replace(/^(PREDICTED|UNVERIFIED|TPA|MAG|UNCULTURED):\s*/i, '')
    .trim();

  // Common pattern: "Genus species ..." or "Genus sp. ..."
  const spMatch = cleaned.match(/^([A-Z][a-zA-Z-]+\s+sp\.\s*[A-Za-z0-9_-]*)/);
  if (spMatch) {
    return spMatch[1].trim();
  }

  const binomialMatch = cleaned.match(/^([A-Z][a-zA-Z-]+\s+[a-z][a-zA-Z-]+)/);
  if (binomialMatch) {
    return binomialMatch[1].trim();
  }

  return cleaned.split(/\s+/).slice(0, 2).join(' ') || 'Unknown organism';
}

export interface ParsedBlastResult {
  queryLength: number;
  database: string;
  program: string;
  hits: BlastHit[];
}

/**
 * Parses NCBI BLAST XML output into structured hits with identity %, query coverage %,
 * e-value, bit score, and GenBank nuccore URL.
 */
export function parseBlastXml(xml: string): ParsedBlastResult {
  const queryLengthRaw = extractTag(xml, 'BlastOutput_query-len');
  const queryLength = Number.parseInt(queryLengthRaw, 10) || 0;
  const database = extractTag(xml, 'BlastOutput_db') || 'core_nt';
  const program = extractTag(xml, 'BlastOutput_program') || 'blastn';

  const hitBlocks = xml.match(/<Hit>[\s\S]*?<\/Hit>/gi) ?? [];
  const hits: BlastHit[] = [];

  for (const hitBlock of hitBlocks) {
    const hitNum = Number.parseInt(extractTag(hitBlock, 'Hit_num'), 10) || hits.length + 1;
    const accession = extractTag(hitBlock, 'Hit_accession') || extractTag(hitBlock, 'Hit_id');
    const definition = extractTag(hitBlock, 'Hit_def') || 'No definition returned';
    const hitLength = Number.parseInt(extractTag(hitBlock, 'Hit_len'), 10) || 0;

    // Use the best (first) HSP inside the Hit
    const firstHspMatch = hitBlock.match(/<Hsp>[\s\S]*?<\/Hsp>/i);
    const hspBlock = firstHspMatch ? firstHspMatch[0] : '';

    const identity = Number.parseInt(extractTag(hspBlock, 'Hsp_identity'), 10) || 0;
    const alignLength = Number.parseInt(extractTag(hspBlock, 'Hsp_align-len'), 10) || 0;
    const evalue = Number.parseFloat(extractTag(hspBlock, 'Hsp_evalue'));
    const bitScore = Number.parseFloat(extractTag(hspBlock, 'Hsp_bit-score')) || 0;

    const identityPct = alignLength > 0 ? Number(((identity / alignLength) * 100).toFixed(2)) : 0;
    const coveragePct =
      queryLength > 0 ? Math.min(100, Number(((alignLength / queryLength) * 100).toFixed(1))) : 0;

    if (accession) {
      hits.push({
        hitNum,
        accession,
        genbankUrl: `https://www.ncbi.nlm.nih.gov/nuccore/${encodeURIComponent(accession)}`,
        definition,
        organism: extractOrganismFromDef(definition),
        hitLength,
        identity,
        alignLength,
        identityPct,
        coveragePct,
        evalue: Number.isFinite(evalue) ? evalue : 0,
        bitScore: Number(bitScore.toFixed(1)),
      });
    }
  }

  return {
    queryLength,
    database,
    program,
    hits,
  };
}
