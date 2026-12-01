import {
  AlertTriangle,
  BookOpen,
  Edit3,
  FileSpreadsheet,
  HeartPulse,
  Plus,
  Sliders,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  clamp,
  CLASS_SIZE,
  evaluateClassCsvDistribution,
  evaluateCourse,
  getBandRanks,
  MIRAI_RUBRIC,
} from '../lib/cgpaEngine';
import {
  buildClassCsvData,
  createSampleClassCsvText,
  parseRawCsvGrid,
} from '../lib/csvParser';
import { getGradeBadgeClasses, getProgressBarColor } from '../lib/gradeStyles';
import type { Course, EvaluatedCourse } from '../types/cgpa';
import { DualScoreInput } from './DualScoreInput';
import { NumericDraftInput } from './NumericDraftInput';

interface CourseInputPanelProps {
  courses: Course[];
  evaluatedCourses: EvaluatedCourse[];
  selectedCourseId: string;
  onSelectCourse: (courseId: string) => void;
  onUpdateCourse: (course: Course) => void;
  onOpenCreateModal: () => void;
  onOpenEditModal: (course: Course) => void;
  onOpenCsvModal: (course: Course) => void;
  onOpenLeaderboard: () => void;
  onDeleteCourse: (courseId: string) => void;
}

function MiniCohortBellCurve({
  score,
  mean,
  stdDev,
  classRank,
}: {
  score: number;
  mean: number;
  stdDev: number;
  classRank: number;
}) {
  const safeStd = Math.max(2, stdDev);
  // Build SVG path for Normal PDF over x in [0, 100]
  const points: string[] = [];
  const peak = 1 / (safeStd * Math.sqrt(2 * Math.PI));
  for (let x = 0; x <= 100; x += 2) {
    const z = (x - mean) / safeStd;
    const pdf = peak * Math.exp(-0.5 * z * z);
    const y = 42 - (pdf / peak) * 34;
    points.push(`${x * 2.4},${y.toFixed(2)}`);
  }
  const linePath = `M ${points.join(' L ')}`;
  const areaPath = `${linePath} L 240,42 L 0,42 Z`;
  const markerX = clamp(score, 0, 100) * 2.4;
  const meanX = clamp(mean, 0, 100) * 2.4;

  return (
    <div className="flex flex-col items-end gap-1">
      <svg viewBox="0 0 240 46" className="h-12 w-full max-w-[230px]" aria-hidden="true">
        <defs>
          <linearGradient id="bellFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#bellFill)" />
        <path d={linePath} fill="none" stroke="#0d9488" strokeWidth="2" />
        {/* Class mean dashed line */}
        <line
          x1={meanX}
          y1={6}
          x2={meanX}
          y2={42}
          stroke="currentColor"
          strokeDasharray="3 3"
          className="text-slate-400 dark:text-slate-500"
        />
        {/* Student position */}
        <line x1={markerX} y1={4} x2={markerX} y2={42} stroke="#0f1e36" strokeWidth="2" className="dark:stroke-white" />
        <circle cx={markerX} cy={6} r="3.5" fill="#14b8a6" stroke="#ffffff" strokeWidth="1.2" />
      </svg>
      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Mean: {mean}%</span>
        <span className="font-semibold text-teal-700 dark:text-teal-300">
          You: {score.toFixed(1)}% (≈ Rank {classRank}/{CLASS_SIZE})
        </span>
      </div>
    </div>
  );
}

