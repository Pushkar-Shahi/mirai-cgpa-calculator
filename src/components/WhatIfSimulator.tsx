import { ArrowRight, Check, RotateCcw, Sparkles, Target } from 'lucide-react';
import { clamp } from '../lib/cgpaEngine';
import { formatFixed2, getGradeBadgeClasses } from '../lib/gradeStyles';
import type { WhatIfPortfolioResult } from '../types/cgpa';
import { NumericDraftInput } from './NumericDraftInput';

interface WhatIfSimulatorProps {
  simulation: WhatIfPortfolioResult;
  hasOverrides: boolean;
  onChangeOverride: (courseId: string, finalExamPercent: number) => void;
  onResetSimulator: () => void;
  onApplySimulation: () => void;
}

function DeltaPill({ delta }: { delta: number | null }) {
  if (delta === null) {
    return (
      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
        CSV Needed
      </span>
    );
  }
  if (Math.abs(delta) < 0.005) {
    return (
      <span className="font-mono-num rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        0.00 Δ
      </span>
    );
  }
  const positive = delta > 0;
  return (
    <span
      className={`font-mono-num rounded-full px-2 py-0.5 text-[11px] font-bold ${
        positive
          ? 'bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300'
          : 'bg-rose-500/15 text-rose-800 dark:bg-rose-400/15 dark:text-rose-300'
      }`}
    >
      {positive ? '+' : ''}
      {delta.toFixed(2)} Δ
    </span>
  );
}

