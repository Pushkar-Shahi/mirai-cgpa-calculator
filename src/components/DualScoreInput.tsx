import { useEffect, useState } from 'react';
import { clamp } from '../lib/cgpaEngine';

interface DualScoreInputProps {
  rawMarks: number;
  maxWeight: number;
  onChangeRawMarks: (nextRawMarks: number) => void;
  ariaLabelPrefix: string;
}

function formatInputNum(num: number): string {
  const rounded = Math.round(num * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Synced dual input allowing entry in either raw marks (0..maxWeight)
 * or percentage (0..100%), without fighting cursor edits while focused.
 */
export function DualScoreInput({
  rawMarks,
  maxWeight,
  onChangeRawMarks,
  ariaLabelPrefix,
}: DualScoreInputProps) {
  const safeMax = Math.max(0, maxWeight);
  const currentPercent = safeMax > 0 ? (rawMarks / safeMax) * 100 : 0;

  const [rawDraft, setRawDraft] = useState(() => formatInputNum(rawMarks));
  const [pctDraft, setPctDraft] = useState(() => formatInputNum(currentPercent));
  const [focusedField, setFocusedField] = useState<'raw' | 'pct' | null>(null);

  useEffect(() => {
    if (focusedField !== 'raw') {
      setRawDraft(formatInputNum(rawMarks));
    }
    if (focusedField !== 'pct') {
      setPctDraft(formatInputNum(currentPercent));
    }
  }, [rawMarks, currentPercent, focusedField]);

  const handleRawChange = (val: string) => {
    setRawDraft(val);
    if (val.trim() === '') {
      onChangeRawMarks(0);
      setPctDraft('0');
      return;
    }
    const parsed = Number(val);
    if (!Number.isNaN(parsed)) {
      const clamped = clamp(parsed, 0, safeMax);
      onChangeRawMarks(clamped);
      const nextPct = safeMax > 0 ? (clamped / safeMax) * 100 : 0;
      setPctDraft(formatInputNum(nextPct));
    }
  };

  const handlePctChange = (val: string) => {
    setPctDraft(val);
    if (val.trim() === '') {
      onChangeRawMarks(0);
      setRawDraft('0');
      return;
    }
    const parsed = Number(val);
    if (!Number.isNaN(parsed)) {
      const clampedPct = clamp(parsed, 0, 100);
      const nextRaw = (clampedPct / 100) * safeMax;
      onChangeRawMarks(nextRaw);
      setRawDraft(formatInputNum(nextRaw));
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-2xs focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900">
        <input
          type="number"
          min={0}
          max={safeMax}
          step="any"
          aria-label={`${ariaLabelPrefix} raw marks`}
          value={rawDraft}
          onFocus={() => setFocusedField('raw')}
          onBlur={() => {
            setFocusedField(null);
            setRawDraft(formatInputNum(rawMarks));
          }}
          onChange={(e) => handleRawChange(e.target.value)}
          className="font-mono-num w-14 bg-transparent text-right text-sm font-semibold text-slate-900 outline-none dark:text-slate-100"
        />
        <span className="ml-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
          / {formatInputNum(safeMax)}
        </span>
      </div>

      <span className="text-xs font-medium text-slate-400">⇄</span>

      <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 focus-within:border-teal-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800/80 dark:focus-within:bg-slate-900">
        <input
          type="number"
          min={0}
          max={100}
          step="any"
          aria-label={`${ariaLabelPrefix} percentage`}
          value={pctDraft}
          onFocus={() => setFocusedField('pct')}
          onBlur={() => {
            setFocusedField(null);
            setPctDraft(formatInputNum(currentPercent));
          }}
          onChange={(e) => handlePctChange(e.target.value)}
          className="font-mono-num w-13 bg-transparent text-right text-sm font-semibold text-slate-700 outline-none dark:text-slate-200"
        />
        <span className="ml-1 text-xs font-semibold text-slate-400 dark:text-slate-500">%</span>
      </div>
    </div>
  );
}
