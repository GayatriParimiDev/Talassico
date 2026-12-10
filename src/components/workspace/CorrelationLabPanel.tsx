import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, BookOpen, Upload } from 'lucide-react';
import type { GeminiCorrelationResponse } from '../../types/research';
import { computePearsonCorrelation, parseAndValidateCsv } from '../../utils/csvCorrelation';
import { explainCorrelationStats } from '../../api/aquaClient';
import { AiDisclaimerNote, EmptyState, ErrorBanner, LoadingSkeleton } from '../ui/StateBlocks';

export function CorrelationLabPanel() {
  const [rawCsv, setRawCsv] = useState('');
  const [xCol, setXCol] = useState('');
  const [yCol, setYCol] = useState('');

  const [aiResult, setAiResult] = useState<GeminiCorrelationResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const parsedCsv = useMemo(() => {
    if (!rawCsv.trim()) return null;
    return parseAndValidateCsv(rawCsv);
  }, [rawCsv]);

  const activeX = useMemo(() => {
    if (!parsedCsv?.valid) return '';
    return parsedCsv.numericColumns.includes(xCol) ? xCol : parsedCsv.numericColumns[0] ?? '';
  }, [parsedCsv, xCol]);

  const activeY = useMemo(() => {
    if (!parsedCsv?.valid) return '';
    if (parsedCsv.numericColumns.includes(yCol) && yCol !== activeX) return yCol;
    return parsedCsv.numericColumns.find((c) => c !== activeX) ?? parsedCsv.numericColumns[0] ?? '';
  }, [parsedCsv, yCol, activeX]);

  const stats = useMemo(() => {
    if (!parsedCsv?.valid || !activeX || !activeY) return null;
    return computePearsonCorrelation(parsedCsv.rows, activeX, activeY);
  }, [parsedCsv, activeX, activeY]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawCsv(text);
    setAiResult(null);
    setAiError(null);
    e.target.value = '';
  };

  const handleExplain = async () => {
    if (!stats) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await explainCorrelationStats(stats);
      setAiResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to explain correlation.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--t-ink)]">
              Correlation Lab (In-Browser CSV Analysis)
            </h2>
            <p className="mt-1 text-sm text-[var(--t-ink-muted)]">
              Upload your own field or aquaculture CSV (for example temperature vs disease incidence) to compute Pearson correlation locally.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-accent)] bg-[var(--t-accent)] px-4 py-2 text-xs font-semibold text-[var(--t-accent-contrast)] hover:bg-[var(--t-accent-hover)] cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload CSV
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
              />
            </label>
          </div>
        </div>

        <div>
          <label htmlFor="csv-paste-area" className="block text-xs font-semibold text-[var(--t-ink)] mb-1.5">
            Or paste comma-separated CSV rows (header + at least 3 numeric rows)
          </label>
          <textarea
            id="csv-paste-area"
            rows={4}
            value={rawCsv}
            onChange={(e) => {
              setRawCsv(e.target.value);
              setAiResult(null);
            }}
            placeholder="Paste header and numeric CSV rows here..."
            className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] p-3 font-mono text-xs text-[var(--t-ink)] placeholder:text-[var(--t-ink-muted)] focus:border-[var(--t-accent)] focus:outline-none"
          />
        </div>

        {parsedCsv && !parsedCsv.valid ? (
          <ErrorBanner title="CSV validation error" message={parsedCsv.error ?? 'Invalid CSV format.'} />
        ) : null}

        {parsedCsv?.valid ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[var(--t-border)] pt-4">
            <div>
              <label htmlFor="corr-x-col" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                X Axis Variable
              </label>
              <select
                id="corr-x-col"
                value={activeX}
                onChange={(e) => {
                  setXCol(e.target.value);
                  setAiResult(null);
                }}
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3 py-2 text-sm text-[var(--t-ink)]"
              >
                {parsedCsv.numericColumns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="corr-y-col" className="block text-xs font-semibold text-[var(--t-ink)] mb-1">
                Y Axis Variable
              </label>
              <select
                id="corr-y-col"
                value={activeY}
                onChange={(e) => {
                  setYCol(e.target.value);
                  setAiResult(null);
                }}
                className="w-full rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-canvas)] px-3 py-2 text-sm text-[var(--t-ink)]"
              >
                {parsedCsv.numericColumns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}
      </div>

      {!rawCsv.trim() ? (
        <EmptyState
          title="No CSV dataset loaded"
          description="Upload a CSV file or paste your measured tabular data above to compute Pearson correlation and plot the linear trend."
        />
      ) : null}

      {stats ? (
        <div className="space-y-5">
          {/* Quantitative Readouts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
              <p className="text-xs text-[var(--t-ink-muted)]">Sample size (n)</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[var(--t-ink)]">{stats.n}</p>
            </div>
            <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
              <p className="text-xs text-[var(--t-ink-muted)]">Pearson r</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[var(--t-accent-text)]">
                {stats.pearsonR.toFixed(4)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
              <p className="text-xs text-[var(--t-ink-muted)]">Coefficient R²</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[var(--t-ink)]">
                {stats.rSquared.toFixed(4)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4">
              <p className="text-xs text-[var(--t-ink-muted)]">Linear slope</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-[var(--t-secondary)]">
                {stats.slope >= 0 ? `+${stats.slope}` : stats.slope}
              </p>
            </div>
          </div>

          {/* Scatter Plot + Trend Line */}
          <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">
                  {stats.xLabel} vs {stats.yLabel}
                </h3>
                <p className="text-xs font-mono tabular-nums text-[var(--t-ink-muted)]">
                  y = {stats.slope}x {stats.intercept >= 0 ? `+ ${stats.intercept}` : `- ${Math.abs(stats.intercept)}`}
                  {stats.pApprox !== null ? ` · approx. two-tailed p = ${stats.pApprox}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleExplain()}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--t-border-strong)] bg-[var(--t-surface-tint)] px-4 py-2 text-xs font-semibold text-[var(--t-ink)] hover:border-[var(--t-accent)] disabled:opacity-50 whitespace-nowrap self-start"
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--t-secondary)]" aria-hidden="true" />
                {aiLoading ? 'Explaining...' : 'Explain result with Gemini'}
              </button>
            </div>

            <div className="h-[320px] w-full" data-testid="correlation-chart">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart margin={{ top: 16, right: 20, bottom: 20, left: 10 }}>
                  <CartesianGrid stroke="var(--t-border)" strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    dataKey="x"
                    name={stats.xLabel}
                    domain={['auto', 'auto']}
                    tick={{ fill: 'var(--t-ink)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    label={{ value: stats.xLabel, position: 'insideBottom', offset: -10, fill: 'var(--t-ink)', fontSize: 12 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    name={stats.yLabel}
                    domain={['auto', 'auto']}
                    tick={{ fill: 'var(--t-ink)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    label={{ value: stats.yLabel, angle: -90, position: 'insideLeft', fill: 'var(--t-ink)', fontSize: 12 }}
                  />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3', stroke: 'var(--t-ink-muted)' }}
                    contentStyle={{
                      backgroundColor: 'var(--t-surface)',
                      border: '1px solid var(--t-border-strong)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono',
                      color: 'var(--t-ink)',
                    }}
                  />
                  <Scatter name="Observed data" data={stats.points} fill="var(--t-ink)" />
                  <Line
                    name="OLS trend line"
                    data={stats.trendLine}
                    dataKey="y"
                    stroke="var(--t-accent)"
                    strokeWidth={2.2}
                    dot={false}
                    activeDot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-[var(--t-warn-border)] bg-[var(--t-warn-bg)] p-3 text-xs text-[var(--t-ink)]">
              <AlertCircle className="w-4 h-4 text-[var(--t-warn)] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Statistical note:</strong> Correlation is not causation. Observed linear
                association in uploaded CSV values does not prove temperature or environmental shifts
                caused disease incidence without controlled experimental validation.
              </span>
            </div>
          </div>

          {aiLoading ? <LoadingSkeleton rows={2} label="Summarizing computed statistics with Gemini..." /> : null}
          {aiError ? <ErrorBanner title="Gemini explanation error" message={aiError} onRetry={() => void handleExplain()} /> : null}
          {aiResult ? (
            <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-tint)] p-5 space-y-2">
              <h4 className="font-display text-base font-semibold text-[var(--t-ink)]">
                Plain-Language Statistical Summary
              </h4>
              <p className="text-sm text-[var(--t-ink)] leading-relaxed">{aiResult.explanation}</p>
              <p className="text-xs text-[var(--t-ink-muted)]">{aiResult.caveat}</p>
              <AiDisclaimerNote />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
