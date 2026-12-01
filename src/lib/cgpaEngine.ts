import type {
  AcademicStanding,
  AssessmentComponent,
  ClassCsvData,
  ClassCsvEvaluation,
  Course,
  CsvCutoffRow,
  EvaluatedComponent,
  EvaluatedCourse,
  GradedCsvRow,
  LetterGrade,
  PortfolioEvaluation,
  PrecisionMode,
  RubricBand,
  WhatIfCourseSimulation,
  WhatIfPortfolioResult,
} from '../types/cgpa';

export const MIRAI_TRACK_WEIGHT = 0.6;
export const UNIVERSITY_TRACK_WEIGHT = 0.4;
export const FAIL_SCORE_THRESHOLD = 40;
export const FAIL_CGPA = 4.0;
export const CLASS_SIZE = 34;

/**
 * Official Mirai CGPA Percentile Rubric (Slide 15).
 * Applied when absolute course score >= 40%.
 */
export const MIRAI_RUBRIC: readonly RubricBand[] = [
  {
    grade: 'A+',
    cgpa: 10.0,
    minPercentile: 0,
    maxPercentile: 10,
    label: 'Top 0–10%',
    rangeText: 'Top 0 – 10% (Best 10%)',
  },
  {
    grade: 'A',
    cgpa: 9.5,
    minPercentile: 10,
    maxPercentile: 20,
    label: 'Top 10–20%',
    rangeText: 'Next 10% (10 – 20%)',
  },
  {
    grade: 'A-',
    cgpa: 9.0,
    minPercentile: 20,
    maxPercentile: 30,
    label: 'Top 20–30%',
    rangeText: 'Next 10% (20 – 30%)',
  },
  {
    grade: 'B+',
    cgpa: 8.5,
    minPercentile: 30,
    maxPercentile: 40,
    label: 'Top 30–40%',
    rangeText: 'Next 10% (30 – 40%)',
  },
  {
    grade: 'B',
    cgpa: 8.0,
    minPercentile: 40,
    maxPercentile: 50,
    label: 'Top 40–50%',
    rangeText: 'Next 10% (40 – 50%)',
  },
  {
    grade: 'B-',
    cgpa: 7.5,
    minPercentile: 50,
    maxPercentile: 60,
    label: 'Top 50–60%',
    rangeText: 'Next 10% (50 – 60%)',
  },
  {
    grade: 'C',
    cgpa: 7.0,
    minPercentile: 60,
    maxPercentile: 70,
    label: 'Top 60–70%',
    rangeText: 'Next 10% (60 – 70%)',
  },
  {
    grade: 'D',
    cgpa: 6.5,
    minPercentile: 70,
    maxPercentile: 80,
    label: 'Top 70–80%',
    rangeText: 'Next 10% (70 – 80%)',
  },
  {
    grade: 'E',
    cgpa: 6.0,
    minPercentile: 80,
    maxPercentile: 100,
    label: 'Bottom 20%',
    rangeText: 'Bottom 20% (80 – 100%)',
  },
] as const;

export const ATTENDANCE_TIERS = [
  { range: '90.00% – 100.00%', marks: 10, note: 'Full marks' },
  { range: '80.00% – 89.99%', marks: 8, note: 'Good standing' },
  { range: '75.00% – 79.99%', marks: 6, note: 'Minimum regular threshold' },
  { range: '60.00% – 74.99%', marks: 4, note: 'Requires Medical Certificate (else 0)' },
  { range: '0.00% – 59.99%', marks: 0, note: 'Zero attendance marks' },
] as const;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Truncates or rounds a numeric value to 2 decimal places.
 * Uses toFixed(6) pre-normalization before Math.floor so exact values like 9.20
 * never underflow to 9.19 due to binary floating-point representation.
 */
