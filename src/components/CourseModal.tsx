import { useEffect, useRef, useState } from 'react';
import { Plus, Scale, Trash2, X } from 'lucide-react';
import { createDsaTemplate, createWebDevTemplate } from '../data/presets';
import { clamp } from '../lib/cgpaEngine';
import type { AssessmentComponent, Course } from '../types/cgpa';
import { NumericDraftInput } from './NumericDraftInput';

interface CourseModalProps {
  mode: 'create' | 'edit';
  initialCourse?: Course;
  onSave: (course: Course) => void;
  onClose: () => void;
}

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createEmptyCourse(): Course {
  return {
    id: makeUid('course'),
    code: 'CS-201',
    name: 'New Mirai Course',
    credits: 1.0,
    gradingMode: 'cohort',
    cohortMean: 68,
    cohortStdDev: 12,
    manualPercentile: 20,
    components: [
      {
        id: makeUid('att'),
        name: 'Attendance %',
        kind: 'attendance',
        maxWeight: 10,
        attendancePercent: 85,
        hasMedicalCertificate: false,
      },
      {
        id: makeUid('comp'),
        name: 'Assignments & Labs',
        kind: 'standard',
        maxWeight: 25,
        rawMarks: 20,
      },
      {
        id: makeUid('mid'),
        name: 'Mid-Term Exam',
        kind: 'standard',
        maxWeight: 30,
        rawMarks: 22,
      },
      {
        id: makeUid('fin'),
        name: 'Final Exam',
        kind: 'standard',
        maxWeight: 35,
        rawMarks: 26,
        isFinalExam: true,
      },
    ],
  };
}

