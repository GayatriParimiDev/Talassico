import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFastaOrSequence,
  analyzeSequenceQuality,
  trimTerminalPrimers,
  MIN_SEQUENCE_LENGTH,
} from './sequence';
import {
  hasTeamPermission,
  canEditSample,
  canDeleteSample,
  validateRoleAssignment,
  reconcileSampleSync,
  type TeamMember,
  type TeamSampleRecord,
} from './teamRbac';
import {
  computeBackoffDelayMs,
  isNcbiBusyResponse,
  parseNcbiRidAndRtoe,
  parseNcbiSearchInfoStatus,
} from './blastServerHelpers';
import { parseBlastXml, extractOrganismFromDef } from './blastParser';
import { parseAndValidateCsv, computePearsonCorrelation } from './csvCorrelation';
import { simulateOtolithRings } from './otolithSim';
import { clusterOccurrences } from './mapCluster';
import { samplesToCsv, samplesToFasta, parseImportedSamplesJson } from './exporters';
import { resolveInitialTheme, getNextTheme } from './theme';
import { patchViteClientWithoutWebSocket } from './viteClientPatch';

test('sequence validation accepts valid FASTA and strips header/whitespace', () => {
  const raw = `>Salmo_salar_COI test isolate
  atgacaccaa gtcggtaaac ttctgtctta ccgttatcca
  ggttggaaac tgattagtaa`;
  const res = parseFastaOrSequence(raw);
  assert.equal(res.valid, true);
  assert.equal(res.header, 'Salmo_salar_COI test isolate');
  assert.equal(res.length, 60);
  assert.ok(res.gcPercent > 0);
});

test('sequence validation rejects invalid bases and short sequences', () => {
  const invalid = parseFastaOrSequence('ACGTACGTXYZ123ACGTACGTACGTACGTACGT');
  assert.equal(invalid.valid, false);
  assert.deepEqual(invalid.invalidCharacters.sort(), ['1', '2', '3', 'X', 'Y', 'Z']);

  const tooShort = parseFastaOrSequence('ACGTACGTACGT');
  assert.equal(tooShort.valid, false);
  assert.match(tooShort.error ?? '', new RegExp(String(MIN_SEQUENCE_LENGTH)));
});

test('sequence quality analyzer scores GC extremes, N ambiguity, and ignores poly-N runs for primers', () => {
  const cleanSeq = parseFastaOrSequence('ACGTACGTACGTACGTACGTACGTACGTACGTACGTACGT');
  const cleanReport = analyzeSequenceQuality(cleanSeq);
  assert.equal(cleanReport.gcPercent, 50);
  assert.equal(cleanReport.gcStatus, 'optimal');
  assert.equal(cleanReport.nStatus, 'clean');
  assert.equal(cleanReport.primerMatches.length, 0);
  assert.equal(cleanReport.overallQuality, 'Good');

  const highGcLowQual = parseFastaOrSequence('GCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGCGC');
  const highGcReport = analyzeSequenceQuality(highGcLowQual);
  assert.equal(highGcReport.gcStatus, 'extreme-high');
  assert.equal(highGcReport.overallQuality, 'Low Quality');

  const polyN = parseFastaOrSequence('NNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNN');
  const polyNReport = analyzeSequenceQuality(polyN);
  assert.equal(polyNReport.nStatus, 'excessive');
  assert.equal(polyNReport.primerMatches.length, 0);
  assert.equal(polyNReport.overallQuality, 'Low Quality');
});

test('primer contamination detector finds 5-prime/3-prime IUPAC & revcomp primers and trims cleanly', () => {
  // LCO1490 (5' forward) + 45 bp core + reverse-complement of HCO2198 (3' tail: TGATTTTTTGGTCACCCTGAAGTTTA)
  const core = 'ATGACACCAAGTCGGTAAACTTCTGTCTTACCGTTATCCAGGTTG';
  const rawFasta = `>Salmo_salar_COI_contaminated
GGTCAACAAATCATAAAGATATTGG${core}TGATTTTTTGGTCACCCTGAAGTTTA`;

  const parsed = parseFastaOrSequence(rawFasta);
  assert.equal(parsed.valid, true);

  const report = analyzeSequenceQuality(parsed);
  assert.equal(report.overallQuality, 'Review Recommended');
  assert.equal(report.primerMatches.length, 2);
  assert.equal(report.primerMatches[0].id, 'coi-lco1490');
  assert.equal(report.primerMatches[0].positionType, '5-prime');
  assert.equal(report.primerMatches[0].orientation, 'forward');
  assert.equal(report.primerMatches[1].id, 'coi-hco2198');
  assert.equal(report.primerMatches[1].positionType, '3-prime');
  assert.equal(report.primerMatches[1].orientation, 'reverse-complement');

  const trimmed = trimTerminalPrimers(rawFasta, report.primerMatches);
  assert.equal(trimmed.removed5PrimeBp, 25);
  assert.equal(trimmed.removed3PrimeBp, 26);
  assert.equal(trimmed.validation.valid, true);
  assert.equal(trimmed.validation.header, 'Salmo_salar_COI_contaminated');
  assert.equal(trimmed.validation.sequence, core);

  // Also test degenerate IUPAC primer matching (Leray mlCOIintF: GGWACWGGWTGAACWGTWTAYCCYCC)
  const leraySeq = parseFastaOrSequence(`GGTACTGGTTGAACTGTATACCCTCC${core}`);
  const lerayReport = analyzeSequenceQuality(leraySeq);
  assert.ok(lerayReport.primerMatches.some((m) => m.id === 'coi-mlcoiintf'));
});

