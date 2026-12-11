import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Dna,
  MapPin,
  BookOpen,
  FolderArchive,
  BarChart3,
  CircleDot,
} from 'lucide-react';
import type { PubMedPaper, SavedSample, SpeciesIdentification } from '../types/research';
import { sampleRepository } from '../storage/sampleStore';
import { identifyTaxonByName } from '../api/aquaClient';
import { IdentifyPanel } from '../components/workspace/IdentifyPanel';
import { LoadingSkeleton } from '../components/ui/StateBlocks';

const SpeciesMapPanel = lazy(() =>
  import('../components/workspace/SpeciesMapPanel').then((m) => ({ default: m.SpeciesMapPanel }))
);
const LiteraturePanel = lazy(() =>
  import('../components/workspace/LiteraturePanel').then((m) => ({ default: m.LiteraturePanel }))
);
const ResearchWorkspacePanel = lazy(() =>
  import('../components/workspace/ResearchWorkspacePanel').then((m) => ({
    default: m.ResearchWorkspacePanel,
  }))
);
const CorrelationLabPanel = lazy(() =>
  import('../components/workspace/CorrelationLabPanel').then((m) => ({
    default: m.CorrelationLabPanel,
  }))
);
const OtolithExplorerPanel = lazy(() =>
  import('../components/workspace/OtolithExplorerPanel').then((m) => ({
    default: m.OtolithExplorerPanel,
  }))
);

export type WorkspaceTab = 'identify' | 'map' | 'literature' | 'workspace' | 'correlation' | 'otolith';

interface WorkspaceAppPageProps {
  initialTab?: WorkspaceTab;
}

const TABS: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'identify', label: 'Identify', icon: Dna },
  { id: 'map', label: 'Species Map', icon: MapPin },
  { id: 'literature', label: 'Disease & Literature', icon: BookOpen },
  { id: 'workspace', label: 'Research Workspace', icon: FolderArchive },
  { id: 'correlation', label: 'Correlation Lab', icon: BarChart3 },
  { id: 'otolith', label: 'Otolith Explorer', icon: CircleDot },
];