export function WhatIfSimulator({
  simulation,
  hasOverrides,
  onChangeOverride,
  onResetSimulator,
  onApplySimulation,
}: WhatIfSimulatorProps) {
  const { baseline, simulated, miraiDelta, finalDelta, courseSimulations } = simulation;

  return (
    <section
      aria-label="What-If Final Exam Scenario Simulator"
      className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-xs sm:p-5 dark:border-indigo-500/25 dark:bg-[#0f172a]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-indigo-800 uppercase dark:text-indigo-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            &ldquo;What-If&rdquo; Final Exam Simulator
          </div>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Preview hypothetical Final Exam scores (0–100%) without changing your saved entries
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetSimulator}
            disabled={!hasOverrides}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 md:min-h-[34px] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            onClick={onApplySimulation}
            disabled={!hasOverrides}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45 md:min-h-[34px]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Apply to Scores
          </button>
        </div>
      </div>

      {/* Simulated Portfolio Impact Summary */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:gap-3">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Sim. Mirai CGPA
            </span>
            <DeltaPill delta={miraiDelta} />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            {hasOverrides && baseline.miraiTrackCgpa !== null && simulated.miraiTrackCgpa !== null && (
              <>
                <span className="font-mono-num text-sm font-medium text-slate-500 line-through dark:text-slate-400">
                  {formatFixed2(baseline.miraiTrackCgpa)}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              </>
            )}
            <span
              data-testid="sim-mirai-cgpa"
              className="font-mono-num text-xl font-extrabold text-teal-800 dark:text-teal-300"
            >
              {simulated.miraiTrackCgpa === null ? '—' : formatFixed2(simulated.miraiTrackCgpa)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3 dark:border-indigo-500/20 dark:bg-indigo-500/10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-200">
              Sim. Final CGPA
            </span>
            <DeltaPill delta={finalDelta} />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            {hasOverrides && baseline.finalCgpa !== null && simulated.finalCgpa !== null && (
              <>
                <span className="font-mono-num text-sm font-medium text-slate-500 line-through dark:text-slate-400">
                  {formatFixed2(baseline.finalCgpa)}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              </>
            )}
            <span
              data-testid="sim-final-cgpa"
              className="font-mono-num text-xl font-extrabold text-slate-900 dark:text-white"
            >
              {simulated.finalCgpa === null ? '—' : formatFixed2(simulated.finalCgpa)}
            </span>
          </div>
        </div>
      </div>

      {/* Course Final Exam / Direct Final % Sliders */}
      {courseSimulations.length === 0 ? (
        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-900 dark:text-slate-400">
          None of your current courses mark a component as &ldquo;Final Exam&rdquo;. Edit a course
          scheme and toggle &ldquo;Final&rdquo; on a component to simulate it here.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {courseSimulations.map((sim) => {
            const changed =
              Math.abs(sim.simulatedFinalPercent - sim.currentFinalPercent) >= 0.05;
            const isDirect = sim.scoreMode === 'direct';
            return (
              <div
                key={sim.courseId}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {sim.courseName}
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        {isDirect ? '(Direct Final %)' : `(Final Weight: ${sim.finalExamMaxWeight} mks)`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="font-mono-num text-slate-500 dark:text-slate-400">
                      {sim.currentTotalScore.toFixed(1)}%
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${getGradeBadgeClasses(
                        sim.currentGrade
                      )}`}
                    >
                      {sim.currentGrade ?? 'CSV?'}
                    </span>
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {sim.simulatedTotalScore.toFixed(1)}%
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${getGradeBadgeClasses(
                        sim.simulatedGrade
                      )}`}
                    >
                      {sim.simulatedGrade && sim.simulatedCgpa !== null
                        ? `${sim.simulatedGrade} (${sim.simulatedCgpa.toFixed(1)})`
                        : 'Upload CSV'}
                    </span>
                  </div>
                </div>

                {/* Slider + 0-100 input */}
                <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={0.5}
                    aria-label={`What-If ${isDirect ? 'Overall Final' : 'Final Exam'} score for ${sim.courseName}`}
                    value={sim.simulatedFinalPercent}
                    onChange={(e) =>
                      onChangeOverride(sim.courseId, clamp(parseFloat(e.target.value), 0, 100))
                    }
                    className="studio-slider w-full flex-1 bg-indigo-100 text-indigo-600 dark:bg-slate-700 dark:text-indigo-400"
                  />
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <div className="flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 dark:border-slate-700 dark:bg-slate-950">
                      <NumericDraftInput
                        value={sim.simulatedFinalPercent}
                        min={0}
                        max={100}
                        step="1"
                        decimals={1}
                        ariaLabel={`What-If ${isDirect ? 'Overall Final' : 'Final Exam'} numeric input for ${sim.courseName}`}
                        onChangeValue={(nextPct) => onChangeOverride(sim.courseId, nextPct)}
                        className="font-mono-num w-14 bg-transparent text-right text-base font-bold text-slate-900 outline-none sm:w-12 sm:text-xs dark:text-white"
                      />
                      <span className="ml-0.5 text-xs font-semibold text-slate-400 sm:text-[11px]">%</span>
                    </div>
                    {!isDirect && (
                      <span className="font-mono-num min-w-[68px] text-right text-xs font-semibold text-slate-500 sm:text-[11px] dark:text-slate-400">
                        = {sim.simulatedFinalMarks}/{sim.finalExamMaxWeight}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actionable Target Pills */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    {!sim.hasCsv && (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        Upload {sim.code} CSV to calculate simulated rank &amp; grade targets
                      </span>
                    )}
                    {sim.minFinalToPassPercent !== null && sim.simulatedTotalScore < 40 && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeOverride(sim.courseId, sim.minFinalToPassPercent!)
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-500/25 md:min-h-[28px] md:py-0.5 md:text-[11px] dark:text-rose-200"
                      >
                        <Target className="h-3.5 w-3.5 md:h-3 md:w-3" aria-hidden="true" />
                        Jump to Pass (≥40%): {sim.minFinalToPassPercent}%
                      </button>
                    )}
                    {sim.nextTierTarget && sim.nextTierTarget.requiredFinalPercent !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeOverride(
                            sim.courseId,
                            sim.nextTierTarget!.requiredFinalPercent!
                          )
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-500/25 md:min-h-[28px] md:py-0.5 md:text-[11px] dark:text-indigo-200"
                      >
                        <Target className="h-3.5 w-3.5 md:h-3 md:w-3" aria-hidden="true" />
                        Target {sim.nextTierTarget.grade} (rank ≤ {sim.nextTierTarget.maxRank}):{' '}
                        {sim.nextTierTarget.requiredFinalPercent}% {isDirect ? 'Course' : 'Final'}
                      </button>
                    )}
                  </div>
                  {changed && (
                    <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                      Modified from {sim.currentFinalPercent.toFixed(1)}%
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