export function applyPrecision(value: number, mode: PrecisionMode): number {
  if (!Number.isFinite(value)) return 0;
  const safeScaled = Number((value * 100).toFixed(6));
  if (mode === 'truncate') {
    return Math.floor(safeScaled) / 100;
  }
  return Math.round(safeScaled) / 100;
}

/**
 * Converts Attendance % (0-100) and Medical Certificate flag to earned marks
 * based on Slide 14 and scales proportionally if maxWeight !== 10.
 */
export function calculateAttendanceMarks(
  attendancePercent: number,
  hasMedicalCertificate: boolean,
  maxWeight = 10
): {
  baseMarksOutOf10: number;
  earnedMarks: number;
  tierLabel: string;
  medicalEligible: boolean;
} {
  const pct = clamp(attendancePercent, 0, 100);
  const weight = Math.max(0, maxWeight);

  let baseMarksOutOf10 = 0;
  let tierLabel = 'Below 60% (0/10)';
  let medicalEligible = false;

  if (pct >= 90) {
    baseMarksOutOf10 = 10;
    tierLabel = '90% – 100% (10/10)';
  } else if (pct >= 80) {
    baseMarksOutOf10 = 8;
    tierLabel = '80% – 89.99% (8/10)';
  } else if (pct >= 75) {
    baseMarksOutOf10 = 6;
    tierLabel = '75% – 79.99% (6/10)';
  } else if (pct >= 60) {
    medicalEligible = true;
    baseMarksOutOf10 = hasMedicalCertificate ? 4 : 0;
    tierLabel = hasMedicalCertificate
      ? '60% – 74.99% w/ Med Cert (4/10)'
      : '60% – 74.99% w/o Med Cert (0/10)';
  }

  const earnedMarks = Math.round(((baseMarksOutOf10 / 10) * weight) * 10000) / 10000;
  return {
    baseMarksOutOf10,
    earnedMarks,
    tierLabel,
    medicalEligible,
  };
}

/** Error function approximation (Abramowitz & Stegun 7.1.26). */
function erf(x: number): number {
  const sign = x >= 0 ? 1 : -1;
  const absX = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * absX);
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const y = 1 - poly * Math.exp(-absX * absX);
  return sign * y;
}

export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

/**
 * Estimates cohort top percentile (0.01 = very top, 100 = bottom) from
 * course score using a Normal cohort distribution (mean, stdDev).
 */
export function estimateTopPercentile(
  scorePercent: number,
  cohortMean: number,
  cohortStdDev: number
): number {
  const score = clamp(scorePercent, 0, 100);
  if (cohortStdDev <= 0) {
    return score >= cohortMean ? 5 : 95;
  }
  const z = (score - cohortMean) / cohortStdDev;
  const topPct = (1 - normalCdf(z)) * 100;
  return clamp(Math.round(topPct * 100) / 100, 0.01, 100);
}

/** Estimated class rank (1 = topper): rank k covers the k-th 1/classSize slice of the curve. */
export function estimateRank(topPercentile: number, classSize = CLASS_SIZE): number {
  return clamp(Math.ceil((topPercentile / 100) * classSize), 1, classSize);
}

/** Ranks that fall inside a rubric band. A rank qualifies when rank / classSize is within the band. */
export function getBandRanks(
  band: RubricBand,
  classSize = CLASS_SIZE
): { first: number; last: number } {
  return {
    first: Math.floor((band.minPercentile * classSize) / 100) + 1,
    last: Math.floor((band.maxPercentile * classSize) / 100),
  };
}

/**
 * Computes empirical competition rank (1 = highest score) against an uploaded Class CSV.
 * When selfEntryId is set, that row is excluded so the student's live score replaces it cleanly.
 */
export function rankScoreInCsv(csv: ClassCsvData, scorePercent: number): number {
  const n = csv.entries.length;
  if (n === 0) return 1;
  let higherCount = 0;
  for (const entry of csv.entries) {
    if (csv.selfEntryId && entry.id === csv.selfEntryId) continue;
    if (entry.score > scorePercent) higherCount++;
  }
  return clamp(higherCount + 1, 1, n);
}

