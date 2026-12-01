import { Award, Calculator, Equal, Plus } from 'lucide-react';
import { clamp } from '../lib/cgpaEngine';
import { formatFixed2, getStandingBadgeClasses } from '../lib/gradeStyles';
import type { PortfolioEvaluation, PrecisionMode } from '../types/cgpa';
import { NumericDraftInput } from './NumericDraftInput';

interface ExecutiveScorecardProps {
  portfolio: PortfolioEvaluation;
  precisionMode: PrecisionMode;
  onChangeUniversityCgpa: (value: number) => void;
}

interface RadialGaugeProps {
  value: number | null;
  max?: number;
  strokeClass: string;
  label: string;
}

function RadialGauge({ value, max = 10, strokeClass, label }: RadialGaugeProps) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const progress = value === null ? 0 : clamp(value / max, 0, 1);
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          strokeWidth="8"
          className="stroke-slate-100 dark:stroke-slate-800"
        />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={`transition-all duration-300 ease-out ${strokeClass}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono-num text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {value === null ? '—' : formatFixed2(value)}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {value === null ? 'CSV' : label}
        </span>
      </div>
    </div>
  );
}

export function ExecutiveScorecard({
  portfolio,
  precisionMode,
  onChangeUniversityCgpa,
}: ExecutiveScorecardProps) {
  const {
    miraiTrackCgpa,
    universityTrackCgpa,
    miraiContribution,
    universityContribution,
    finalCgpaRaw,
    finalCgpa,
    gradedCredits,
    totalCredits,
    totalQualityPoints,
    gradedCourseCount,
    pendingCourseCount,
    missingCsvCourseNames,
    allCoursesReady,
    academicStanding,
    evaluatedCourses,
  } = portfolio;

  const isPartial = gradedCourseCount > 0 && pendingCourseCount > 0;

  return (
    <section aria-label="Executive Live Scorecard" className="space-y-4">
      <div className="grid grid-cols-1 items-stretch gap-2.5 min-[375px]:grid-cols-2 sm:gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1.22fr]">
        {/* 1. Mirai Track Card (60%) */}
        <div className="flex flex-col justify-between rounded-2xl border border-teal-200/80 bg-white p-3.5 shadow-xs sm:p-5 dark:border-teal-500/25 dark:bg-[#0f172a]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-full bg-teal-500/15 px-2 py-0.5 text-[11px] font-bold tracking-wide text-teal-800 uppercase sm:px-2.5 dark:bg-teal-400/15 dark:text-teal-300">
                  Mirai • 60%
                </span>
                {isPartial && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                    Provisional
                  </span>
                )}
              </div>
              <div className="font-mono-num pt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:hidden dark:text-white">
                {miraiTrackCgpa === null ? '—' : formatFixed2(miraiTrackCgpa)}
              </div>
              <h2 className="hidden pt-1 text-sm font-semibold text-slate-700 sm:block dark:text-slate-200">
                CSV Credit-Weighted GPA
              </h2>
              <p className="font-mono-num text-xs text-slate-600 dark:text-slate-300">
                {gradedCourseCount}/{evaluatedCourses.length} CSVs • {gradedCredits.toFixed(1)}/
                {totalCredits.toFixed(1)} cr
                {miraiTrackCgpa !== null && (
                  <span className="hidden sm:inline"> • {totalQualityPoints.toFixed(2)} QP</span>
                )}
              </p>
            </div>
            <div className="hidden sm:block">
              <RadialGauge
                value={miraiTrackCgpa}
                strokeClass="stroke-teal-600 dark:stroke-teal-400"
                label="/ 10.0"
              />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs sm:mt-4 sm:pt-3 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-300">
              <span className="sm:hidden">× 0.60</span>
              <span className="hidden sm:inline">Weighted Contribution (× 0.60)</span>
            </span>
            <span className="font-mono-num font-bold text-teal-800 dark:text-teal-300">
              {miraiContribution === null ? 'Upload CSV' : `+${miraiContribution.toFixed(3)}`}
            </span>
          </div>
        </div>

        {/* + Operator */}
        <div className="hidden items-center justify-center lg:flex" aria-hidden="true">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Plus className="h-4 w-4" />
          </div>
        </div>

        {/* 2. University Track Card (40%) */}
        <div className="flex flex-col justify-between rounded-2xl border border-blue-200/80 bg-white p-3.5 shadow-xs sm:p-5 dark:border-blue-500/25 dark:bg-[#0f172a]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
              <span className="inline-flex items-center rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] font-bold tracking-wide text-blue-800 uppercase sm:px-2.5 dark:bg-blue-400/15 dark:text-blue-300">
                Univ • 40%
              </span>
              <div className="flex items-center gap-2 pt-0.5">
                <label
                  htmlFor="univ-cgpa-hero"
                  className="text-xs font-semibold text-slate-700 sm:text-sm dark:text-slate-200"
                >
                  University CGPA
                </label>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <NumericDraftInput
                  id="univ-cgpa-hero"
                  value={universityTrackCgpa}
                  min={0}
                  max={10}
                  step="0.01"
                  decimals={2}
                  ariaLabel="University CGPA"
                  onChangeValue={onChangeUniversityCgpa}
                  className="font-mono-num min-h-[42px] w-full rounded-lg border border-blue-200 bg-blue-50/60 px-2.5 py-1 text-base font-bold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 sm:min-h-[34px] sm:w-24 sm:text-sm dark:border-blue-500/35 dark:bg-slate-900 dark:text-white"
                />
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={0.01}
                  aria-label="University CGPA slider"
                  value={universityTrackCgpa}
                  onChange={(e) => onChangeUniversityCgpa(parseFloat(e.target.value))}
                  className="studio-slider flex-1 bg-blue-100 text-blue-600 dark:bg-slate-800 dark:text-blue-400"
                />
              </div>
            </div>

            <div className="hidden sm:block">
              <RadialGauge
                value={universityTrackCgpa}
                strokeClass="stroke-blue-600 dark:stroke-blue-400"
                label="/ 10.0"
              />
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs sm:mt-4 sm:pt-3 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-300">
              <span className="sm:hidden">× 0.40</span>
              <span className="hidden sm:inline">Weighted Contribution (× 0.40)</span>
            </span>
            <span className="font-mono-num font-bold text-blue-800 dark:text-blue-300">
              +{universityContribution.toFixed(3)}
            </span>
          </div>
        </div>

        {/* = Operator */}
        <div className="hidden items-center justify-center lg:flex" aria-hidden="true">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Equal className="h-4 w-4" />
          </div>
        </div>

        {/* 3. Final Cumulative CGPA Hero Card (First on mobile!) */}
        <div className="relative order-first col-span-1 overflow-hidden rounded-2xl bg-[#0f1e36] p-4 text-white shadow-md ring-1 ring-slate-900/10 min-[375px]:col-span-2 sm:p-5 lg:order-none lg:col-span-1 dark:bg-gradient-to-br dark:from-[#102442] dark:to-[#0a1426] dark:ring-teal-400/20">
          <div
            className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-teal-400/15 blur-2xl"
            aria-hidden="true"
          />

          <div className="relative flex h-full flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-teal-300 uppercase">
                  <Award className="h-3.5 w-3.5" />
                  Final Cumulative CGPA
                </div>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span
                    data-testid="final-cgpa-value"
                    className="font-mono-num text-4xl font-extrabold tracking-tight text-white sm:text-5xl"
                  >
                    {finalCgpa === null ? '—' : formatFixed2(finalCgpa)}
                  </span>
                  <span className="text-sm font-semibold text-slate-300">
                    {finalCgpa === null ? 'Upload CSVs' : '/ 10.00'}
                  </span>
                </div>
              </div>

              {academicStanding && allCoursesReady ? (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${getStandingBadgeClasses(
                    academicStanding.tone
                  )}`}
                >
                  {academicStanding.title}
                </span>
              ) : isPartial ? (
                <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-100 ring-1 ring-amber-400/45">
                  Provisional · Missing: {missingCsvCourseNames.join(', ')}
                </span>
              ) : (
                <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-100 ring-1 ring-amber-400/45">
                  Upload Course CSVs Below
                </span>
              )}
            </div>

            <div className="rounded-xl bg-white/8 px-3 py-2 text-xs text-slate-200 ring-1 ring-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Calculator className="h-3.5 w-3.5 text-teal-300" />
                  Formula Trace:
                </span>
                {finalCgpa !== null && miraiTrackCgpa !== null && finalCgpaRaw !== null ? (
                  <span className="font-mono-num text-[11px] font-medium text-white sm:text-xs">
                    ({formatFixed2(miraiTrackCgpa)} × 0.60) + ({formatFixed2(universityTrackCgpa)}{' '}
                    × 0.40) = {finalCgpaRaw.toFixed(3)} →{' '}
                    <strong>{formatFixed2(finalCgpa)}</strong>{' '}
                    <span className="text-teal-300">
                      ({precisionMode === 'truncate' ? 'Trunc.' : 'Round'})
                    </span>
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-amber-200 sm:text-xs">
                    Upload Web Dev &amp; DSA CSVs to compute Mirai 60% + Univ 40%
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
