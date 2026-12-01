import { useMemo, useState } from 'react';
import { BookMarked, Download, Search, Table2, Upload, Users } from 'lucide-react';
import {
  ATTENDANCE_TIERS,
  evaluateClassCsvDistribution,
  getBandRanks,
  MIRAI_RUBRIC,
} from '../lib/cgpaEngine';
import { generateGradedCsvExport } from '../lib/csvParser';
import { formatFixed2, getGradeBadgeClasses } from '../lib/gradeStyles';
import type { Course, EvaluatedCourse, PortfolioEvaluation } from '../types/cgpa';

export type BreakdownPanelTab = 'breakdown' | 'leaderboard' | 'rubric';

interface BreakdownAndRubricPanelProps {
  courses: Course[];
  portfolio: PortfolioEvaluation;
  selectedCourseId: string;
  onSelectCourse: (courseId: string) => void;
  onOpenCsvModal: (course: Course) => void;
  activeTab?: BreakdownPanelTab;
  onChangeTab?: (tab: BreakdownPanelTab) => void;
}

export function BreakdownAndRubricPanel({
  courses,
  portfolio,
  selectedCourseId,
  onSelectCourse,
  onOpenCsvModal,
  activeTab,
  onChangeTab,
}: BreakdownAndRubricPanelProps) {
  const [internalTab, setInternalTab] = useState<BreakdownPanelTab>('breakdown');
  const [searchQuery, setSearchQuery] = useState('');

  const tab = activeTab ?? internalTab;
  const setTab = (next: BreakdownPanelTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };

  const activeRawCourse = courses.find((c) => c.id === selectedCourseId) ?? courses[0];
  const activeCourse: EvaluatedCourse | undefined =
    portfolio.evaluatedCourses.find((c) => c.courseId === selectedCourseId) ??
    portfolio.evaluatedCourses[0];

  const csvEvaluation = useMemo(() => {
    if (!activeRawCourse?.classCsv?.entries.length || !activeCourse) return null;
    return evaluateClassCsvDistribution(activeRawCourse.classCsv, activeCourse.totalScorePercent);
  }, [activeRawCourse, activeCourse]);

  const filteredLeaderboard = useMemo(() => {
    if (!csvEvaluation) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return csvEvaluation.leaderboard;
    return csvEvaluation.leaderboard.filter(
      (r) => r.label.toLowerCase().includes(q) || String(r.rank) === q || r.grade.toLowerCase() === q
    );
  }, [csvEvaluation, searchQuery]);

  const handleDownloadGradedCsv = () => {
    if (!csvEvaluation || !activeRawCourse) return;
    const content = generateGradedCsvExport(csvEvaluation.leaderboard);
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeRawCourse.code.toLowerCase()}-graded-leaderboard.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Course Breakdown, Class Leaderboard and Rubric Reference"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#0f172a]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('breakdown')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition md:min-h-[32px] ${
              tab === 'breakdown'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Table2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            Breakdown
          </button>
          <button
            type="button"
            onClick={() => setTab('leaderboard')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition md:min-h-[32px] ${
              tab === 'leaderboard'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Users className="h-3.5 w-3.5 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
            Leaderboard
            {csvEvaluation && (
              <span className="font-mono-num rounded-full bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-800 dark:text-teal-300">
                {csvEvaluation.classSize}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('rubric')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition md:min-h-[32px] ${
              tab === 'rubric'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <BookMarked className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            Mirai Rubric &amp; Rules
          </button>
        </div>

        <span className="font-mono-num text-xs font-semibold text-slate-600 dark:text-slate-300">
          Mirai Track:{' '}
          {portfolio.miraiTrackCgpa !== null
            ? `${formatFixed2(portfolio.miraiTrackCgpa)} CGPA${portfolio.allCoursesReady ? '' : ' (Prov.)'}`
            : 'Upload CSVs'}
        </span>
      </div>

      {tab === 'breakdown' ? (
        <div className="@container mt-4">
          {/* Bento cards while the panel is narrower than the table — Zero horizontal table scroll */}
          <div className="space-y-2.5 @min-[344px]:hidden">
            {portfolio.evaluatedCourses.map((course) => {
              const isSelected = course.courseId === selectedCourseId;
              return (
                <div
                  key={course.courseId}
                  onClick={() => onSelectCourse(course.courseId)}
                  className={`rounded-xl border p-3.5 transition ${
                    isSelected
                      ? 'border-teal-500 bg-teal-50/50 dark:border-teal-400/60 dark:bg-teal-500/10'
                      : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {course.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {course.code} • {course.credits.toFixed(1)} cr
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-extrabold ${getGradeBadgeClasses(
                          course.grade
                        )}`}
                      >
                        {course.grade ?? 'CSV?'}
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white">
                        {course.cgpa !== null ? course.cgpa.toFixed(1) : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-2 text-xs dark:border-slate-800">
                    <div>
                      <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                        Score
                      </span>
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {course.totalScorePercent.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                        Class Rank
                      </span>
                      <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-200">
                        {!course.hasCsv
                          ? 'Upload CSV'
                          : course.isFailOverride
                            ? '<40%'
                            : `${course.classRank} of ${course.classSize}`}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                        Quality Pts
                      </span>
                      <span className="font-mono-num font-bold text-teal-800 dark:text-teal-300">
                        {course.qualityPoints !== null ? course.qualityPoints.toFixed(2) : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900">
              <span className="text-slate-700 dark:text-slate-200">
                Total ({portfolio.gradedCredits.toFixed(1)}/{portfolio.totalCredits.toFixed(1)} cr)
              </span>
              <span className="font-mono-num text-teal-800 dark:text-teal-300">
                {portfolio.miraiTrackCgpa !== null
                  ? `${portfolio.totalQualityPoints.toFixed(2)} QP → ${formatFixed2(portfolio.miraiTrackCgpa)} CGPA`
                  : 'Upload Course CSVs'}
              </span>
            </div>
          </div>

          {/* Table once the panel is wide enough to hold it */}
          <div className="hidden overflow-x-auto @min-[344px]:block">
            <table className="w-full text-left text-xs [&_td+td]:pl-1 [&_th+th]:pl-1 xl:[&_td+td]:pl-2 xl:[&_th+th]:pl-2">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase xl:tracking-wider dark:border-slate-800 dark:text-slate-300">
                  <th className="pb-2.5">Course</th>
                  <th className="pb-2.5 text-right">Credits</th>
                  <th className="pb-2.5 text-right">Score</th>
                  <th className="pb-2.5 text-right">CSV Rank</th>
                  <th className="pb-2.5 text-center">Grade</th>
                  <th className="pb-2.5 text-right">CGPA</th>
                  <th className="pb-2.5 text-right">QP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {portfolio.evaluatedCourses.map((course) => {
                  const isSelected = course.courseId === selectedCourseId;
                  return (
                    <tr
                      key={course.courseId}
                      onClick={() => onSelectCourse(course.courseId)}
                      className={`cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                        isSelected ? 'bg-teal-50/60 dark:bg-teal-500/10' : ''
                      }`}
                    >
                      <td className="py-2.5 pr-2">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {course.name}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {course.code}
                        </div>
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-medium text-slate-700 dark:text-slate-300">
                        {course.credits.toFixed(1)}
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                        {course.totalScorePercent.toFixed(1)}%
                      </td>
                      <td className="font-mono-num py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {!course.hasCsv ? (
                          <span className="font-sans text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            No CSV
                          </span>
                        ) : course.isFailOverride ? (
                          <span className="font-semibold text-rose-700 dark:text-rose-300">
                            &lt;40%
                          </span>
                        ) : (
                          <span title={`Top ${course.topPercentile?.toFixed(1)}%`}>
                            {course.classRank}/{course.classSize}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-center">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${getGradeBadgeClasses(
                            course.grade
                          )}`}
                        >
                          {course.grade ?? 'CSV?'}
                        </span>
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-bold text-slate-900 dark:text-white">
                        {course.cgpa !== null ? course.cgpa.toFixed(1) : '—'}
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-semibold text-teal-800 dark:text-teal-300">
                        {course.qualityPoints !== null ? course.qualityPoints.toFixed(2) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50/80 font-bold dark:border-slate-700 dark:bg-slate-900/70">
                  <td className="py-2.5 pl-1 text-slate-900 dark:text-slate-100">Mirai Total</td>
                  <td className="font-mono-num py-2.5 text-right text-slate-800 dark:text-slate-200">
                    {portfolio.gradedCredits.toFixed(1)}
                  </td>
                  <td
                    colSpan={3}
                    className="py-2.5 text-right text-[11px] font-medium text-slate-600 dark:text-slate-300"
                  >
                    {portfolio.miraiTrackCgpa !== null
                      ? `Weighted Avg = ${portfolio.totalQualityPoints.toFixed(2)} / ${portfolio.gradedCredits.toFixed(1)}`
                      : 'Waiting for Course CSVs'}
                  </td>
                  <td className="font-mono-num py-2.5 text-right text-teal-800 dark:text-teal-300">
                    {portfolio.miraiTrackCgpa !== null
                      ? formatFixed2(portfolio.miraiTrackCgpa)
                      : '—'}
                  </td>
                  <td className="font-mono-num py-2.5 text-right text-slate-900 dark:text-white">
                    {portfolio.totalQualityPoints.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : tab === 'leaderboard' ? (
        <div className="mt-4 space-y-4">
          {!csvEvaluation || !activeRawCourse || !activeCourse ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-900/50">
              <Users className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
              <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                Upload Class CSV for {activeRawCourse?.name ?? 'Course'}
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Upload a CSV containing descending student marks to unlock exact class cutoffs,
                graded rankings, and CSV export.
              </p>
              {activeRawCourse && (
                <button
                  type="button"
                  onClick={() => onOpenCsvModal(activeRawCourse)}
                  className="mt-3 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-teal-700 md:min-h-[34px]"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload / Paste Class CSV
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Pinned Live Student Placement */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-2.5 text-xs dark:border-teal-500/30 dark:bg-teal-500/10">
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {activeRawCourse.name}
                  </span>
                  <span className="ml-2 text-slate-600 dark:text-slate-300">
                    Your Score:{' '}
                    <strong className="font-mono-num">
                      {activeCourse.totalScorePercent.toFixed(1)}%
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num font-bold text-teal-800 dark:text-teal-200">
                    Rank #{csvEvaluation.userRank}/{csvEvaluation.classSize} (Top{' '}
                    {csvEvaluation.userTopPercentile.toFixed(1)}%)
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${getGradeBadgeClasses(
                      csvEvaluation.userGrade
                    )}`}
                  >
                    {csvEvaluation.userGrade} ({csvEvaluation.userCgpa.toFixed(1)})
                  </span>
                </div>
              </div>

              {/* Exact Class Cutoffs Grid */}
              <div>
                <h4 className="mb-2 text-xs font-bold tracking-wide text-slate-800 uppercase dark:text-slate-200">
                  Exact Class Grade Cutoffs ({csvEvaluation.classSize} Students)
                </h4>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {csvEvaluation.cutoffs.map((c) => (
                    <div
                      key={c.grade}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900/50"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${getGradeBadgeClasses(
                            c.grade
                          )}`}
                        >
                          {c.grade}
                        </span>
                        <span className="font-mono-num text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          {c.minScore !== null
                            ? c.grade === 'F'
                              ? `<40%`
                              : `≥${c.minScore.toFixed(1)}%`
                            : '—'}
                        </span>
                      </div>
                      <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        ({c.studentCount})
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Search + Download Export */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 md:min-h-[34px] dark:border-slate-700 dark:bg-slate-900">
                  <Search className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search student, rank, or grade…"
                    aria-label="Filter class leaderboard"
                    className="w-full min-w-0 bg-transparent text-base text-slate-900 outline-none sm:text-xs dark:text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleDownloadGradedCsv}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 md:min-h-[34px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export Graded CSV
                </button>
              </div>

              {/* Graded Leaderboard Table */}
              <div className="max-h-80 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <tr>
                      <th className="px-2.5 py-2 font-semibold">Rank</th>
                      <th className="px-2.5 py-2 font-semibold">Student</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Marks</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Top %</th>
                      <th className="px-2.5 py-2 text-center font-semibold">Grade</th>
                      <th className="px-2.5 py-2 text-right font-semibold">CGPA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredLeaderboard.map((row) => (
                      <tr
                        key={row.id}
                        className={
                          row.isSelf
                            ? 'bg-teal-50/80 font-semibold dark:bg-teal-500/15'
                            : 'bg-white dark:bg-slate-950/40'
                        }
                      >
                        <td className="font-mono-num px-2.5 py-1.5 font-bold text-slate-700 dark:text-slate-200">
                          #{row.rank}
                        </td>
                        <td className="max-w-[130px] truncate px-2.5 py-1.5 text-slate-800 dark:text-slate-100">
                          {row.label}
                          {row.isSelf && (
                            <span className="ml-1.5 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              You
                            </span>
                          )}
                        </td>
                        <td className="font-mono-num px-2.5 py-1.5 text-right font-semibold text-slate-900 dark:text-white">
                          {row.score.toFixed(1)}%
                        </td>
                        <td className="font-mono-num px-2.5 py-1.5 text-right text-slate-600 dark:text-slate-300">
                          {row.topPercentile.toFixed(1)}%
                        </td>
                        <td className="px-2.5 py-1.5 text-center">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${getGradeBadgeClasses(
                              row.grade
                            )}`}
                          >
                            {row.grade}
                          </span>
                        </td>
                        <td className="font-mono-num px-2.5 py-1.5 text-right font-bold text-slate-900 dark:text-white">
                          {row.cgpa.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {/* Percentile Rubric */}
          <div>
            <h4 className="mb-2 text-xs font-bold tracking-wide text-slate-800 uppercase dark:text-slate-200">
              Mirai Percentile Grade Rubric (Slide 15)
            </h4>
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0f1e36] text-white">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Percentile Range</th>
                    {csvEvaluation && (
                      <>
                        <th className="px-3 py-2 font-semibold">
                          Ranks (of {csvEvaluation.classSize})
                        </th>
                        <th className="px-3 py-2 text-right font-semibold">Cutoff</th>
                      </>
                    )}
                    <th className="px-3 py-2 text-center font-semibold">Grade</th>
                    <th className="px-3 py-2 text-right font-semibold">CGPA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {MIRAI_RUBRIC.map((band) => {
                    const isActive =
                      activeCourse &&
                      activeCourse.hasCsv &&
                      !activeCourse.isFailOverride &&
                      activeCourse.grade === band.grade;
                    const rankSpan = csvEvaluation
                      ? getBandRanks(band, csvEvaluation.classSize)
                      : null;
                    const cutoffRow = csvEvaluation?.cutoffs.find((c) => c.grade === band.grade);
                    return (
                      <tr
                        key={band.grade}
                        className={
                          isActive
                            ? 'bg-teal-50 font-semibold dark:bg-teal-500/15'
                            : 'bg-white dark:bg-slate-900/40'
                        }
                      >
                        <td className="px-3 py-2 text-slate-800 dark:text-slate-200">
                          {band.rangeText}
                        </td>
                        {csvEvaluation && rankSpan && (
                          <>
                            <td className="font-mono-num px-3 py-2 whitespace-nowrap text-slate-800 dark:text-slate-200">
                              {rankSpan.last >= rankSpan.first ? (
                                <>
                                  {rankSpan.first}–{rankSpan.last}
                                  <span className="ml-1 text-[11px] text-slate-500 dark:text-slate-400">
                                    ({rankSpan.last - rankSpan.first + 1})
                                  </span>
                                </>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="font-mono-num px-3 py-2 text-right text-slate-700 dark:text-slate-200">
                              {cutoffRow?.minScore !== null && cutoffRow?.minScore !== undefined
                                ? `≥${cutoffRow.minScore.toFixed(1)}%`
                                : '—'}
                            </td>
                          </>
                        )}
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${getGradeBadgeClasses(
                              band.grade
                            )}`}
                          >
                            {band.grade}
                          </span>
                        </td>
                        <td className="font-mono-num px-3 py-2 text-right font-bold text-slate-900 dark:text-white">
                          {band.cgpa.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr
                    className={
                      activeCourse?.isFailOverride
                        ? 'bg-rose-50 font-semibold dark:bg-rose-500/20'
                        : 'bg-rose-50/50 dark:bg-rose-500/5'
                    }
                  >
                    <td
                      colSpan={csvEvaluation ? 3 : 1}
                      className="px-3 py-2 text-rose-800 dark:text-rose-200"
                    >
                      Absolute Score &lt; 40.00% (Failing Override)
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-800 dark:text-rose-200">
                        F
                      </span>
                    </td>
                    <td className="font-mono-num px-3 py-2 text-right font-bold text-rose-800 dark:text-rose-200">
                      4.0
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Attendance Rules */}
          <div>
            <h4 className="mb-2 text-xs font-bold tracking-wide text-slate-800 uppercase dark:text-slate-200">
              Attendance Scoring Pattern (Slide 14)
            </h4>
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Attendance %</th>
                    <th className="px-3 py-2 font-semibold">Condition</th>
                    <th className="px-3 py-2 text-right font-semibold">Marks / 10</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {ATTENDANCE_TIERS.map((tier) => (
                    <tr key={tier.range} className="bg-white dark:bg-slate-900/40">
                      <td className="font-mono-num px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">
                        {tier.range}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{tier.note}</td>
                      <td className="font-mono-num px-3 py-2 text-right font-bold text-teal-800 dark:text-teal-300">
                        {tier.marks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