/**
 * Evaluates every student in an uploaded descending Class CSV against Slide 15's rubric
 * and computes exact grade cutoffs and optional live student placement.
 */
export function evaluateClassCsvDistribution(
  csv: ClassCsvData,
  userScorePercent?: number
): ClassCsvEvaluation {
  const n = csv.entries.length;
  if (n === 0) {
    return {
      classSize: 0,
      userRank: 1,
      userTopPercentile: 100,
      userGrade: 'F',
      userCgpa: FAIL_CGPA,
      cutoffs: [],
      leaderboard: [],
    };
  }

  const workingEntries = csv.entries
    .map((entry) => {
      const isSelf = Boolean(csv.selfEntryId && entry.id === csv.selfEntryId);
      return {
        ...entry,
        isSelf,
        score: isSelf && userScorePercent !== undefined ? clamp(userScorePercent, 0, 100) : entry.score,
      };
    })
    .sort((a, b) => b.score - a.score);

  const leaderboard: GradedCsvRow[] = [];
  let currentRank = 1;

  for (let i = 0; i < workingEntries.length; i++) {
    const entry = workingEntries[i];
    if (i > 0 && entry.score < workingEntries[i - 1].score) {
      currentRank = i + 1;
    }
    const topPercentile = (currentRank / n) * 100;
    const isFailOverride = entry.score < FAIL_SCORE_THRESHOLD;
    const band = mapPercentileToRubric(topPercentile);

    leaderboard.push({
      id: entry.id,
      rank: currentRank,
      label: entry.label,
      score: Math.round(entry.score * 100) / 100,
      topPercentile: Math.round(topPercentile * 100) / 100,
      grade: isFailOverride ? 'F' : band.grade,
      cgpa: isFailOverride ? FAIL_CGPA : band.cgpa,
      isFailOverride,
      isSelf: entry.isSelf,
    });
  }

  const cutoffs: CsvCutoffRow[] = MIRAI_RUBRIC.map((band) => {
    const { first, last } = getBandRanks(band, n);
    const hasRanks = last >= first;
    const matching = leaderboard.filter((r) => !r.isFailOverride && r.grade === band.grade);
    return {
      grade: band.grade,
      cgpa: band.cgpa,
      rangeText: band.rangeText,
      firstRank: hasRanks ? first : null,
      lastRank: hasRanks ? last : null,
      maxScore: matching.length > 0 ? matching[0].score : null,
      minScore: matching.length > 0 ? matching[matching.length - 1].score : null,
      studentCount: matching.length,
    };
  });

  const failing = leaderboard.filter((r) => r.isFailOverride);
  cutoffs.push({
    grade: 'F',
    cgpa: FAIL_CGPA,
    rangeText: 'Absolute Score < 40.00%',
    firstRank: null,
    lastRank: null,
    maxScore: failing.length > 0 ? failing[0].score : null,
    minScore: failing.length > 0 ? failing[failing.length - 1].score : null,
    studentCount: failing.length,
  });

  const effectiveScore = userScorePercent ?? workingEntries[0].score;
  const userRank = rankScoreInCsv(csv, effectiveScore);
  const userTopPercentile = (userRank / n) * 100;
  const userFail = effectiveScore < FAIL_SCORE_THRESHOLD;
  const userBand = mapPercentileToRubric(userTopPercentile);

  return {
    classSize: n,
    userRank,
    userTopPercentile: Math.round(userTopPercentile * 100) / 100,
    userGrade: userFail ? 'F' : userBand.grade,
    userCgpa: userFail ? FAIL_CGPA : userBand.cgpa,
    cutoffs,
    leaderboard,
  };
}

/**
 * Maps a top percentile (0..100) to the Slide 15 Mirai Rubric band.
 */
