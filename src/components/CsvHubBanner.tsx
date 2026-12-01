import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { evaluateClassCsvDistribution } from '../lib/cgpaEngine';
import { buildSampleCourseCsv, tryAutoBuildCourseCsv } from '../lib/csvParser';
import { getGradeBadgeClasses } from '../lib/gradeStyles';
import type { ClassCsvData, Course, EvaluatedCourse, PortfolioEvaluation } from '../types/cgpa';

interface CsvHubBannerProps {
  courses: Course[];
  portfolio: PortfolioEvaluation;
  selectedCourseId: string;
  onSelectCourse: (courseId: string) => void;
  onSaveCourseCsv: (courseId: string, csv: ClassCsvData) => void;
  onClearCourseCsv: (courseId: string) => void;
  onOpenCsvModal: (course: Course) => void;
}

function getCsvSignature(csv: ClassCsvData): string {
  const sample = csv.entries
    .slice(0, 12)
    .map((e) => e.score.toFixed(2))
    .join(',');
  return `${csv.entries.length}:${sample}`;
}

export function CsvHubBanner({
  courses,
  portfolio,
  selectedCourseId,
  onSelectCourse,
  onSaveCourseCsv,
  onClearCourseCsv,
  onOpenCsvModal,
}: CsvHubBannerProps) {
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);

  const duplicateCourses = useMemo(() => {
    const seen = new Map<string, string>();
    const pairs: [string, string][] = [];
    for (const c of courses) {
      if (!c.classCsv?.entries.length) continue;
      const sig = getCsvSignature(c.classCsv);
      const existingName = seen.get(sig);
      if (existingName) {
        pairs.push([existingName, c.name]);
      } else {
        seen.set(sig, c.name);
      }
    }
    return pairs;
  }, [courses]);

  const handleQuickFile = async (course: Course, file: File) => {
    setUploadError(null);
    const text = await file.text();
    const built = tryAutoBuildCourseCsv(text, file.name);
    if (built) {
      onSaveCourseCsv(course.id, built);
      onSelectCourse(course.id);
      return;
    }
    setUploadError(
      `Could not auto-detect numeric marks in "${file.name}". Opening column mapper for ${course.code}.`
    );
    onOpenCsvModal(course);
  };

  if (courses.length === 0) return null;

  const gridColsClass =
    courses.length === 1
      ? 'grid-cols-1'
      : courses.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

  return (
    <section
      aria-label="Per-Course Class CSV Hub"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#0f172a]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <FileSpreadsheet
              className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <h2 className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base dark:text-white">
              Course Class CSVs (Percentile Grading)
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Upload a separate descending marks CSV per course — your Final % matches into that
            course&apos;s CSV to compute Course CGPA, Mirai Track CGPA (60%), and Final CGPA.
          </p>
        </div>

        <div className="shrink-0">
          {portfolio.allCoursesReady ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {portfolio.gradedCourseCount}/{courses.length} Course CSVs Ready
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {portfolio.gradedCourseCount}/{courses.length} CSVs Loaded ·{' '}
              {portfolio.pendingCourseCount} Upload Needed
            </span>
          )}
        </div>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          {uploadError}
        </div>
      )}

      {duplicateCourses.length > 0 && (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Notice: <strong>{duplicateCourses[0][0]}</strong> and{' '}
            <strong>{duplicateCourses[0][1]}</strong> currently have identical CSV scores. Make sure
            each course uses its own class CSV!
          </span>
        </div>
      )}

      <div className={`mt-3.5 grid gap-3 ${gridColsClass}`}>
        {courses.map((course, idx) => {
          const ev: EvaluatedCourse | undefined = portfolio.evaluatedCourses[idx];
          const csvData = course.classCsv;
          const hasCsv = Boolean(csvData?.entries.length);
          const isSelected = course.id === selectedCourseId;
          const csvEval =
            hasCsv && csvData && ev
              ? evaluateClassCsvDistribution(csvData, ev.totalScorePercent)
              : null;
          const top10Cutoff = csvEval?.cutoffs.find((c) => c.grade === 'A+')?.minScore ?? null;

          return (
            <div
              key={course.id}
              data-testid={`csv-slot-${course.id}`}
              className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                isSelected
                  ? 'border-teal-500 bg-teal-50/35 ring-2 ring-teal-500/15 dark:border-teal-400/70 dark:bg-teal-500/10'
                  : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50'
              }`}
            >
              {/* Clickable header selects active course */}
              <div
                onClick={() => onSelectCourse(course.id)}
                className="cursor-pointer space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold text-slate-700 uppercase dark:bg-slate-800 dark:text-slate-200">
                      {course.code}
                    </span>
                    <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {course.name}
                    </h3>
                  </div>

                  {hasCsv ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300">
                      {csvData!.entries.length} Students
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                      Upload CSV needed
                    </span>
                  )}
                </div>

                {hasCsv && ev && csvEval ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-800 dark:text-slate-100">
                        {csvData!.fileName}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
                        Your {ev.totalScorePercent.toFixed(1)}% → Rank #{ev.classRank}/
                        {ev.classSize}
                        {top10Cutoff !== null && ` • A+ ≥ ${top10Cutoff.toFixed(1)}%`}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-extrabold ${getGradeBadgeClasses(
                          ev.grade
                        )}`}
                      >
                        {ev.grade}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                        {ev.cgpa?.toFixed(1)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-amber-300/80 bg-amber-50/50 px-2.5 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                    Upload <strong>{course.code}</strong> descending marks CSV to evaluate your{' '}
                    <span className="font-mono-num font-bold">
                      {ev?.totalScorePercent.toFixed(1) ?? '0.0'}%
                    </span>{' '}
                    percentile CGPA.
                  </p>
                )}
              </div>

              {/* Quick Actions */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <input
                  ref={(el) => {
                    fileInputRefs.current[course.id] = el;
                  }}
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/plain"
                  aria-label={`Upload CSV file for ${course.name}`}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleQuickFile(course, file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRefs.current[course.id]?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0f1e36] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800 md:min-h-[30px] md:py-1 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {hasCsv ? 'Replace CSV' : `Upload ${course.code} CSV`}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenCsvModal(course)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 md:min-h-[30px] md:py-1 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {hasCsv ? 'Map / Preview' : 'Paste CSV'}
                </button>

                {!hasCsv ? (
                  <button
                    type="button"
                    onClick={() => {
                      const sample = buildSampleCourseCsv(course.name);
                      if (sample) {
                        onSaveCourseCsv(course.id, sample);
                        onSelectCourse(course.id);
                      }
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 md:min-h-[30px] md:py-1 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Sample
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onClearCourseCsv(course.id)}
                    aria-label={`Clear CSV for ${course.name}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 md:min-h-[30px] md:py-1 dark:border-rose-500/30 dark:bg-slate-950 dark:text-rose-300 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