test('BLAST XML parser extracts hits, identity %, coverage %, and GenBank link', () => {
  const sampleXml = `<?xml version="1.0"?>
  <BlastOutput>
    <BlastOutput_program>blastn</BlastOutput_program>
    <BlastOutput_db>core_nt</BlastOutput_db>
    <BlastOutput_query-len>100</BlastOutput_query-len>
    <BlastOutput_iterations>
      <Iteration>
        <Iteration_hits>
          <Hit>
            <Hit_num>1</Hit_num>
            <Hit_id>gi|123|gb|MZ998877.1|</Hit_id>
            <Hit_def>Salmo salar isolate Atl01 cytochrome oxidase subunit I (COI) gene, partial cds</Hit_def>
            <Hit_accession>MZ998877</Hit_accession>
            <Hit_len>650</Hit_len>
            <Hit_hsps>
              <Hsp>
                <Hsp_bit-score>182.5</Hsp_bit-score>
                <Hsp_evalue>1.2e-45</Hsp_evalue>
                <Hsp_identity>98</Hsp_identity>
                <Hsp_align-len>100</Hsp_align-len>
              </Hsp>
            </Hit_hsps>
          </Hit>
        </Iteration_hits>
      </Iteration>
    </BlastOutput_iterations>
  </BlastOutput>`;

  const parsed = parseBlastXml(sampleXml);
  assert.equal(parsed.queryLength, 100);
  assert.equal(parsed.hits.length, 1);
  assert.equal(parsed.hits[0].accession, 'MZ998877');
  assert.equal(parsed.hits[0].organism, 'Salmo salar');
  assert.equal(parsed.hits[0].identityPct, 98);
  assert.equal(parsed.hits[0].coveragePct, 100);
  assert.equal(parsed.hits[0].genbankUrl, 'https://www.ncbi.nlm.nih.gov/nuccore/MZ998877');
  assert.equal(extractOrganismFromDef('PREDICTED: Vibrio harveyi strain ATCC'), 'Vibrio harveyi');
});

test('CSV correlation parser and Pearson calculator compute exact linear fit', () => {
  const csv = [
    'temp_c,incidence_pct',
    '10,2',
    '12,4',
    '14,6',
    '16,8',
  ].join('\n');

  const parsed = parseAndValidateCsv(csv);
  assert.equal(parsed.valid, true);
  assert.deepEqual(parsed.numericColumns, ['temp_c', 'incidence_pct']);

  const stats = computePearsonCorrelation(parsed.rows, 'temp_c', 'incidence_pct');
  assert.ok(stats);
  assert.equal(stats.n, 4);
  assert.equal(stats.pearsonR, 1);
  assert.equal(stats.rSquared, 1);
  assert.equal(stats.slope, 1);
  assert.equal(stats.intercept, -8);
});

test('CSV validation rejects malformed rows and insufficient numeric columns', () => {
  const badCsv = 'site,notes\nA,ok\nB,good\nC,fine';
  const parsed = parseAndValidateCsv(badCsv);
  assert.equal(parsed.valid, false);
});

test('Otolith simulation creates expected number of rings and narrows at extreme heat', () => {
  const optimal = simulateOtolithRings({ ageYears: 5, meanTempC: 14.5, seasonalContrast: 0.7 });
  const hot = simulateOtolithRings({ ageYears: 5, meanTempC: 28, seasonalContrast: 0.7 });
  assert.equal(optimal.rings.length, 5);
  assert.ok(optimal.totalRadius > hot.totalRadius);
});

