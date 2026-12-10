import type { CorrelationPoint, CorrelationStats } from '../types/research';

export interface ParsedCsvData {
  valid: boolean;
  headers: string[];
  numericColumns: string[];
  rows: Array<Record<string, string | number>>;
  rowCount: number;
  error?: string;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseAndValidateCsv(rawCsv: string): ParsedCsvData {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 4) {
    return {
      valid: false,
      headers: [],
      numericColumns: [],
      rows: [],
      rowCount: 0,
      error: 'CSV must include a header row and at least 3 data rows to compute correlation.',
    };
  }

  const headers = splitCsvLine(lines[0]).map((h, idx) => h || `Column_${idx + 1}`);
  if (headers.length < 2) {
    return {
      valid: false,
      headers,
      numericColumns: [],
      rows: [],
      rowCount: 0,
      error: 'CSV must contain at least 2 comma-separated columns.',
    };
  }

  const rows: Array<Record<string, string | number>> = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    if (cells.length !== headers.length) {
      return {
        valid: false,
        headers,
        numericColumns: [],
        rows: [],
        rowCount: 0,
        error: `Row ${i + 1} has ${cells.length} column(s), expected ${headers.length}.`,
      };
    }

    const rowObj: Record<string, string | number> = {};
    headers.forEach((header, idx) => {
      const val = cells[idx];
      const num = Number(val);
      rowObj[header] = val !== '' && Number.isFinite(num) ? num : val;
    });
    rows.push(rowObj);
  }

  const numericColumns = headers.filter((header) => {
    let validNums = 0;
    for (const row of rows) {
      if (typeof row[header] === 'number' && Number.isFinite(row[header] as number)) {
        validNums++;
      }
    }
    return validNums >= 3;
  });

  if (numericColumns.length < 2) {
    return {
      valid: false,
      headers,
      numericColumns,
      rows,
      rowCount: rows.length,
      error: 'At least 2 numeric columns with 3 or more valid numeric rows are required.',
    };
  }

  return {
    valid: true,
    headers,
    numericColumns,
    rows,
    rowCount: rows.length,
  };
}

/**
 * Computes Pearson r, R^2, OLS linear regression trend line, and approximate two-tailed p-value.
 */
export function computePearsonCorrelation(
  rows: Array<Record<string, string | number>>,
  xLabel: string,
  yLabel: string
): CorrelationStats | null {
  const points: CorrelationPoint[] = [];

  rows.forEach((row, index) => {
    const xVal = row[xLabel];
    const yVal = row[yLabel];
    if (
      typeof xVal === 'number' &&
      typeof yVal === 'number' &&
      Number.isFinite(xVal) &&
      Number.isFinite(yVal)
    ) {
      points.push({ x: xVal, y: yVal, rowIndex: index + 1 });
    }
  });

  const n = points.length;
  if (n < 3) return null;

  let sumX = 0;
  let sumY = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const pt of points) {
    sumX += pt.x;
    sumY += pt.y;
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  const meanX = sumX / n;
  const meanY = sumY / n;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const pt of points) {
    const dx = pt.x - meanX;
    const dy = pt.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  if (sxx === 0 || syy === 0) {
    return {
      xLabel,
      yLabel,
      n,
      pearsonR: 0,
      rSquared: 0,
      slope: 0,
      intercept: meanY,
      meanX,
      meanY,
      minX,
      maxX,
      minY,
      maxY,
      pApprox: null,
      points,
      trendLine: [
        { x: minX, y: meanY },
        { x: maxX, y: meanY },
      ],
    };
  }

  const rawR = sxy / Math.sqrt(sxx * syy);
  const pearsonR = Math.max(-1, Math.min(1, Number(rawR.toFixed(4))));
  const rSquared = Number((pearsonR * pearsonR).toFixed(4));
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;

  // Approximate p-value via Fisher z-transform normal approximation (valid heuristic for n >= 4)
  let pApprox: number | null = null;
  if (n > 3 && Math.abs(rawR) < 0.999999) {
    const z = 0.5 * Math.log((1 + rawR) / (1 - rawR));
    const se = 1 / Math.sqrt(n - 3);
    const zScore = Math.abs(z / se);
    // Complementary error function approximation
    pApprox = Number((2 * (1 - normalCdf(zScore))).toFixed(4));
  } else if (n > 3 && Math.abs(rawR) >= 0.999999) {
    pApprox = 0;
  }

  return {
    xLabel,
    yLabel,
    n,
    pearsonR,
    rSquared,
    slope: Number(slope.toFixed(4)),
    intercept: Number(intercept.toFixed(4)),
    meanX: Number(meanX.toFixed(3)),
    meanY: Number(meanY.toFixed(3)),
    minX,
    maxX,
    minY,
    maxY,
    pApprox,
    points,
    trendLine: [
      { x: minX, y: Number((slope * minX + intercept).toFixed(4)) },
      { x: maxX, y: Number((slope * maxX + intercept).toFixed(4)) },
    ],
  };
}

function normalCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const prob =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - prob : prob;
}