export function mapPercentileToRubric(topPercentile: number): RubricBand {
  const pct = clamp(topPercentile, 0, 100);
  for (const band of MIRAI_RUBRIC) {
    if (pct <= band.maxPercentile) {
      return band;
    }
  }
  return MIRAI_RUBRIC[MIRAI_RUBRIC.length - 1];
}

export function evaluateComponent(component: AssessmentComponent): EvaluatedComponent {
  const maxWeight = Math.max(0, component.maxWeight);

  if (component.kind === 'attendance') {
    const att = calculateAttendanceMarks(
      component.attendancePercent,
      component.hasMedicalCertificate,
      maxWeight
    );
    return {
      id: component.id,
      name: component.name,
      kind: 'attendance',
      maxWeight,
      earnedMarks: att.earnedMarks,
      percent: maxWeight > 0 ? (att.earnedMarks / maxWeight) * 100 : 0,
      isFinalExam: false,
      attendanceTierLabel: att.tierLabel,
      medicalEligible: att.medicalEligible,
    };
  }

  const earnedMarks = clamp(component.rawMarks, 0, maxWeight);
  const percent = maxWeight > 0 ? (earnedMarks / maxWeight) * 100 : 0;
  return {
    id: component.id,
    name: component.name,
    kind: 'standard',
    maxWeight,
    earnedMarks,
    percent,
    isFinalExam: Boolean(component.isFinalExam),
  };
}

export function evaluateCourse(course: Course): EvaluatedCourse {
  const evaluatedComponents = course.components.map(evaluateComponent);
  const totalEarnedMarks = evaluatedComponents.reduce((sum, c) => sum + c.earnedMarks, 0);
  const totalMaxWeight = evaluatedComponents.reduce((sum, c) => sum + c.maxWeight, 0);

  const rawPercent = totalMaxWeight > 0 ? (totalEarnedMarks / totalMaxWeight) * 100 : 0;
  const totalScorePercent = clamp(Math.round(rawPercent * 10000) / 10000, 0, 100);

  const hasCsv = course.gradingMode === 'csv' && Boolean(course.classCsv?.entries.length);
  const classSize = hasCsv ? course.classCsv!.entries.length : CLASS_SIZE;

  const classRank = hasCsv
    ? rankScoreInCsv(course.classCsv!, totalScorePercent)
    : course.gradingMode === 'cohort'
      ? estimateRank(
          estimateTopPercentile(totalScorePercent, course.cohortMean, course.cohortStdDev)
        )
      : clamp(Math.round(course.manualRank), 1, CLASS_SIZE);
  const resolvedPercentile = (classRank / classSize) * 100;

  const isFailOverride = totalScorePercent < FAIL_SCORE_THRESHOLD;
  let grade: LetterGrade;
  let cgpa: number;
  let rubricLabel: string;

  if (isFailOverride) {
    grade = 'F';
    cgpa = FAIL_CGPA;
    rubricLabel = 'Absolute < 40% Override';
  } else {
    const band = mapPercentileToRubric(resolvedPercentile);
    grade = band.grade;
    cgpa = band.cgpa;
    rubricLabel = band.label;
  }

  const credits = Math.max(0, course.credits);
  const qualityPoints = credits * cgpa;

  const finalComp = evaluatedComponents.find((c) => c.isFinalExam);

  return {
    courseId: course.id,
    code: course.code,
    name: course.name,
    credits,
    gradingMode: course.gradingMode,
    totalEarnedMarks: Math.round(totalEarnedMarks * 100) / 100,
    totalMaxWeight: Math.round(totalMaxWeight * 100) / 100,
    totalScorePercent: Math.round(totalScorePercent * 100) / 100,
    classRank,
    classSize,
    topPercentile: resolvedPercentile,
    grade,
    cgpa,
    qualityPoints: Math.round(qualityPoints * 10000) / 10000,
    isFailOverride,
    rubricLabel,
    components: evaluatedComponents,
    finalExamComponent: finalComp
      ? {
          id: finalComp.id,
          name: finalComp.name,
          maxWeight: finalComp.maxWeight,
          currentMarks: finalComp.earnedMarks,
          currentPercent: Math.round(finalComp.percent * 100) / 100,
        }
      : undefined,
  };
}

