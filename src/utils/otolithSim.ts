export interface OtolithParams {
  ageYears: number;
  meanTempC: number;
  seasonalContrast: number; // 0.2 to 1.0
}

export interface OtolithRing {
  year: number;
  innerRadius: number;
  outerRadius: number;
  opaqueRadius: number;
  incrementWidth: number;
  thermalFactor: number;
}

export interface OtolithSimulationResult {
  rings: OtolithRing[];
  totalRadius: number;
  estimatedLengthIndex: number;
  growthRegimeNote: string;
}

/**
 * Educational growth-ring model for sagittal fish otolith increments.
 * Uses an asymptotic somatic growth curve modulated by a thermal optimum (~14°C).
 * Clearly marked in UI as an educational simulation, not measured data.
 */
export function simulateOtolithRings(params: OtolithParams): OtolithSimulationResult {
  const age = Math.max(1, Math.min(20, Math.round(params.ageYears)));
  const temp = Math.max(2, Math.min(30, params.meanTempC));
  const contrast = Math.max(0.2, Math.min(1, params.seasonalContrast));

  // Thermal optimum bell curve centered at 14.5°C
  const thermalDelta = (temp - 14.5) / 9.0;
  const thermalFactor = Math.max(0.38, Math.exp(-0.5 * thermalDelta * thermalDelta));

  const rings: OtolithRing[] = [];
  let currentRadius = 14; // Nucleus / primordium core radius

  for (let year = 1; year <= age; year++) {
    // Annual increment tapers with age (von Bertalanffy-style attenuation)
    const ageAttenuation = 1 / (1 + 0.22 * (year - 1));
    const increment = Number((15.5 * thermalFactor * ageAttenuation).toFixed(2));

    // Warm opaque summer zone vs slower winter translucent check
    const opaqueFraction = Math.min(0.84, Math.max(0.45, 0.78 - contrast * 0.24));
    const opaqueRadius = Number((currentRadius + increment * opaqueFraction).toFixed(2));
    const outerRadius = Number((currentRadius + increment).toFixed(2));

    rings.push({
      year,
      innerRadius: Number(currentRadius.toFixed(2)),
      outerRadius,
      opaqueRadius,
      incrementWidth: increment,
      thermalFactor: Number(thermalFactor.toFixed(2)),
    });

    currentRadius = outerRadius;
  }

  let growthRegimeNote = 'Moderate temperate accretion regime';
  if (temp < 8) {
    growthRegimeNote = 'Cold-water regime: compressed annuli and narrow opaque zones';
  } else if (temp > 21) {
    growthRegimeNote = 'Thermal stress regime: metabolic attenuation narrows annual increments';
  } else if (thermalFactor >= 0.9) {
    growthRegimeNote = 'Optimal thermal window: wide seasonal calcium carbonate deposition';
  }

  return {
    rings,
    totalRadius: Number(currentRadius.toFixed(2)),
    estimatedLengthIndex: Number(((currentRadius - 14) * 1.15).toFixed(1)),
    growthRegimeNote,
  };
}