export function WorkspaceAppPage({ initialTab = 'identify' }: WorkspaceAppPageProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [activeSpecies, setActiveSpecies] = useState<SpeciesIdentification | null>(null);
  const [activeSequence, setActiveSequence] = useState<string>('');
  const [linkedPapers, setLinkedPapers] = useState<PubMedPaper[]>([]);
  const [samples, setSamples] = useState<SavedSample[]>([]);
  const [samplesLoading, setSamplesLoading] = useState(true);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setSamplesLoading(true);
    void sampleRepository
      .listSamples()
      .then(setSamples)
      .catch(() => {
        setSamples([]);
      })
      .finally(() => {
        setSamplesLoading(false);
      });
  }, []);

  const handleSpeciesIdentified = (species: SpeciesIdentification, rawSequence?: string) => {
    setActiveSpecies(species);
    if (rawSequence) setActiveSequence(rawSequence);
  };

  const handleSaveFromIdentify = async (species: SpeciesIdentification, rawSequence?: string) => {
    const record: SavedSample = {
      id: `sample-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${species.scientificName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`,
      sequence: rawSequence ?? activeSequence ?? '',
      identifiedSpecies: species.scientificName,
      aphiaId: species.aphiaId,
      gbifKey: species.gbifKey,
      accession: species.blastHits?.[0]?.accession,
      notes: species.commonName ? `Common name: ${species.commonName}` : '',
      tags: [species.isMarine ? 'marine' : 'aquatic', species.matchSource.toLowerCase()],
      date: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
      linkedPapers,
    };
    await sampleRepository.saveSample(record);
    const updated = await sampleRepository.listSamples();
    setSamples(updated);
  };

  const handleSaveSample = async (sample: SavedSample) => {
    await sampleRepository.saveSample(sample);
    const updated = await sampleRepository.listSamples();
    setSamples(updated);
  };

  const handleDeleteSample = async (id: string) => {
    await sampleRepository.deleteSample(id);
    const updated = await sampleRepository.listSamples();
    setSamples(updated);
  };

  const handleImportSamples = async (imported: SavedSample[]) => {
    await sampleRepository.bulkUpsert(imported);
    const updated = await sampleRepository.listSamples();
    setSamples(updated);
  };

  const handleToggleLinkPaper = (paper: PubMedPaper) => {
    setLinkedPapers((prev) => {
      const exists = prev.some((p) => p.pmid === paper.pmid);
      return exists ? prev.filter((p) => p.pmid !== paper.pmid) : [...prev, paper];
    });
  };

  const handleLoadSpeciesIntoIdentify = async (speciesName: string) => {
    setActiveTab('identify');
    try {
      const res = await identifyTaxonByName(speciesName);
      if (res.found && res.identification) {
        setActiveSpecies(res.identification);
      }
    } catch {
      // User stays on identify tab to search manually
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
      {/* Workspace Header & Active Specimen Context */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--t-ink)]">
            Research Workspace
          </h1>
          <p className="mt-1 text-sm text-[var(--t-ink-muted)]">
            Identify marine organisms, inspect OBIS occurrences, synthesize PubMed pathology literature, and store samples locally.
          </p>
        </div>

        {activeSpecies ? (
          <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-tint)] px-4 py-2 text-xs text-[var(--t-ink)]">
            <span className="text-[var(--t-ink-muted)] mr-1.5">Active taxon:</span>
            <strong className="italic font-semibold">{activeSpecies.scientificName}</strong>
            {linkedPapers.length > 0 ? (
              <span className="ml-2 font-mono text-[var(--t-secondary)]">
                · {linkedPapers.length} paper(s) staged
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Module Tabs */}
      <div
        role="tablist"
        aria-label="Talassico research modules"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--t-border)] pb-2"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                active
                  ? 'border-[var(--t-ink)] bg-[var(--t-ink)] text-[var(--t-canvas)]'
                  : 'border-transparent bg-transparent text-[var(--t-ink-muted)] hover:bg-[var(--t-surface-alt)] hover:text-[var(--t-ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.id === 'workspace' && samples.length > 0 ? (
                <span className="font-mono tabular-nums text-[11px] opacity-90">({samples.length})</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Active Module View */}
      <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
        <Suspense fallback={<LoadingSkeleton rows={5} label="Loading workspace module..." />}>
          {activeTab === 'identify' ? (
            <IdentifyPanel
              activeSpecies={activeSpecies}
              onSpeciesIdentified={handleSpeciesIdentified}
              onSaveSample={(sp, seq) => void handleSaveFromIdentify(sp, seq)}
              onOpenTab={(tab) => setActiveTab(tab)}
            />
          ) : null}

          {activeTab === 'map' ? <SpeciesMapPanel activeSpecies={activeSpecies} /> : null}

          {activeTab === 'literature' ? (
            <LiteraturePanel
              activeSpecies={activeSpecies}
              linkedPapers={linkedPapers}
              onToggleLinkPaper={handleToggleLinkPaper}
            />
          ) : null}

          {activeTab === 'workspace' ? (
            <ResearchWorkspacePanel
              samples={samples}
              loading={samplesLoading}
              pendingLinkedPapers={linkedPapers}
              onSaveSample={handleSaveSample}
              onDeleteSample={handleDeleteSample}
              onImportSamples={handleImportSamples}
              onLoadSpeciesIntoIdentify={(sp) => void handleLoadSpeciesIntoIdentify(sp)}
            />
          ) : null}

          {activeTab === 'correlation' ? <CorrelationLabPanel /> : null}

          {activeTab === 'otolith' ? <OtolithExplorerPanel /> : null}
        </Suspense>
      </div>
    </div>
  );
}