export function getAcademicStanding(finalCgpa: number): AcademicStanding {
  if (finalCgpa >= 9.5) {
    return { title: 'Outstanding — A+ Tier', tier: 'Dean’s Distinction', tone: 'emerald' };
  }
  if (finalCgpa >= 9.0) {
    return { title: 'Excellent — A / A- Tier', tier: 'First Class Distinction', tone: 'teal' };
  }
  if (finalCgpa >= 8.0) {
    return { title: 'Very Good — B / B+ Tier', tier: 'Honours Standing', tone: 'blue' };
  }
  if (finalCgpa >= 7.0) {
    return { title: 'Good — B- / C Tier', tier: 'Good Academic Standing', tone: 'blue' };
  }
  if (finalCgpa >= 6.0) {
    return { title: 'Satisfactory — D / E Tier', tier: 'Passing Standing', tone: 'amber' };
  }
  return { title: 'At Risk — Below Passing Rubric', tier: 'Academic Review Needed', tone: 'rose' };
}

export function calculatePortfolio(
  courses: Course[],
  universityCgpaInput: number,
  precisionMode: PrecisionMode = 'truncate'
): PortfolioEvaluation {
  const evaluatedCourses = courses.map(evaluateCourse);
  const totalCredits = evaluatedCourses.reduce((sum, c) => sum + c.credits, 0);
  const totalQualityPoints = evaluatedCourses.reduce((sum, c) => sum + c.qualityPoints, 0);

  const miraiTrackCgpaRaw = totalCredits > 0 ? totalQualityPoints / totalCredits : 0;
  const miraiTrackCgpa = applyPrecision(miraiTrackCgpaRaw, precisionMode);
  const universityTrackCgpa = clamp(Math.round(universityCgpaInput * 100) / 100, 0, 10);

  const miraiContribution = miraiTrackCgpa * MIRAI_TRACK_WEIGHT;
  const universityContribution = universityTrackCgpa * UNIVERSITY_TRACK_WEIGHT;
  const finalCgpaRaw = miraiContribution + universityContribution;
  const finalCgpa = applyPrecision(finalCgpaRaw, precisionMode);

  return {
    evaluatedCourses,
    totalCredits: Math.round(totalCredits * 100) / 100,
    totalQualityPoints: Math.round(totalQualityPoints * 100) / 100,
    miraiTrackCgpaRaw,
    miraiTrackCgpa,
    universityTrackCgpa,
    miraiContribution,
    universityContribution,
    finalCgpaRaw,
    finalCgpa,
    academicStanding: getAcademicStanding(finalCgpa),
  };
}

function withFinalExamPercent(course: Course, percent: number): Course {
  const clampedPct = clamp(percent, 0, 100);
  return {
    ...course,
    components: course.components.map((comp) =>
      comp.kind === 'standard' && comp.isFinalExam
        ? { ...comp, rawMarks: (clampedPct / 100) * Math.max(0, comp.maxWeight) }
        : comp
    ),
  };
}

/**
 * Lowest Final Exam percentage (0.1 steps) at which `isMet` holds, or null if even 100% falls short.
 * Searches through evaluateCourse so a target always matches the grade it produces.
 * `isMet` must stay true once true as the Final Exam score rises.
 */
function minFinalExamPercent(
  course: Course,
  isMet: (evaluated: EvaluatedCourse) => boolean
): number | null {
  let low = 0;
  let high = 1001;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (isMet(evaluateCourse(withFinalExamPercent(course, mid / 10)))) high = mid;
    else low = mid + 1;
  }
  return low <= 1000 ? low / 10 : null;
}

