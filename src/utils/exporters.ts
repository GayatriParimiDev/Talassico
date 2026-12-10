import type { SavedSample } from '../types/research';

function escapeCsvCell(value: string): string {
  const safe = value ?? '';
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function samplesToCsv(samples: SavedSample[]): string {
  const headers = [
    'ID',
    'Sample Name',
    'Identified Species',
    'AphiaID',
    'GBIF Key',
    'GenBank Accession',
    'Tags',
    'Date',
    'Linked Papers Count',
    'Sequence Length (bp)',
    'Notes',
  ];

  const lines = [headers.join(',')];
  for (const sample of samples) {
    lines.push(
      [
        sample.id,
        sample.name,
        sample.identifiedSpecies,
        sample.aphiaId ? String(sample.aphiaId) : '',
        sample.gbifKey ? String(sample.gbifKey) : '',
        sample.accession ?? '',
        sample.tags.join('; '),
        sample.date,
        String(sample.linkedPapers.length),
        sample.sequence ? String(sample.sequence.length) : '0',
        sample.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function samplesToFasta(samples: SavedSample[]): string {
  const withSeq = samples.filter((s) => s.sequence && s.sequence.trim().length > 0);
  if (withSeq.length === 0) return '';

  return withSeq
    .map((sample) => {
      const headerParts = [
        sample.name.replace(/\s+/g, '_'),
        sample.identifiedSpecies || 'Unidentified',
        sample.accession ? `acc=${sample.accession}` : '',
        sample.date,
      ].filter(Boolean);
      const wrappedSeq = sample.sequence.match(/.{1,70}/g)?.join('\n') ?? sample.sequence;
      return `>${headerParts.join(' | ')}\n${wrappedSeq}`;
    })
    .join('\n\n');
}

export function samplesToJson(samples: SavedSample[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      source: 'Talassico Research Workspace',
      count: samples.length,
      samples,
    },
    null,
    2
  );
}

export function parseImportedSamplesJson(raw: string): {
  valid: boolean;
  samples: SavedSample[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(raw) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { samples?: unknown[] }).samples)
        ? (parsed as { samples: unknown[] }).samples
        : null;

    if (!list) {
      return {
        valid: false,
        samples: [],
        error: 'JSON must be an array of samples or a Talassico export object with a "samples" array.',
      };
    }

    const validSamples: SavedSample[] = [];
    for (const item of list) {
      if (typeof item !== 'object' || item === null) continue;
      const rec = item as Partial<SavedSample>;
      if (typeof rec.name !== 'string' || !rec.name.trim()) continue;
      validSamples.push({
        id: typeof rec.id === 'string' && rec.id ? rec.id : `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: rec.name.trim(),
        sequence: typeof rec.sequence === 'string' ? rec.sequence.toUpperCase().replace(/[^ACGTN]/g, '') : '',
        sequenceHeader: typeof rec.sequenceHeader === 'string' ? rec.sequenceHeader : undefined,
        identifiedSpecies: typeof rec.identifiedSpecies === 'string' ? rec.identifiedSpecies : 'Unidentified',
        aphiaId: typeof rec.aphiaId === 'number' ? rec.aphiaId : undefined,
        gbifKey: typeof rec.gbifKey === 'number' ? rec.gbifKey : undefined,
        accession: typeof rec.accession === 'string' ? rec.accession : undefined,
        notes: typeof rec.notes === 'string' ? rec.notes : '',
        tags: Array.isArray(rec.tags) ? rec.tags.filter((t): t is string => typeof t === 'string') : [],
        date: typeof rec.date === 'string' ? rec.date : new Date().toISOString().slice(0, 10),
        updatedAt: new Date().toISOString(),
        linkedPapers: Array.isArray(rec.linkedPapers) ? rec.linkedPapers : [],
      });
    }

    if (validSamples.length === 0) {
      return {
        valid: false,
        samples: [],
        error: 'No valid sample records found in the uploaded JSON file.',
      };
    }

    return { valid: true, samples: validSamples };
  } catch {
    return {
      valid: false,
      samples: [],
      error: 'Invalid JSON syntax. Please check the file and try again.',
    };
  }
}