test('Map clustering groups nearby points at low zoom and ungroups at high zoom', () => {
  const records = [
    { id: '1', decimalLatitude: 10.1, decimalLongitude: 72.1, scientificName: 'Lutjanus' },
    { id: '2', decimalLatitude: 10.2, decimalLongitude: 72.2, scientificName: 'Lutjanus' },
    { id: '3', decimalLatitude: -30.0, decimalLongitude: 150.0, scientificName: 'Lutjanus' },
  ];
  const lowZoom = clusterOccurrences(records, 2);
  assert.equal(lowZoom.length, 2);
  assert.equal(lowZoom[0].count, 2);

  const highZoom = clusterOccurrences(records, 10);
  assert.equal(highZoom.length, 3);
});

test('Exporters generate CSV/FASTA and safely re-import JSON', () => {
  const sample = {
    id: 's1',
    name: 'Bay_01',
    sequence: 'ACGTACGTACGTACGTACGTACGTACGTACGT',
    identifiedSpecies: 'Salmo salar',
    notes: 'Gill lesion swab',
    tags: ['salmon', 'gill'],
    date: '2026-10-01',
    updatedAt: '2026-10-01T00:00:00Z',
    linkedPapers: [],
  };
  const csv = samplesToCsv([sample]);
  assert.match(csv, /Bay_01/);
  const fasta = samplesToFasta([sample]);
  assert.match(fasta, /^>Bay_01/);

  const imported = parseImportedSamplesJson(JSON.stringify([sample]));
  assert.equal(imported.valid, true);
  assert.equal(imported.samples[0].name, 'Bay_01');
});

test('Research Team RBAC enforces Admin/Contributor/Viewer permissions and last-Admin safeguard', () => {
  const admin: TeamMember = {
    uid: 'u1',
    email: 'pi@lab.org',
    displayName: 'Dr. Rao',
    role: 'Admin',
    joinedAt: '2026-10-01T00:00:00Z',
  };
  const contrib: TeamMember = {
    uid: 'u2',
    email: 'tech@lab.org',
    displayName: 'Sam',
    role: 'Contributor',
    joinedAt: '2026-10-02T00:00:00Z',
  };
  const viewer: TeamMember = {
    uid: 'u3',
    email: 'guest@lab.org',
    displayName: 'Guest',
    role: 'Viewer',
    joinedAt: '2026-10-03T00:00:00Z',
  };

  assert.equal(hasTeamPermission(viewer.role, 'sample:read'), true);
  assert.equal(hasTeamPermission(viewer.role, 'sample:create'), false);
  assert.equal(hasTeamPermission(contrib.role, 'blast:execute'), true);
  assert.equal(hasTeamPermission(contrib.role, 'team:update_role'), false);

  const ownSample: TeamSampleRecord = {
    id: 'rec1',
    name: 'Gill_01',
    sequence: 'ACGT'.repeat(10),
    identifiedSpecies: 'Salmo salar',
    notes: 'Swab',
    tags: ['coi'],
    date: '2026-10-05',
    updatedAt: '2026-10-05T10:00:00Z',
    linkedPapers: [],
    teamId: 't1',
    ownerId: 'u2',
    updatedBy: 'u2',
    syncVersion: 1,
    syncStatus: 'synced',
  };

  assert.equal(canEditSample(contrib, ownSample), true);
  assert.equal(canEditSample(viewer, ownSample), false);
  assert.equal(canEditSample(admin, ownSample), true);
  assert.equal(canDeleteSample(contrib, { ...ownSample, ownerId: 'u1' }), false);

  const members = [admin, contrib, viewer];
  const nonAdminChange = validateRoleAssignment(members, 'u2', 'u3', 'Contributor');
  assert.equal(nonAdminChange.allowed, false);

  const lastAdminDemote = validateRoleAssignment(members, 'u1', 'u1', 'Contributor');
  assert.equal(lastAdminDemote.allowed, false);

  const promoteContrib = validateRoleAssignment(members, 'u1', 'u2', 'Admin');
  assert.equal(promoteContrib.allowed, true);
});