/**
 * Runs a non-mutating What-If Final Exam simulation across target courses.
 * finalExamPercentOverrides maps courseId -> hypothetical Final Exam score (0-100%).
 */
export function simulateWhatIf(
  courses: Course[],
  universityCgpaInput: number,
  finalExamPercentOverrides: Record<string, number>,
  precisionMode: PrecisionMode = 'truncate'
): WhatIfPortfolioResult {
  const baseline = calculatePortfolio(courses, universityCgpaInput, precisionMode);

  const simulatedCourses: Course[] = courses.map((course) => {
    const overridePct = finalExamPercentOverrides[course.id];
    return overridePct === undefined ? course : withFinalExamPercent(course, overridePct);
  });

  const simulated = calculatePortfolio(simulatedCourses, universityCgpaInput, precisionMode);

  const courseSimulations: WhatIfCourseSimulation[] = courses
    .map((course, idx) => {
      const baseEval = baseline.evaluatedCourses[idx];
      const simEval = simulated.evaluatedCourses[idx];
      if (!baseEval.finalExamComponent || !simEval.finalExamComponent) {
        return null;
      }

      const finalMaxWeight = baseEval.finalExamComponent.maxWeight;
      const minFinalToPassPercent = minFinalExamPercent(course, (e) => !e.isFailOverride);

      let nextTierTarget: WhatIfCourseSimulation['nextTierTarget'] = null;
      const supportsDynamicTarget =
        course.gradingMode === 'cohort' ||
        (course.gradingMode === 'csv' && Boolean(course.classCsv?.entries.length));
      if (supportsDynamicTarget) {
        const currentGradeIdx = MIRAI_RUBRIC.findIndex((b) => b.grade === simEval.grade);
        const targetBand =
          simEval.isFailOverride
            ? MIRAI_RUBRIC[MIRAI_RUBRIC.length - 1]
            : currentGradeIdx > 0
              ? MIRAI_RUBRIC[currentGradeIdx - 1]
              : null;

        if (targetBand) {
          const maxRank = getBandRanks(targetBand, baseEval.classSize).last;
          if (maxRank >= 1) {
            nextTierTarget = {
              grade: targetBand.grade,
              cgpa: targetBand.cgpa,
              maxRank,
              requiredFinalPercent: minFinalExamPercent(course, (e) => e.cgpa >= targetBand.cgpa),
            };
          }
        }
      }

      return {
        courseId: course.id,
        courseName: course.name,
        code: course.code,
        credits: course.credits,
        finalExamMaxWeight: finalMaxWeight,
        currentFinalPercent: baseEval.finalExamComponent.currentPercent,
        simulatedFinalPercent: simEval.finalExamComponent.currentPercent,
        simulatedFinalMarks: Math.round(simEval.finalExamComponent.currentMarks * 100) / 100,
        currentTotalScore: baseEval.totalScorePercent,
        simulatedTotalScore: simEval.totalScorePercent,
        currentGrade: baseEval.grade,
        simulatedGrade: simEval.grade,
        currentCgpa: baseEval.cgpa,
        simulatedCgpa: simEval.cgpa,
        scoreDelta: Math.round((simEval.totalScorePercent - baseEval.totalScorePercent) * 100) / 100,
        cgpaDelta: Math.round((simEval.cgpa - baseEval.cgpa) * 100) / 100,
        minFinalToPassPercent,
        nextTierTarget,
      };
    })
    .filter((item): item is WhatIfCourseSimulation => item !== null);

  return {
    baseline,
    simulated,
    miraiDelta: Math.round((simulated.miraiTrackCgpa - baseline.miraiTrackCgpa) * 100) / 100,
    finalDelta: Math.round((simulated.finalCgpa - baseline.finalCgpa) * 100) / 100,
    courseSimulations,
  };
}
