import { useState } from 'react';
import { BookMarked, Table2 } from 'lucide-react';
import { ATTENDANCE_TIERS, CLASS_SIZE, getBandRanks, MIRAI_RUBRIC } from '../lib/cgpaEngine';
import { formatFixed2, getGradeBadgeClasses } from '../lib/gradeStyles';
import type { EvaluatedCourse, PortfolioEvaluation } from '../types/cgpa';

interface BreakdownAndRubricPanelProps {
  portfolio: PortfolioEvaluation;
  selectedCourseId: string;
  onSelectCourse: (courseId: string) => void;
}

export function BreakdownAndRubricPanel({
  portfolio,
  selectedCourseId,
  onSelectCourse,
}: BreakdownAndRubricPanelProps) {
  const [tab, setTab] = useState<'breakdown' | 'rubric'>('breakdown');
  const activeCourse: EvaluatedCourse | undefined =
    portfolio.evaluatedCourses.find((c) => c.courseId === selectedCourseId) ??
    portfolio.evaluatedCourses[0];

  return (
    <section
      aria-label="Course Breakdown and Rubric Reference"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#0f172a]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('breakdown')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition md:min-h-[32px] ${
              tab === 'breakdown'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Table2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            Course Breakdown
          </button>
          <button
            type="button"
            onClick={() => setTab('rubric')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition md:min-h-[32px] ${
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
          Mirai Track: {formatFixed2(portfolio.miraiTrackCgpa)} CGPA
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
                        {course.grade}
                      </span>
                      <span className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white">
                        {course.cgpa.toFixed(1)}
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
                        {course.isFailOverride ? '<40%' : `${course.classRank} of ${CLASS_SIZE}`}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                        Quality Pts
                      </span>
                      <span className="font-mono-num font-bold text-teal-800 dark:text-teal-300">
                        {course.qualityPoints.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900">
              <span className="text-slate-700 dark:text-slate-200">
                Total ({portfolio.totalCredits.toFixed(1)} cr)
              </span>
              <span className="font-mono-num text-teal-800 dark:text-teal-300">
                {portfolio.totalQualityPoints.toFixed(2)} QP →{' '}
                {formatFixed2(portfolio.miraiTrackCgpa)} CGPA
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
                  <th className="pb-2.5 text-right">Rank</th>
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
                        {course.isFailOverride ? (
                          <span className="font-semibold text-rose-700 dark:text-rose-300">
                            &lt;40%
                          </span>
                        ) : (
                          <>
                            <span title={`Top ${course.topPercentile.toFixed(1)}%`}>
                              {course.classRank}/{CLASS_SIZE}
                            </span>
                            <span className="block text-[11px] text-slate-500 xl:ml-1 xl:inline dark:text-slate-400">
                              ({course.gradingMode === 'cohort' ? 'Est' : 'Man'})
                            </span>
                          </>
                        )}
                      </td>
                      <td className="py-2.5 text-center">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${getGradeBadgeClasses(
                            course.grade
                          )}`}
                        >
                          {course.grade}
                        </span>
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-bold text-slate-900 dark:text-white">
                        {course.cgpa.toFixed(1)}
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-semibold text-teal-800 dark:text-teal-300">
                        {course.qualityPoints.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50/80 font-bold dark:border-slate-700 dark:bg-slate-900/70">
                  <td className="py-2.5 pl-1 text-slate-900 dark:text-slate-100">Mirai Total</td>
                  <td className="font-mono-num py-2.5 text-right text-slate-800 dark:text-slate-200">
                    {portfolio.totalCredits.toFixed(1)}
                  </td>
                  <td
                    colSpan={3}
                    className="py-2.5 text-right text-[11px] font-medium text-slate-600 dark:text-slate-300"
                  >
                    Weighted Avg = {portfolio.totalQualityPoints.toFixed(2)} /{' '}
                    {portfolio.totalCredits.toFixed(1)}
                  </td>
                  <td className="font-mono-num py-2.5 text-right text-teal-800 dark:text-teal-300">
                    {formatFixed2(portfolio.miraiTrackCgpa)}
                  </td>
                  <td className="font-mono-num py-2.5 text-right text-slate-900 dark:text-white">
                    {portfolio.totalQualityPoints.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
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
                    <th className="px-3 py-2 font-semibold">Ranks (of {CLASS_SIZE})</th>
                    <th className="px-3 py-2 text-center font-semibold">Grade</th>
                    <th className="px-3 py-2 text-right font-semibold">CGPA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {MIRAI_RUBRIC.map((band) => {
                    const isActive =
                      activeCourse && !activeCourse.isFailOverride && activeCourse.grade === band.grade;
                    const { first, last } = getBandRanks(band);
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
                        <td className="font-mono-num px-3 py-2 whitespace-nowrap text-slate-800 dark:text-slate-200">
                          {first}–{last}
                          <span className="ml-1 text-[11px] text-slate-500 dark:text-slate-400">
                            ({last - first + 1})
                          </span>
                        </td>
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
                    <td colSpan={2} className="px-3 py-2 text-rose-800 dark:text-rose-200">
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