export function CourseModal({ mode, initialCourse, onSave, onClose }: CourseModalProps) {
  const [draft, setDraft] = useState<Course>(() =>
    initialCourse ? structuredClone(initialCourse) : createEmptyCourse()
  );
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    nameInputRef.current?.focus();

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

  const totalWeight = draft.components.reduce((sum, c) => sum + Math.max(0, c.maxWeight), 0);

  const applyTemplate = (kind: 'blank' | 'web' | 'dsa') => {
    const base =
      kind === 'web'
        ? createWebDevTemplate({ id: draft.id })
        : kind === 'dsa'
          ? createDsaTemplate({ id: draft.id })
          : createEmptyCourse();

    setDraft({
      ...base,
      id: draft.id,
      components: base.components.map((c) => ({ ...c, id: makeUid('comp') })),
    });
  };

  const updateComponent = (index: number, updater: (c: AssessmentComponent) => AssessmentComponent) => {
    setDraft((prev) => ({
      ...prev,
      components: prev.components.map((comp, idx) => (idx === index ? updater(comp) : comp)),
    }));
  };

  const handleToggleKind = (index: number, nextKind: 'attendance' | 'standard') => {
    updateComponent(index, (comp) => {
      if (comp.kind === nextKind) return comp;
      if (nextKind === 'attendance') {
        return {
          id: comp.id,
          name: comp.name,
          kind: 'attendance',
          maxWeight: comp.maxWeight,
          attendancePercent: 85,
          hasMedicalCertificate: false,
        };
      }
      return {
        id: comp.id,
        name: comp.name,
        kind: 'standard',
        maxWeight: comp.maxWeight,
        rawMarks: Math.round(comp.maxWeight * 0.75 * 10) / 10,
        isFinalExam: false,
      };
    });
  };

  const handleToggleFinalExam = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      components: prev.components.map((comp, idx) => {
        if (comp.kind !== 'standard') return comp;
        return {
          ...comp,
          isFinalExam: idx === index ? !comp.isFinalExam : false,
        };
      }),
    }));
  };

  const handleAddComponent = () => {
    const remaining = Math.max(5, Math.round((100 - totalWeight) * 10) / 10);
    setDraft((prev) => ({
      ...prev,
      components: [
        ...prev.components,
        {
          id: makeUid('comp'),
          name: 'New Assessment',
          kind: 'standard',
          maxWeight: remaining,
          rawMarks: Math.round(remaining * 0.75 * 10) / 10,
          isFinalExam: false,
        },
      ],
    }));
  };

  const handleRemoveComponent = (index: number) => {
    if (draft.components.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      components: prev.components.filter((_, idx) => idx !== index),
    }));
  };

  const handleNormalizeWeights = () => {
    if (totalWeight <= 0) return;
    const scale = 100 / totalWeight;
    setDraft((prev) => {
      const scaled = prev.components.map((c) => {
        const nextMax = Math.round(c.maxWeight * scale * 100) / 100;
        if (c.kind === 'standard') {
          const pct = c.maxWeight > 0 ? c.rawMarks / c.maxWeight : 0;
          return { ...c, maxWeight: nextMax, rawMarks: Math.round(pct * nextMax * 100) / 100 };
        }
        return { ...c, maxWeight: nextMax };
      });
      // Adjust rounding remainder on the last component
      const sum = scaled.reduce((s, c) => s + c.maxWeight, 0);
      const diff = Math.round((100 - sum) * 100) / 100;
      if (scaled.length > 0 && Math.abs(diff) > 0) {
        const last = scaled[scaled.length - 1];
        last.maxWeight = Math.max(0, Math.round((last.maxWeight + diff) * 100) / 100);
        if (last.kind === 'standard') {
          last.rawMarks = Math.min(last.rawMarks, last.maxWeight);
        }
      }
      return { ...prev, components: scaled };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      setError('Course name is required.');
      return;
    }
    if (draft.credits <= 0) {
      setError('Credits must be greater than 0.');
      return;
    }
    if (totalWeight <= 0) {
      setError('Total component weight must be greater than 0.');
      return;
    }
    onSave({
      ...draft,
      name: draft.name.trim(),
      code: draft.code.trim() || 'COURSE',
      credits: clamp(draft.credits, 0.25, 20),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-[#0f172a]">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
          <div>
            <h2 id="course-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
              {mode === 'create' ? 'Add Custom Mirai Track Course' : `Edit Scheme: ${draft.name}`}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Configure course credits and assessment weights (recommended sum: 100 marks)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:h-9 sm:w-9 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:space-y-5 sm:px-6 sm:py-5">
          {mode === 'create' && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-900/70">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Quick Scheme:
              </span>
              <button
                type="button"
                onClick={() => applyTemplate('blank')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Standard Template
              </button>
              <button
                type="button"
                onClick={() => applyTemplate('web')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Clone Web Dev
              </button>
              <button
                type="button"
                onClick={() => applyTemplate('dsa')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Clone DSA
              </button>
            </div>
          )}

          {/* Course Info */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Course Name
              </label>
              <input
                ref={nameInputRef}
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="e.g. System Design"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-medium text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Course Code
              </label>
              <input
                type="text"
                value={draft.code}
                onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                placeholder="e.g. SYS-201"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-medium text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="sm:col-span-1">
              <label
                htmlFor="course-credits-input"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Credits
              </label>
              <NumericDraftInput
                id="course-credits-input"
                value={draft.credits}
                min={0.25}
                max={20}
                step="0.25"
                decimals={2}
                ariaLabel="Course credits"
                onChangeValue={(nextCredits) =>
                  setDraft({ ...draft, credits: Math.max(0.25, nextCredits) })
                }
                className="font-mono-num w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-semibold text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Components Builder */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Assessment Components
              </h3>
              <div className="flex items-center gap-2">
                <span
                  className={`font-mono-num rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    Math.abs(totalWeight - 100) < 0.01
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  Total Weight: {Math.round(totalWeight * 100) / 100} / 100
                </span>
                {Math.abs(totalWeight - 100) >= 0.01 && totalWeight > 0 && (
                  <button
                    type="button"
                    onClick={handleNormalizeWeights}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                  >
                    <Scale className="h-3.5 w-3.5" />
                    Scale to 100
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {draft.components.map((comp, index) => (
                <div
                  key={comp.id}
                  className="grid grid-cols-2 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="col-span-2 sm:col-span-5">
                    <input
                      type="text"
                      value={comp.name}
                      onChange={(e) =>
                        updateComponent(index, (c) => ({ ...c, name: e.target.value }))
                      }
                      aria-label={`Component ${index + 1} name`}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-base font-semibold text-slate-900 outline-none focus:border-teal-500 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-3">
                    <select
                      value={comp.kind}
                      onChange={(e) =>
                        handleToggleKind(index, e.target.value as 'attendance' | 'standard')
                      }
                      aria-label={`Component ${index + 1} rule type`}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-medium text-slate-700 outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      <option value="standard">Standard Marks</option>
                      <option value="attendance">Attendance Rule</option>
                    </select>
                  </div>
                  <div className="col-span-1 flex items-center gap-1.5 sm:col-span-2">
                    <NumericDraftInput
                      value={comp.maxWeight}
                      min={0}
                      max={100}
                      step="any"
                      decimals={2}
                      ariaLabel={`Component ${index + 1} max weight`}
                      onChangeValue={(nextMax) =>
                        updateComponent(index, (c) =>
                          c.kind === 'standard'
                            ? { ...c, maxWeight: nextMax, rawMarks: Math.min(c.rawMarks, nextMax) }
                            : { ...c, maxWeight: nextMax }
                        )
                      }
                      className="font-mono-num w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-right text-base font-bold text-slate-900 outline-none focus:border-teal-500 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <span className="text-[11px] font-medium text-slate-400">mks</span>
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1.5 sm:col-span-2">
                    {comp.kind === 'standard' && (
                      <button
                        type="button"
                        onClick={() => handleToggleFinalExam(index)}
                        title="Use this component in the What-If Final Exam Simulator"
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                          comp.isFinalExam
                            ? 'bg-teal-600 text-white shadow-2xs'
                            : 'border border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400'
                        }`}
                      >
                        Final
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveComponent(index)}
                      disabled={draft.components.length <= 1}
                      aria-label={`Delete ${comp.name}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddComponent}
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-teal-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Assessment Component
            </button>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:min-h-[36px] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 md:min-h-[36px]"
            >
              {mode === 'create' ? 'Add Course to Mirai Track' : 'Save Course Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
