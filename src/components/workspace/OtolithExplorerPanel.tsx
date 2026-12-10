import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Info } from 'lucide-react';
import { simulateOtolithRings } from '../../utils/otolithSim';

export function OtolithExplorerPanel() {
  const shouldReduceMotion = useReducedMotion();
  const [ageYears, setAgeYears] = useState(5);
  const [meanTempC, setMeanTempC] = useState(14.5);
  const [seasonalContrast, setSeasonalContrast] = useState(0.7);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  const simulation = useMemo(
    () => simulateOtolithRings({ ageYears, meanTempC, seasonalContrast }),
    [ageYears, meanTempC, seasonalContrast]
  );

  // Fit SVG cleanly inside a 360x360 canvas (center 180,180, target max radius ~145)
  const scaleFactor = useMemo(() => {
    const maxAllowed = 144;
    return maxAllowed / Math.max(75, simulation.totalRadius);
  }, [simulation.totalRadius]);

  return (
    <div className="space-y-6">
      {/* Explicit Educational Notice */}
      <div
        role="note"
        className="rounded-xl border border-[var(--t-warn-border)] bg-[var(--t-warn-bg)] p-4 flex items-start gap-3"
      >
        <Info className="w-5 h-5 text-[var(--t-warn)] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-[var(--t-ink)]">
            Educational simulation, not measured data
          </p>
          <p className="text-xs text-[var(--t-ink)] opacity-90 mt-0.5 leading-relaxed">
            This interactive model demonstrates how fish sagittal otolith annuli (opaque summer zones
            and translucent winter checks) respond conceptually to age and thermal regimes. Do not use
            these values for stock assessment or age-reading calibration.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Controls & Readouts */}
        <div className="lg:col-span-5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[var(--t-ink)]">Otolith Explorer</h2>
            <p className="mt-1 text-sm text-[var(--t-ink-muted)]">
              Adjust age and thermal conditions to inspect simulated calcium carbonate growth increments.
            </p>
          </div>

          <div className="space-y-4 border-t border-[var(--t-border)] pt-4">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--t-ink)] mb-1.5">
                <label htmlFor="otolith-age">Simulated Fish Age</label>
                <span className="font-mono tabular-nums text-[var(--t-accent-text)]">{ageYears} year(s)</span>
              </div>
              <input
                id="otolith-age"
                type="range"
                min={1}
                max={15}
                step={1}
                value={ageYears}
                onChange={(e) => {
                  setAgeYears(Number(e.target.value));
                  setSelectedYear(null);
                }}
                className="w-full accent-[var(--t-accent)]"
              />
              <div className="flex justify-between text-[11px] font-mono text-[var(--t-ink-muted)]">
                <span>1 yr</span>
                <span>15 yrs</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--t-ink)] mb-1.5">
                <label htmlFor="otolith-temp">Mean Water Temperature</label>
                <span className="font-mono tabular-nums text-[var(--t-secondary)]">{meanTempC.toFixed(1)} °C</span>
              </div>
              <input
                id="otolith-temp"
                type="range"
                min={4}
                max={28}
                step={0.5}
                value={meanTempC}
                onChange={(e) => setMeanTempC(Number(e.target.value))}
                className="w-full accent-[var(--t-secondary)]"
              />
              <div className="flex justify-between text-[11px] font-mono text-[var(--t-ink-muted)]">
                <span>4 °C (Polar)</span>
                <span>14.5 °C (Optimum)</span>
                <span>28 °C (Warm)</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--t-ink)] mb-1.5">
                <label htmlFor="otolith-contrast">Seasonal Thermal Contrast</label>
                <span className="font-mono tabular-nums text-[var(--t-ink)]">{Math.round(seasonalContrast * 100)}%</span>
              </div>
              <input
                id="otolith-contrast"
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={seasonalContrast}
                onChange={(e) => setSeasonalContrast(Number(e.target.value))}
                className="w-full accent-[var(--t-ink)]"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--t-ink-muted)]">Simulated Annuli Count</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--t-ink)]">{simulation.rings.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--t-ink-muted)]">Relative Radius Index</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--t-ink)]">{simulation.totalRadius} units</span>
            </div>
            <p className="pt-2 border-t border-[var(--t-border)] text-[var(--t-ink-muted)] leading-relaxed">
              {simulation.growthRegimeNote}.
            </p>
          </div>
        </div>

        {/* Right: Interactive Otolith Cross-Section Stage */}
        <div className="lg:col-span-7 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[var(--t-ink)]">
              Sagittal Section Diagram (Simulated)
            </h3>
            <span className="text-xs font-mono text-[var(--t-ink-muted)]">
              Select a ring or year row to inspect increment
            </span>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="w-full max-w-[340px] shrink-0 space-y-2">
              <svg
                viewBox="0 0 360 360"
                className="w-full h-auto"
                role="img"
                aria-label={`Simulated fish otolith showing ${simulation.rings.length} annual rings`}
              >
                <rect x="0" y="0" width="360" height="360" rx="12" fill="var(--t-surface-alt)" stroke="var(--t-border)" />

                {[...simulation.rings].reverse().map((ring) => {
                  const rOuter = ring.outerRadius * scaleFactor;
                  const rOpaque = ring.opaqueRadius * scaleFactor;
                  const isSelected = selectedYear === ring.year;

                  return (
                    <g
                      key={ring.year}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      aria-label={`Year ${ring.year}, width ${ring.incrementWidth.toFixed(2)}`}
                      onClick={() => setSelectedYear(ring.year)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedYear(ring.year);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <motion.ellipse
                        cx={180}
                        cy={180}
                        rx={rOuter}
                        ry={rOuter * 0.78}
                        fill={isSelected ? 'var(--t-accent)' : 'var(--t-secondary-bg)'}
                        fillOpacity={isSelected ? 0.38 : 0.78}
                        stroke="var(--t-ink)"
                        strokeWidth={isSelected ? 2 : 1.1}
                        initial={shouldReduceMotion ? false : { scale: 0.96 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.2 }}
                      />
                      <ellipse
                        cx={180}
                        cy={180}
                        rx={rOpaque}
                        ry={rOpaque * 0.78}
                        fill="var(--t-surface)"
                        stroke="var(--t-ink)"
                        strokeOpacity="0.35"
                        strokeWidth="0.7"
                        strokeDasharray="2 2"
                      />
                    </g>
                  );
                })}

                <ellipse
                  cx={180}
                  cy={180}
                  rx={14 * scaleFactor}
                  ry={14 * scaleFactor * 0.78}
                  fill="var(--t-ink)"
                />
              </svg>
              <p className="text-[11px] font-mono text-[var(--t-ink-muted)] text-center leading-relaxed">
                Educational simulation · core = primordium · shaded bands = winter checks
              </p>
            </div>

            {/* Ring-by-ring Increment Breakdown */}
            <div className="w-full max-h-[320px] overflow-y-auto rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-alt)] p-3">
              <p className="text-xs font-semibold text-[var(--t-ink)] mb-2">Annual Increment Table</p>
              <table className="w-full text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--t-border)] text-[var(--t-ink-muted)] text-left">
                    <th className="py-1">Year</th>
                    <th className="py-1 text-right">Width</th>
                    <th className="py-1 text-right">Cumulative</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--t-border)]">
                  {simulation.rings.map((ring) => {
                    const isSelected = selectedYear === ring.year;
                    return (
                      <tr
                        key={ring.year}
                        className={isSelected ? 'bg-[var(--t-surface-tint)] font-semibold' : 'hover:bg-[var(--t-surface)]'}
                      >
                        <td className="py-1">
                          <button
                            type="button"
                            onClick={() => setSelectedYear(ring.year)}
                            aria-pressed={isSelected}
                            className="w-full text-left py-0.5 text-[var(--t-ink)] hover:underline underline-offset-2"
                          >
                            Year {ring.year}
                          </button>
                        </td>
                        <td className="py-1.5 text-right">{ring.incrementWidth.toFixed(2)}</td>
                        <td className="py-1.5 text-right">{ring.outerRadius.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