export function CourseInputPanel({
  courses,
  evaluatedCourses,
  selectedCourseId,
  onSelectCourse,
  onUpdateCourse,
  onOpenCreateModal,
  onOpenEditModal,
  onOpenCsvModal,
  onOpenLeaderboard,
  onDeleteCourse,
}: CourseInputPanelProps) {
  const activeCourse = courses.find((c) => c.id === selectedCourseId) ?? courses[0];
  const activeEval =
    evaluatedCourses.find((e) => e.courseId === activeCourse?.id) ??
    (activeCourse ? evaluateCourse(activeCourse) : undefined);

  if (!activeCourse || !activeEval) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#0f172a]">
        <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
        <h2 className="mt-3 text-base font-bold text-slate-800 dark:text-white">
          No Courses in Mirai Track
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Add a course to start calculating your Mirai Track and Final Cumulative CGPA.
        </p>
        <button
          type="button"
          onClick={onOpenCreateModal}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          Add Mirai Course
        </button>
      </section>
    );
  }

  return (
    <section aria-label="Interactive Course Data Input Panel" className="space-y-4">
      {/* Course Tabs + Add Button */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          role="tablist"
          aria-label="Mirai Track Courses"
        >
          {courses.map((course, idx) => {
            const ev = evaluatedCourses[idx];
            const isSelected = course.id === activeCourse.id;
            return (
              <button
                key={course.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectCourse(course.id)}
                className={`group flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition md:min-h-[36px] ${
                  isSelected
                    ? 'border-teal-600 bg-white text-slate-900 shadow-xs ring-2 ring-teal-500/20 dark:border-teal-400 dark:bg-[#0f172a] dark:text-white'
                    : 'border-slate-200 bg-slate-100/80 text-slate-700 hover:bg-white hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="max-w-[140px] truncate sm:max-w-[160px]">{course.name}</span>
                {ev && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${getGradeBadgeClasses(
                      ev.grade
                    )}`}
                  >
                    {ev.grade}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenCreateModal}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-[#0f1e36] px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-slate-800 sm:self-auto md:min-h-[36px] dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          <Plus className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
          Add Course
        </button>
      </div>

      {/* Active Course Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#0f172a]">
        {/* Course Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold tracking-wider text-slate-700 uppercase dark:bg-slate-800 dark:text-slate-200">
                {activeCourse.code}
              </span>
              <span className="rounded-md bg-teal-500/15 px-2 py-0.5 text-[11px] font-bold text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                {activeCourse.credits.toFixed(1)} Credits
              </span>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Weight Total: {activeEval.totalMaxWeight} marks
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              {activeCourse.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Live Course Score & Grade Pill */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/90 px-3.5 py-2 dark:border-slate-700 dark:bg-slate-900">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Total Score
                </div>
                <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                  {activeEval.totalScorePercent.toFixed(2)}%
                  <span className="ml-1 text-xs font-normal text-slate-600 dark:text-slate-300">
                    ({activeEval.totalEarnedMarks}/{activeEval.totalMaxWeight})
                  </span>
                </div>
              </div>
              <div className="h-7 w-px bg-slate-200 dark:bg-slate-700" />
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-lg px-2.5 py-1 text-sm font-extrabold ${getGradeBadgeClasses(
                    activeEval.grade
                  )}`}
                >
                  {activeEval.grade}
                </span>
                <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                  {activeEval.cgpa.toFixed(1)}
                  <span className="block text-[11px] font-normal text-slate-600 dark:text-slate-300">
                    CGPA
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenEditModal(activeCourse)}
                title="Edit course credits or component weights"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 md:min-h-[36px] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Scheme
              </button>
              <button
                type="button"
                onClick={() => onDeleteCourse(activeCourse.id)}
                title="Delete course"
                aria-label={`Delete ${activeCourse.name}`}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 md:min-h-[36px] md:min-w-[36px] dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Failing Override Banner */}
        {activeEval.isFailOverride && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <span className="font-bold">Failing Override Active (&lt; 40%):</span> Your absolute
              course score is <strong>{activeEval.totalScorePercent.toFixed(2)}%</strong>. Per the
              Mirai Rubric, any score below 40% immediately assigns Grade <strong>F</strong> and{' '}
              <strong>4.0 CGPA</strong> regardless of class rank.
            </div>
          </div>
        )}

        {/* Assessment Components */}
        <div className="mt-4 space-y-3">
          {activeCourse.components.map((comp, idx) => {
            const evalComp = activeEval.components[idx];
            if (!evalComp) return null;

            if (comp.kind === 'attendance') {
              const inMedicalWindow = comp.attendancePercent >= 60 && comp.attendancePercent < 75;
              return (
                <div
                  key={comp.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {comp.name}
                      </span>
                      <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        Max {comp.maxWeight} marks
                      </span>
                    </div>
                    <span className="font-mono-num rounded-full bg-teal-500/15 px-2.5 py-0.5 text-xs font-bold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                      Earned: {evalComp.earnedMarks} / {comp.maxWeight}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-12">
                    <div className="flex items-center gap-3 sm:col-span-7">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={0.5}
                        aria-label={`${activeCourse.name} attendance slider`}
                        value={comp.attendancePercent}
                        onChange={(e) => {
                          const nextPct = clamp(parseFloat(e.target.value), 0, 100);
                          onUpdateCourse({
                            ...activeCourse,
                            components: activeCourse.components.map((c) =>
                              c.id === comp.id && c.kind === 'attendance'
                                ? { ...c, attendancePercent: nextPct }
                                : c
                            ),
                          });
                        }}
                        className="studio-slider flex-1 bg-slate-200 text-teal-600 dark:bg-slate-700 dark:text-teal-400"
                      />
                      <div className="flex min-h-[44px] items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 md:min-h-[36px] dark:border-slate-700 dark:bg-slate-950">
                        <NumericDraftInput
                          value={comp.attendancePercent}
                          min={0}
                          max={100}
                          step="0.5"
                          decimals={2}
                          ariaLabel={`${activeCourse.name} attendance percentage`}
                          onChangeValue={(nextPct) =>
                            onUpdateCourse({
                              ...activeCourse,
                              components: activeCourse.components.map((c) =>
                                c.id === comp.id && c.kind === 'attendance'
                                  ? { ...c, attendancePercent: nextPct }
                                  : c
                              ),
                            })
                          }
                          className="font-mono-num w-14 bg-transparent text-right text-base font-semibold text-slate-900 outline-none sm:text-sm dark:text-white"
                        />
                        <span className="ml-1 text-xs font-semibold text-slate-600 dark:text-slate-400">%</span>
                      </div>
                    </div>

                    {/* Medical Certificate Toggle */}
                    <div className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 sm:col-span-5 md:min-h-[38px] dark:border-slate-700 dark:bg-slate-950">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <HeartPulse
                          className={`h-3.5 w-3.5 ${
                            inMedicalWindow ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        Med. Certificate
                      </span>
                      <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateCourse({
                              ...activeCourse,
                              components: activeCourse.components.map((c) =>
                                c.id === comp.id && c.kind === 'attendance'
                                  ? { ...c, hasMedicalCertificate: false }
                                  : c
                              ),
                            })
                          }
                          className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-semibold transition md:min-h-[28px] md:px-2.5 ${
                            !comp.hasMedicalCertificate
                              ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          No
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateCourse({
                              ...activeCourse,
                              components: activeCourse.components.map((c) =>
                                c.id === comp.id && c.kind === 'attendance'
                                  ? { ...c, hasMedicalCertificate: true }
                                  : c
                              ),
                            })
                          }
                          className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-semibold transition md:min-h-[28px] md:px-2.5 ${
                            comp.hasMedicalCertificate
                              ? 'bg-teal-600 text-white shadow-2xs'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Yes
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span>Rule Tier: {evalComp.attendanceTierLabel}</span>
                    {inMedicalWindow && (
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        60%–74.99% window: Med. Certificate toggles 0 vs 4 marks
                      </span>
                    )}
                  </div>
                </div>
              );
            }

            // Standard Assessment Component Row
            const pct = evalComp.percent;
            return (
              <div
                key={comp.id}
                className="rounded-xl border border-slate-200/80 bg-white p-3.5 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-slate-700"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="w-full min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {comp.name}
                      </span>
                      {comp.isFinalExam && (
                        <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-bold tracking-wide text-indigo-700 uppercase dark:bg-indigo-400/15 dark:text-indigo-300">
                          Final Exam
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${getProgressBarColor(
                          pct
                        )}`}
                        style={{ width: `${clamp(pct, 0, 100)}%` }}
                      />
                    </div>
                  </div>

                  <DualScoreInput
                    rawMarks={comp.rawMarks}
                    maxWeight={comp.maxWeight}
                    ariaLabelPrefix={`${activeCourse.name} ${comp.name}`}
                    onChangeRawMarks={(nextRaw) =>
                      onUpdateCourse({
                        ...activeCourse,
                        components: activeCourse.components.map((c) =>
                          c.id === comp.id && c.kind === 'standard'
                            ? { ...c, rawMarks: nextRaw }
                            : c
                        ),
                      })
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Hybrid Grading Basis Card (Class CSV + Cohort Estimator + Manual Rank) */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <div>
                <h3 className="text-xs font-bold tracking-wide text-slate-800 uppercase dark:text-slate-200">
                  Class Rank · {activeEval.classSize} Students (Score ≥ 40%)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Upload descending class marks CSV for exact rank, estimate curve, or enter rank
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => onUpdateCourse({ ...activeCourse, gradingMode: 'csv' })}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition md:min-h-[30px] md:py-1 ${
                  activeCourse.gradingMode === 'csv'
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Class CSV
              </button>
              <button
                type="button"
                onClick={() => onUpdateCourse({ ...activeCourse, gradingMode: 'cohort' })}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition md:min-h-[30px] md:py-1 ${
                  activeCourse.gradingMode === 'cohort'
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Cohort Estimator
              </button>
              <button
                type="button"
                onClick={() => onUpdateCourse({ ...activeCourse, gradingMode: 'manual' })}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition md:min-h-[30px] md:py-1 ${
                  activeCourse.gradingMode === 'manual'
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Enter My Rank
              </button>
            </div>
          </div>

          {activeCourse.gradingMode === 'csv' ? (
            (() => {
              const csvData = activeCourse.classCsv;
              const csvEval =
                csvData && csvData.entries.length > 0
                  ? evaluateClassCsvDistribution(csvData, activeEval.totalScorePercent)
                  : null;

              if (!csvData || !csvEval) {
                return (
                  <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-700 dark:bg-slate-950/70">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                        <FileSpreadsheet className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                        No Class Marks CSV Uploaded for {activeCourse.code}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Upload or paste your class&apos;s descending marks CSV to grade by real top 10% slabs.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCsvModal(activeCourse)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-teal-700 md:min-h-[34px]"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Upload / Paste CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const grid = parseRawCsvGrid(createSampleClassCsvText(activeCourse.name));
                          if (!grid) return;
                          const built = buildClassCsvData(grid, {
                            fileName: `${activeCourse.code.toLowerCase()}-sample-34.csv`,
                            scoreCol: grid.detectedScoreCol,
                            labelCol: grid.detectedLabelCol,
                            maxMarks: grid.suggestedMaxMarks,
                          });
                          if (built) {
                            onUpdateCourse({ ...activeCourse, gradingMode: 'csv', classCsv: built });
                          }
                        }}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 md:min-h-[34px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Try 34-Student Sample
                      </button>
                    </div>
                  </div>
                );
              }

              const visibleCutoffs = csvEval.cutoffs.filter(
                (c) => c.grade !== 'F' && c.minScore !== null
              );

              return (
                <div className="mt-4 space-y-3 rounded-xl border border-teal-200/80 bg-white p-3.5 dark:border-teal-500/25 dark:bg-slate-950/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 px-2.5 py-1 text-xs font-bold text-teal-800 dark:text-teal-300">
                        <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                        {csvData.fileName}
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {csvEval.classSize} students • Top {csvEval.userTopPercentile.toFixed(1)}% (Rank #{csvEval.userRank})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={onOpenLeaderboard}
                        className="inline-flex min-h-[38px] items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-200 md:min-h-[30px] dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        View Leaderboard
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenCsvModal(activeCourse)}
                        className="inline-flex min-h-[38px] items-center rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:min-h-[30px] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Replace CSV
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCourse({ ...activeCourse, classCsv: undefined })
                        }
                        className="inline-flex min-h-[38px] items-center rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 md:min-h-[30px] dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* Exact Class Cutoffs Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <span className="mr-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Class Cutoffs:
                    </span>
                    {visibleCutoffs.slice(0, 6).map((c) => (
                      <span
                        key={c.grade}
                        className={`font-mono-num rounded-md px-2 py-0.5 text-[11px] font-semibold ${getGradeBadgeClasses(
                          c.grade
                        )}`}
                      >
                        {c.grade} ≥ {c.minScore?.toFixed(1)}%
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()
          ) : activeCourse.gradingMode === 'cohort' ? (
            <div className="mt-4 grid grid-cols-1 items-center gap-4 md:grid-cols-12">
              <div className="space-y-2.5 md:col-span-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Cohort Difficulty:
                  </span>
                  {[
                    { label: 'Tough (60%)', mean: 60 },
                    { label: 'Balanced (68%)', mean: 68 },
                    { label: 'High Scoring (75%)', mean: 75 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateCourse({ ...activeCourse, cohortMean: preset.mean })
                      }
                      className={`min-h-[38px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition md:min-h-[28px] md:py-0.5 md:text-[11px] ${
                        activeCourse.cohortMean === preset.mean
                          ? 'border-teal-600 bg-teal-500/15 text-teal-800 dark:border-teal-400 dark:text-teal-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-4">
                  <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 sm:justify-start dark:text-slate-300">
                    <span>Class Mean (%)</span>
                    <NumericDraftInput
                      value={activeCourse.cohortMean}
                      min={20}
                      max={95}
                      step="any"
                      decimals={1}
                      ariaLabel="Class Mean percentage"
                      onChangeValue={(nextMean) =>
                        onUpdateCourse({ ...activeCourse, cohortMean: nextMean })
                      }
                      className="font-mono-num w-16 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right text-base font-bold text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 sm:justify-start dark:text-slate-300">
                    <span>Spread (SD)</span>
                    <NumericDraftInput
                      value={activeCourse.cohortStdDev}
                      min={4}
                      max={30}
                      step="any"
                      decimals={1}
                      ariaLabel="Cohort Spread SD"
                      onChangeValue={(nextSd) =>
                        onUpdateCourse({ ...activeCourse, cohortStdDev: nextSd })
                      }
                      className="font-mono-num w-16 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right text-base font-bold text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-start md:col-span-5 md:justify-end">
                <MiniCohortBellCurve
                  score={activeEval.totalScorePercent}
                  mean={activeCourse.cohortMean}
                  stdDev={activeCourse.cohortStdDev}
                  classRank={activeEval.classRank}
                />
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 items-center gap-3 sm:grid-cols-12">
              <div className="flex items-center gap-3 sm:col-span-7">
                <Sliders className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <input
                  type="range"
                  min={1}
                  max={CLASS_SIZE}
                  step={1}
                  aria-label="Manual class rank"
                  value={activeCourse.manualRank}
                  onChange={(e) =>
                    onUpdateCourse({
                      ...activeCourse,
                      manualRank: clamp(parseInt(e.target.value, 10), 1, CLASS_SIZE),
                    })
                  }
                  className="studio-slider flex-1 bg-slate-200 text-teal-600 dark:bg-slate-700 dark:text-teal-400"
                />
                <div className="flex min-h-[42px] items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 md:min-h-[34px] dark:border-slate-700 dark:bg-slate-950">
                  <span className="mr-1 text-xs font-medium text-slate-600 dark:text-slate-400">Rank</span>
                  <NumericDraftInput
                    value={activeCourse.manualRank}
                    min={1}
                    max={CLASS_SIZE}
                    step={1}
                    decimals={0}
                    ariaLabel="Manual class rank numeric input"
                    onChangeValue={(nextRank) =>
                      onUpdateCourse({ ...activeCourse, manualRank: Math.round(nextRank) })
                    }
                    className="font-mono-num w-14 bg-transparent text-right text-base font-bold text-slate-900 outline-none sm:w-12 sm:text-xs dark:text-white"
                  />
                  <span className="ml-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    / {CLASS_SIZE}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-5">
                <select
                  aria-label="Quick select rubric band"
                  value=""
                  onChange={(e) => {
                    const midRank = parseInt(e.target.value, 10);
                    if (!Number.isNaN(midRank)) {
                      onUpdateCourse({ ...activeCourse, manualRank: midRank });
                    }
                  }}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 outline-none focus:border-teal-500 md:min-h-[34px] md:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="" disabled>
                    Jump to Rubric Band…
                  </option>
                  {MIRAI_RUBRIC.map((band) => {
                    const { first, last } = getBandRanks(band);
                    return (
                      <option key={band.grade} value={Math.round((first + last) / 2)}>
                        Ranks {first}–{last} → {band.grade} ({band.cgpa.toFixed(1)})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
