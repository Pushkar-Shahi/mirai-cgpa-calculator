import type { ClassCsvData, ClassCsvEntry, GradedCsvRow } from '../types/cgpa';
import { clamp } from './cgpaEngine';

export interface ParsedCsvGrid {
  headers: string[];
  rows: string[][];
  hasHeader: boolean;
  detectedScoreCol: number;
  detectedLabelCol: number | null;
  suggestedMaxMarks: number;
}

function detectDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 5).join('\n');
  const tabCount = (sample.match(/\t/g) ?? []).length;
  const commaCount = (sample.match(/,/g) ?? []).length;
  const semiCount = (sample.match(/;/g) ?? []).length;
  if (tabCount > commaCount && tabCount >= semiCount) return '\t';
  if (semiCount > commaCount) return ';';
  return ',';
}

/** Splits a single CSV line respecting double-quoted values. */
function parseDelimitedLine(line: string, delimiter: string): string[] {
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
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseNumericCell(cell: string): number | null {
  const cleaned = cell.replace(/%$/, '').replace(/,/g, '').trim();
  if (cleaned === '') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Parses CSV/TSV/whitespace-separated text into normalized rows and detects
 * score and student label columns automatically.
 */
export function parseRawCsvGrid(rawText: string): ParsedCsvGrid | null {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return null;

  const delimiter = detectDelimiter(lines);
  const parsedLines = lines.map((line) => parseDelimitedLine(line, delimiter));
  const maxCols = Math.max(...parsedLines.map((r) => r.length));
  const normalizedRows = parsedLines.map((row) =>
    Array.from({ length: maxCols }, (_, i) => row[i] ?? '')
  );

  // Determine if row 0 is a header: if >= 1 cell is non-numeric AND row 1 has numeric content
  const firstRow = normalizedRows[0];
  const hasAnyNonNumericInRow0 = firstRow.some((cell) => cell !== '' && parseNumericCell(cell) === null);
  const hasHeader = normalizedRows.length > 1 && hasAnyNonNumericInRow0;

  const headers = hasHeader
    ? firstRow.map((h, i) => h || `Column ${i + 1}`)
    : Array.from({ length: maxCols }, (_, i) => (maxCols === 1 ? 'Marks' : `Column ${i + 1}`));

  const dataRows = hasHeader ? normalizedRows.slice(1) : normalizedRows;
  if (dataRows.length === 0) return null;

  // Score each column to locate marks and optional student name
  let detectedScoreCol = 0;
  let bestScoreRank = -Infinity;
  let detectedLabelCol: number | null = null;
  let bestLabelRank = -Infinity;

  for (let col = 0; col < maxCols; col++) {
    const header = headers[col].toLowerCase();
    let numericCount = 0;
    let nonEmptyCount = 0;
    let maxVal = 0;

    for (const row of dataRows) {
      const cell = row[col];
      if (!cell) continue;
      nonEmptyCount++;
      const parsed = parseNumericCell(cell);
      if (parsed !== null) {
        numericCount++;
        if (parsed > maxVal) maxVal = parsed;
      }
    }

    const numericRatio = nonEmptyCount > 0 ? numericCount / nonEmptyCount : 0;

    // Candidate score column
    if (numericRatio >= 0.6) {
      let scoreWeight = numericRatio * 10;
      if (/score|marks|total|pct|percent|points|cgpa/i.test(header)) scoreWeight += 25;
      if (/^(rank|s\.?\s*no|sr\.?\s*no|#|index|id|roll)$/i.test(header.trim())) scoreWeight -= 30;
      // Prefer right-most numeric score column if tie (e.g., Roll, Score)
      scoreWeight += col * 0.1;
      if (scoreWeight > bestScoreRank) {
        bestScoreRank = scoreWeight;
        detectedScoreCol = col;
      }
    }

    // Candidate label column
    if (numericRatio < 0.5) {
      let labelWeight = (1 - numericRatio) * 10;
      if (/name|student|candidate|learner|email|roll|id/i.test(header)) labelWeight += 20;
      if (labelWeight > bestLabelRank) {
        bestLabelRank = labelWeight;
        detectedLabelCol = col;
      }
    }
  }

  // Also allow a numeric roll/ID column as label if no text column exists and maxCols >= 2
  if (detectedLabelCol === null && maxCols >= 2) {
    const altCol = headers.findIndex(
      (h, idx) => idx !== detectedScoreCol && /roll|id|student|name/i.test(h)
    );
    if (altCol >= 0) detectedLabelCol = altCol;
  }

  // Detect max score scale (default 100)
  let observedMax = 0;
  for (const row of dataRows) {
    const val = parseNumericCell(row[detectedScoreCol] ?? '');
    if (val !== null && val > observedMax) observedMax = val;
  }
  const suggestedMaxMarks = observedMax > 100 ? Math.ceil(observedMax / 10) * 10 : 100;

  return {
    headers,
    rows: dataRows,
    hasHeader,
    detectedScoreCol,
    detectedLabelCol,
    suggestedMaxMarks,
  };
}

export function buildClassCsvData(
  grid: ParsedCsvGrid,
  options: {
    fileName: string;
    scoreCol: number;
    labelCol: number | null;
    maxMarks: number;
  }
): ClassCsvData | null {
  const safeMax = Math.max(1, options.maxMarks || 100);
  const rawEntries: ClassCsvEntry[] = [];

  grid.rows.forEach((row, index) => {
    const num = parseNumericCell(row[options.scoreCol] ?? '');
    if (num === null) return;
    const normalizedScore = clamp(Math.round(((num / safeMax) * 100) * 100) / 100, 0, 100);
    const labelRaw =
      options.labelCol !== null ? (row[options.labelCol] ?? '').trim() : '';
    rawEntries.push({
      id: `csv-row-${index + 1}`,
      label: labelRaw || `Student #${index + 1}`,
      score: normalizedScore,
    });
  });

  if (rawEntries.length === 0) return null;

  // Sort strictly descending by score
  const sorted = [...rawEntries].sort((a, b) => b.score - a.score);

  return {
    fileName: options.fileName || 'class-marks.csv',
    uploadedAt: Date.now(),
    maxMarks: safeMax,
    entries: sorted,
  };
}

function escapeCsvCell(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function generateGradedCsvExport(rows: GradedCsvRow[]): string {
  const header = 'Rank,Student,Score_Percent,Top_Percentile,Grade,CGPA,Status';
  const lines = rows.map((r) =>
    [
      String(r.rank),
      escapeCsvCell(r.label),
      r.score.toFixed(2),
      r.topPercentile.toFixed(2),
      r.grade,
      r.cgpa.toFixed(1),
      r.isFailOverride ? 'Fail Override (<40%)' : 'Rubric Graded',
    ].join(',')
  );
  return [header, ...lines].join('\n');
}

export function createSampleClassCsvText(courseName = 'Mirai Course'): string {
  const scores = [
    94.5, 92.0, 90.5, 89.0, 87.5, 86.0, 84.5, 83.0, 81.5, 80.0,
    78.5, 77.0, 75.5, 74.0, 72.5, 71.0, 69.5, 68.0, 66.5, 65.0,
    63.5, 62.0, 60.5, 59.0, 57.5, 56.0, 54.0, 52.0, 50.0, 47.5,
    45.0, 42.0, 38.5, 34.0,
  ];
  const prefix = courseName.split(/\s+/)[0] || 'Batch';
  const rows = scores.map((s, i) => `${prefix} Student ${String(i + 1).padStart(2, '0')},${s.toFixed(1)}`);
  return ['Student,Marks', ...rows].join('\n');
}
