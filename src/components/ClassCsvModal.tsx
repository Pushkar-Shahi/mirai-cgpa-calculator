import { useEffect, useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, Sparkles, Upload, X } from 'lucide-react';
import { clamp, evaluateClassCsvDistribution } from '../lib/cgpaEngine';
import {
  buildClassCsvData,
  createSampleClassCsvText,
  parseRawCsvGrid,
} from '../lib/csvParser';
import { getGradeBadgeClasses } from '../lib/gradeStyles';
import type { ClassCsvData, Course } from '../types/cgpa';
import { NumericDraftInput } from './NumericDraftInput';

interface ClassCsvModalProps {
  course: Course;
  onSaveCsv: (csv: ClassCsvData) => void;
  onClearCsv?: () => void;
  onClose: () => void;
}

function existingCsvToText(csv: ClassCsvData): string {
  const lines = csv.entries.map((e) => `${e.label},${e.score}`);
  return ['Student,Marks', ...lines].join('\n');
}

export function ClassCsvModal({ course, onSaveCsv, onClearCsv, onClose }: ClassCsvModalProps) {
  const [fileName, setFileName] = useState(
    () => course.classCsv?.fileName ?? `${course.code.toLowerCase()}-marks.csv`
  );
  const [rawText, setRawText] = useState(() =>
    course.classCsv ? existingCsvToText(course.classCsv) : ''
  );
  const [scoreCol, setScoreCol] = useState<number>(1);
  const [labelCol, setLabelCol] = useState<number | null>(0);
  const [maxMarks, setMaxMarks] = useState<number>(() => course.classCsv?.maxMarks ?? 100);
  const [selfEntryId, setSelfEntryId] = useState<string>(
    () => course.classCsv?.selfEntryId ?? ''
  );
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    textareaRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const parsedGrid = useMemo(() => parseRawCsvGrid(rawText), [rawText]);

  // Sync detected columns whenever a new CSV grid is loaded
  useEffect(() => {
    if (!parsedGrid) return;
    setScoreCol(parsedGrid.detectedScoreCol);
    setLabelCol(parsedGrid.detectedLabelCol);
    setMaxMarks(parsedGrid.suggestedMaxMarks);
  }, [parsedGrid]);

  const previewCsv = useMemo(() => {
    if (!parsedGrid) return null;
    const safeScoreCol = clamp(scoreCol, 0, Math.max(0, parsedGrid.headers.length - 1));
    const safeLabelCol =
      labelCol !== null && labelCol >= 0 && labelCol < parsedGrid.headers.length
        ? labelCol
        : null;
    const built = buildClassCsvData(parsedGrid, {
      fileName,
      scoreCol: safeScoreCol,
      labelCol: safeLabelCol,
      maxMarks,
    });
    if (!built) return null;
    const validSelf =
      selfEntryId && built.entries.some((e) => e.id === selfEntryId) ? selfEntryId : undefined;
    return { ...built, selfEntryId: validSelf };
  }, [parsedGrid, scoreCol, labelCol, maxMarks, fileName, selfEntryId]);

  const previewEvaluation = useMemo(
    () => (previewCsv ? evaluateClassCsvDistribution(previewCsv) : null),
    [previewCsv]
  );

  const handleFile = async (file: File) => {
    const text = await file.text();
    setFileName(file.name);
    setRawText(text);
    setSelfEntryId('');
  };

  const handleLoadSample = () => {
    setFileName(`${course.code.toLowerCase()}-sample.csv`);
    setRawText(createSampleClassCsvText(course.name));
    setSelfEntryId('');
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewCsv) return;
    onSaveCsv(previewCsv);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-[#0f172a]">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-300">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="csv-modal-title" className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                Upload Class Marks CSV · {course.code}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Ranks {course.name} against real descending class marks (Slide 15 rubric)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV upload modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:h-9 sm:w-9 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleConfirm}
          className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-5"
        >
          {/* File Dropzone + Sample */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={`flex flex-col items-center justify-between gap-3 rounded-xl border-2 border-dashed p-4 transition sm:flex-row ${
              isDragging
                ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/10'
                : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/50'
            }`}
          >
            <div className="text-center sm:text-left">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Drop a `.csv` / `.tsv` file here, or paste from Excel / Sheets below
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Supports single-column marks or multi-column sheets (auto-sorted descending)
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0f1e36] px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-slate-800 md:min-h-[34px] dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Choose CSV File
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 md:min-h-[34px] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                Load Sample {course.code} CSV
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/plain"
                aria-label="Upload class marks CSV file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Paste CSV Textarea */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor="csv-paste-textarea"
                className="text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                CSV / Marks Data ({fileName})
              </label>
              {rawText && (
                <button
                  type="button"
                  onClick={() => {
                    setRawText('');
                    setSelfEntryId('');
                  }}
                  className="text-xs font-semibold text-rose-700 hover:underline dark:text-rose-300"
                >
                  Clear Text
                </button>
              )}
            </div>
            <textarea
              ref={textareaRef}
              id="csv-paste-textarea"
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={'Paste marks here (e.g.\nStudent,Marks\nAarav,94.5\nDiya,91.0\n...\nor just a column of numbers: 94.5, 91, 88...)'}
              className="font-mono-num w-full rounded-xl border border-slate-200 bg-white p-3 text-base text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {/* Column Mapping & Self Row Selector */}
          {parsedGrid && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900/60">
              <div>
                <label
                  htmlFor="csv-score-col"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Score / Marks Column
                </label>
                <select
                  id="csv-score-col"
                  value={scoreCol}
                  onChange={(e) => setScoreCol(Number(e.target.value))}
                  className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900 outline-none focus:border-teal-500 sm:min-h-[34px] sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {parsedGrid.headers.map((h, idx) => (
                    <option key={`${h}-${idx}`} value={idx}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="csv-label-col"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Student Name / ID Column
                </label>
                <select
                  id="csv-label-col"
                  value={labelCol === null ? 'none' : String(labelCol)}
                  onChange={(e) =>
                    setLabelCol(e.target.value === 'none' ? null : Number(e.target.value))
                  }
                  className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900 outline-none focus:border-teal-500 sm:min-h-[34px] sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="none">None (Auto: Student #1, #2…)</option>
                  {parsedGrid.headers.map((h, idx) => (
                    <option key={`${h}-${idx}`} value={idx}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="csv-max-marks"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Out of Max Marks
                </label>
                <NumericDraftInput
                  id="csv-max-marks"
                  value={maxMarks}
                  min={1}
                  max={10000}
                  step="any"
                  decimals={1}
                  ariaLabel="Out of max marks"
                  onChangeValue={(val) => setMaxMarks(Math.max(1, val))}
                  className="font-mono-num min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right text-base font-bold text-slate-900 outline-none focus:border-teal-500 sm:min-h-[34px] sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {previewCsv && previewCsv.entries.length > 0 && (
                <div className="sm:col-span-3">
                  <label
                    htmlFor="csv-self-row"
                    className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Optional: I am listed in this CSV (replaces my old row when testing scores)
                  </label>
                  <select
                    id="csv-self-row"
                    value={selfEntryId}
                    onChange={(e) => setSelfEntryId(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 outline-none focus:border-teal-500 sm:min-h-[34px] sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="">Compare my live score against all {previewCsv.entries.length} rows</option>
                    {previewCsv.entries.map((entry, idx) => (
                      <option key={entry.id} value={entry.id}>
                        #{idx + 1} — {entry.label} ({entry.score.toFixed(1)}%)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Live Preview */}
          {previewCsv && previewEvaluation ? (
            <div className="rounded-xl border border-teal-200/80 bg-teal-50/40 p-3.5 dark:border-teal-500/25 dark:bg-teal-500/5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-teal-800 dark:text-teal-200">
                  Parsed {previewCsv.entries.length} students (sorted descending)
                </span>
                <span className="font-mono-num text-slate-600 dark:text-slate-300">
                  Top: {previewCsv.entries[0].score.toFixed(1)}% • Bottom:{' '}
                  {previewCsv.entries[previewCsv.entries.length - 1].score.toFixed(1)}%
                </span>
              </div>

              <div className="mt-2.5 space-y-1.5">
                {previewEvaluation.leaderboard.slice(0, 5).map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-xs shadow-2xs dark:bg-slate-900/80"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-slate-600 dark:text-slate-300">
                        #{row.rank}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {row.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {row.score.toFixed(1)}%
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${getGradeBadgeClasses(
                          row.grade
                        )}`}
                      >
                        {row.grade} ({row.cgpa.toFixed(1)})
                      </span>
                    </div>
                  </div>
                ))}
                {previewEvaluation.leaderboard.length > 5 && (
                  <p className="pt-1 text-center text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    + {previewEvaluation.leaderboard.length - 5} more rows shown in Class Leaderboard
                  </p>
                )}
              </div>
            </div>
          ) : (
            rawText.trim().length > 0 && (
              <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                Could not find numeric marks in the selected column. Check your delimiter or pick a
                different Score column above.
              </p>
            )
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div>
              {course.classCsv && onClearCsv && (
                <button
                  type="button"
                  onClick={onClearCsv}
                  className="min-h-[44px] rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 md:min-h-[36px] dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                >
                  Remove Saved CSV
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:min-h-[36px] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!previewCsv}
                className="min-h-[44px] rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-45 md:min-h-[36px]"
              >
                Use {course.code} CSV ({previewCsv?.entries.length ?? 0} students)
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
