import { useEffect, useState } from 'react';
import { clamp } from '../lib/cgpaEngine';

interface NumericDraftInputProps {
  id?: string;
  value: number;
  min: number;
  max: number;
  step?: string | number;
  decimals?: number;
  ariaLabel?: string;
  className?: string;
  onChangeValue: (nextValue: number) => void;
}

function formatClean(num: number, decimals: number): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(num * factor) / factor;
  return String(rounded);
}

/**
 * Controlled numeric input with local draft buffering while focused,
 * preventing cursor jumps or swallowed decimal points when typing (e.g. "8.77").
 */
export function NumericDraftInput({
  id,
  value,
  min,
  max,
  step = 'any',
  decimals = 2,
  ariaLabel,
  className,
  onChangeValue,
}: NumericDraftInputProps) {
  const [draft, setDraft] = useState(() => formatClean(value, decimals));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(formatClean(value, decimals));
    }
  }, [value, decimals, isFocused]);

  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      min={min}
      max={max}
      step={step}
      aria-label={ariaLabel}
      value={draft}
      onFocus={() => setIsFocused(true)}
      onBlur={() => {
        setIsFocused(false);
        const parsed = parseFloat(draft);
        const committed = Number.isNaN(parsed) ? min : clamp(parsed, min, max);
        onChangeValue(committed);
        setDraft(formatClean(committed, decimals));
      }}
      onChange={(e) => {
        const nextStr = e.target.value;
        setDraft(nextStr);
        if (nextStr.trim() === '') {
          onChangeValue(min);
          return;
        }
        const parsed = parseFloat(nextStr);
        if (!Number.isNaN(parsed)) {
          onChangeValue(clamp(parsed, min, max));
        }
      }}
      className={className}
    />
  );
}