test('IndexedDB-to-Firestore sync reconciliation pushes, pulls, and flags concurrent conflicts', () => {
  const baseSample = {
    name: 'Site_A',
    sequence: 'ACGT'.repeat(10),
    identifiedSpecies: 'Vibrio harveyi',
    notes: 'Initial',
    tags: [],
    date: '2026-10-05',
    linkedPapers: [],
    teamId: 't1',
    ownerId: 'u2',
    updatedBy: 'u2',
  };

  const localPendingNew: TeamSampleRecord = {
    ...baseSample,
    id: 'local_new',
    updatedAt: '2026-10-05T10:00:00Z',
    syncVersion: 1,
    syncStatus: 'pending-push',
  };
  const localConflict: TeamSampleRecord = {
    ...baseSample,
    id: 'shared_conflict',
    notes: 'Offline edit',
    updatedAt: '2026-10-05T11:00:00Z',
    syncVersion: 1,
    baseVersion: 1,
    syncStatus: 'pending-push',
  };
  const remoteConflict: TeamSampleRecord = {
    ...baseSample,
    id: 'shared_conflict',
    notes: 'Teammate edit',
    updatedAt: '2026-10-05T10:30:00Z',
    syncVersion: 2,
    syncStatus: 'synced',
  };
  const remoteNew: TeamSampleRecord = {
    ...baseSample,
    id: 'remote_new',
    updatedAt: '2026-10-05T12:00:00Z',
    syncVersion: 1,
    syncStatus: 'synced',
  };

  const res = reconcileSampleSync([localPendingNew, localConflict], [remoteConflict, remoteNew]);
  assert.equal(res.toPushToRemote.length, 1);
  assert.equal(res.toPushToRemote[0].id, 'local_new');
  assert.equal(res.toWriteToIndexedDb.length, 1);
  assert.equal(res.toWriteToIndexedDb[0].id, 'remote_new');
  assert.equal(res.conflicts.length, 1);
  assert.equal(res.conflicts[0].sampleId, 'shared_conflict');
});

test('NCBI BLAST server helpers compute exponential backoff, honor Retry-After, and detect busy responses', () => {
  const d0 = computeBackoffDelayMs(0, 1000, 12000);
  const d1 = computeBackoffDelayMs(1, 1000, 12000);
  const d2 = computeBackoffDelayMs(2, 1000, 12000);
  assert.ok(d0 >= 1000 && d0 <= 1200);
  assert.ok(d1 > d0 && d2 > d1);
  assert.equal(computeBackoffDelayMs(0, 1000, 12000, '5'), 5000);

  assert.equal(isNcbiBusyResponse(503, ''), true);
  assert.equal(isNcbiBusyResponse(429, ''), true);
  assert.equal(isNcbiBusyResponse(200, 'Error: CPU usage limit exceeded for this query'), true);
  assert.equal(isNcbiBusyResponse(200, 'RID = ABCD1234\nRTOE = 25'), false);

  const putParsed = parseNcbiRidAndRtoe('<!--\nRID = XYZ99881\nRTOE = 42\n-->');
  assert.equal(putParsed.rid, 'XYZ99881');
  assert.equal(putParsed.rtoeSec, 42);

  assert.equal(parseNcbiSearchInfoStatus('Status=WAITING'), 'WAITING');
  assert.equal(parseNcbiSearchInfoStatus('Status=READY'), 'READY');
  assert.equal(parseNcbiSearchInfoStatus('Status=FAILED'), 'FAILED');
  assert.equal(parseNcbiSearchInfoStatus('unexpected text'), 'UNKNOWN');
});

test('theme helpers resolve initial stored values and toggle cleanly between light and dark', () => {
  assert.equal(resolveInitialTheme(null), 'light');
  assert.equal(resolveInitialTheme(undefined), 'light');
  assert.equal(resolveInitialTheme('invalid'), 'light');
  assert.equal(resolveInitialTheme('light'), 'light');
  assert.equal(resolveInitialTheme('dark'), 'dark');

  assert.equal(getNextTheme('light'), 'dark');
  assert.equal(getNextTheme('dark'), 'light');
});

test('patchViteClientWithoutWebSocket replaces WebSocket transport with resolved no-ops', () => {
  const sampleClient = [
    'const wsToken = "abc";',
    'const transport = normalizeModuleRunnerTransport((() => {',
    '  let wsTransport = createWebSocketModuleRunnerTransport({ createConnection: () => new WebSocket("ws://localhost:24678") });',
    '  return { connect() {}, disconnect() {}, send() {} };',
    '})());',
    'let willUnload = false;',
    'transport.connect(createHMRHandler(handleMessage));',
    'setupForwardConsoleHandler(transport, forwardConsole);',
  ].join('\n');

  const patched = patchViteClientWithoutWebSocket(sampleClient);
  assert.equal(patched.includes('new WebSocket'), false);
  assert.equal(patched.includes('async connect() {}'), true);
  assert.equal(patched.includes('setupForwardConsoleHandler('), false);
  assert.equal(patched.includes('let willUnload = false;'), true);

  const fallbackOnly = 'transport.connect(createHMRHandler(handleMessage));';
  assert.equal(patchViteClientWithoutWebSocket(fallbackOnly), '/* HMR disabled */');
});


