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
    <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
      <div className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-2xs focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 sm:min-h-[36px] sm:flex-initial dark:border-slate-700 dark:bg-slate-900">
        <input
          type="number"
          inputMode="decimal"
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
          className="font-mono-num w-12 min-w-0 flex-1 bg-transparent text-right text-base font-semibold text-slate-900 outline-none sm:w-14 sm:flex-initial sm:text-sm dark:text-slate-100"
        />
        <span className="ml-1.5 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-400">
          / {formatInputNum(safeMax)}
        </span>
      </div>

      <span className="shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400" aria-hidden="true">
        ⇄
      </span>

      <div className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 focus-within:border-teal-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/20 sm:min-h-[36px] sm:flex-initial dark:border-slate-700 dark:bg-slate-800/80 dark:focus-within:bg-slate-900">
        <input
          type="number"
          inputMode="decimal"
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
          className="font-mono-num w-12 min-w-0 flex-1 bg-transparent text-right text-base font-semibold text-slate-800 outline-none sm:w-13 sm:flex-initial sm:text-sm dark:text-slate-100"
        />
        <span className="ml-1 shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-400">%</span>
      </div>
    </div>
  );
}
