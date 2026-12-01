import { describe, expect, it } from 'vitest';
import {
  applyPrecision,
  calculateAttendanceMarks,
  calculatePortfolio,
  CLASS_SIZE,
  estimateRank,
  estimateTopPercentile,
  evaluateCourse,
  getBandRanks,
  mapPercentileToRubric,
  MIRAI_RUBRIC,
  simulateWhatIf,
} from './cgpaEngine';
import { APP_PRESETS, createDsaTemplate, createWebDevTemplate } from '../data/presets';
import type { Course } from '../types/cgpa';

describe('calculateAttendanceMarks', () => {
  it('follows every Mirai attendance tier accurately', () => {
    expect(calculateAttendanceMarks(100, false).earnedMarks).toBe(10);
    expect(calculateAttendanceMarks(90, false).earnedMarks).toBe(10);
    expect(calculateAttendanceMarks(89.99, false).earnedMarks).toBe(8);
    expect(calculateAttendanceMarks(80, false).earnedMarks).toBe(8);
    expect(calculateAttendanceMarks(79.99, false).earnedMarks).toBe(6);
    expect(calculateAttendanceMarks(75, false).earnedMarks).toBe(6);
    expect(calculateAttendanceMarks(74.99, true).earnedMarks).toBe(4);
    expect(calculateAttendanceMarks(74.99, false).earnedMarks).toBe(0);
    expect(calculateAttendanceMarks(60, true).earnedMarks).toBe(4);
    expect(calculateAttendanceMarks(60, false).earnedMarks).toBe(0);
    expect(calculateAttendanceMarks(59.99, true).earnedMarks).toBe(0);
    expect(calculateAttendanceMarks(0, true).earnedMarks).toBe(0);
  });

  it('scales proportionally when custom course defines non-10 attendance weight', () => {
    expect(calculateAttendanceMarks(95, false, 15).earnedMarks).toBe(15);
    expect(calculateAttendanceMarks(82, false, 20).earnedMarks).toBe(16);
    expect(calculateAttendanceMarks(65, true, 15).earnedMarks).toBe(6);
  });
});

describe('mapPercentileToRubric', () => {
  it('maps all 9 percentile slabs cleanly at exact boundaries', () => {
    expect(mapPercentileToRubric(0)).toMatchObject({ grade: 'A+', cgpa: 10.0 });
    expect(mapPercentileToRubric(10)).toMatchObject({ grade: 'A+', cgpa: 10.0 });
    expect(mapPercentileToRubric(10.01)).toMatchObject({ grade: 'A', cgpa: 9.5 });
    expect(mapPercentileToRubric(20)).toMatchObject({ grade: 'A', cgpa: 9.5 });
    expect(mapPercentileToRubric(25)).toMatchObject({ grade: 'A-', cgpa: 9.0 });
    expect(mapPercentileToRubric(35)).toMatchObject({ grade: 'B+', cgpa: 8.5 });
    expect(mapPercentileToRubric(45)).toMatchObject({ grade: 'B', cgpa: 8.0 });
    expect(mapPercentileToRubric(55)).toMatchObject({ grade: 'B-', cgpa: 7.5 });
    expect(mapPercentileToRubric(65)).toMatchObject({ grade: 'C', cgpa: 7.0 });
    expect(mapPercentileToRubric(75)).toMatchObject({ grade: 'D', cgpa: 6.5 });
    expect(mapPercentileToRubric(80)).toMatchObject({ grade: 'D', cgpa: 6.5 });
    expect(mapPercentileToRubric(80.01)).toMatchObject({ grade: 'E', cgpa: 6.0 });
    expect(mapPercentileToRubric(100)).toMatchObject({ grade: 'E', cgpa: 6.0 });
  });
});

describe('class of 34', () => {
  it('splits ranks 1–34 across the rubric bands and grades every rank accordingly', () => {
    expect(CLASS_SIZE).toBe(34);
    expect(MIRAI_RUBRIC.map((band) => getBandRanks(band))).toEqual(
      [[1, 3], [4, 6], [7, 10], [11, 13], [14, 17], [18, 20], [21, 23], [24, 27], [28, 34]].map(
        ([first, last]) => ({ first, last })
      )
    );
    for (const band of MIRAI_RUBRIC) {
      const { first, last } = getBandRanks(band);
      for (let rank = first; rank <= last; rank++) {
        const course = createWebDevTemplate({ gradingMode: 'manual', manualRank: rank });
        expect(evaluateCourse(course)).toMatchObject({ classRank: rank, grade: band.grade });
      }
    }
  });

  it('keeps estimated ranks inside 1–34', () => {
    expect(estimateRank(0.01)).toBe(1);
    expect(estimateRank(50)).toBe(17);
    expect(estimateRank(100)).toBe(34);
  });

  it('suggests the lowest Final Exam score that really earns the pass or the next grade', () => {
    for (let other = 0; other <= 1; other += 0.05) {
      const base = createDsaTemplate();
      const course: Course = {
        ...base,
        components: base.components.map((c) =>
          c.kind === 'standard' ? { ...c, rawMarks: c.maxWeight * other } : c
        ),
      };
      const [sim] = simulateWhatIf([course], 8, {}).courseSimulations;
      const at = (pct: number) =>
        simulateWhatIf([course], 8, { [course.id]: pct }).simulated.evaluatedCourses[0];

      const pass = sim.minFinalToPassPercent;
      if (pass !== null) {
        expect(at(pass).isFailOverride).toBe(false);
        if (pass > 0) expect(at(pass - 0.1).isFailOverride).toBe(true);
      }

      const target = sim.nextTierTarget;
      if (target?.requiredFinalPercent != null) {
        const reached = at(target.requiredFinalPercent);
        expect(reached.cgpa).toBeGreaterThanOrEqual(target.cgpa);
        expect(reached.classRank).toBeLessThanOrEqual(target.maxRank);
        if (target.requiredFinalPercent > 0) {
          expect(at(target.requiredFinalPercent - 0.1).cgpa).toBeLessThan(target.cgpa);
        }
      }
    }
  });
});

describe('evaluateCourse & Failing Override', () => {
  it('forces Grade F and CGPA 4.0 when absolute score < 40% even in manual Top 1% mode', () => {
    const course: Course = {
      id: 'test-fail',
      code: 'TST-1',
      name: 'Failing Check',
      credits: 1.0,
      gradingMode: 'manual',
      cohortMean: 68,
      cohortStdDev: 12,
      manualRank: 1,
      components: [
        {
          id: 'c1',
          name: 'Attendance',
          kind: 'attendance',
          maxWeight: 10,
          attendancePercent: 50,
          hasMedicalCertificate: false,
        },
        {
          id: 'c2',
          name: 'Exam',
          kind: 'standard',
          maxWeight: 90,
          rawMarks: 39.99,
          isFinalExam: true,
        },
      ],
    };

    const evaluated = evaluateCourse(course);
    expect(evaluated.totalScorePercent).toBe(39.99);
    expect(evaluated.isFailOverride).toBe(true);
    expect(evaluated.grade).toBe('F');
    expect(evaluated.cgpa).toBe(4.0);
  });

  it('passes at exactly 40.00% and uses percentile rubric', () => {
    const course: Course = {
      id: 'test-pass',
      code: 'TST-2',
      name: 'Pass Boundary Check',
      credits: 1.0,
      gradingMode: 'manual',
      cohortMean: 68,
      cohortStdDev: 12,
      manualRank: 29,
      components: [
        {
          id: 'c1',
          name: 'Exam',
          kind: 'standard',
          maxWeight: 100,
          rawMarks: 40,
          isFinalExam: true,
        },
      ],
    };

    const evaluated = evaluateCourse(course);
    expect(evaluated.totalScorePercent).toBe(40);
    expect(evaluated.isFailOverride).toBe(false);
    expect(evaluated.grade).toBe('E');
    expect(evaluated.cgpa).toBe(6.0);
  });

  it('estimates lower topPercentile (better rank) monotonically as score rises', () => {
    const pLow = estimateTopPercentile(50, 68, 12);
    const pMid = estimateTopPercentile(68, 68, 12);
    const pHigh = estimateTopPercentile(85, 68, 12);
    expect(pMid).toBe(50);
    expect(pHigh).toBeLessThan(pMid);
    expect(pMid).toBeLessThan(pLow);
  });
});

describe('applyPrecision & Slide 18 Student A Verification', () => {
  it('handles truncation without IEEE-754 underflow and standard rounding', () => {
    expect(applyPrecision(9.208, 'truncate')).toBe(9.2);
    expect(applyPrecision(9.208, 'round')).toBe(9.21);
    // Floating-point edge: 9.50 * 0.6 + 8.75 * 0.4 = 9.2
    expect(applyPrecision(9.5 * 0.6 + 8.75 * 0.4, 'truncate')).toBe(9.2);
  });

  it('matches Slide 18 Student A example exactly (Mirai 9.50, Univ 8.77 => Final 9.20)', () => {
    const studentA = APP_PRESETS[0];
    const portfolio = calculatePortfolio(studentA.courses, studentA.universityCgpa, 'truncate');

    expect(portfolio.evaluatedCourses[0].totalMaxWeight).toBe(100);
    expect(portfolio.evaluatedCourses[1].totalMaxWeight).toBe(100);
    expect(portfolio.evaluatedCourses[0].grade).toBe('A+');
    expect(portfolio.evaluatedCourses[0].cgpa).toBe(10.0);
    expect(portfolio.evaluatedCourses[1].grade).toBe('A-');
    expect(portfolio.evaluatedCourses[1].cgpa).toBe(9.0);
    expect(portfolio.miraiTrackCgpa).toBe(9.5);
    expect(portfolio.universityTrackCgpa).toBe(8.77);
    expect(portfolio.finalCgpa).toBe(9.2);

    const roundedPortfolio = calculatePortfolio(studentA.courses, studentA.universityCgpa, 'round');
    expect(roundedPortfolio.finalCgpa).toBe(9.21);
  });

  it('computes credit-weighted Mirai Track CGPA properly across unequal credits', () => {
    const web = createWebDevTemplate({ credits: 2.0 }); // 10.0 * 2 = 20
    const dsa = createDsaTemplate({ credits: 1.0 }); // 9.0 * 1 = 9
    const portfolio = calculatePortfolio([web, dsa], 8.0, 'truncate');
    // (20 + 9) / 3 = 9.6666... -> 9.66 truncated
    expect(portfolio.miraiTrackCgpa).toBe(9.66);
    expect(portfolio.totalCredits).toBe(3);
  });
});

describe('simulateWhatIf', () => {
  it('simulates Final Exam overrides non-destructively and returns accurate deltas', () => {
    const courses = [createWebDevTemplate(), createDsaTemplate()];
    // Lower DSA Final Exam from ~74% (26/35) to 0% -> total 50.0%
    // Increase DSA Final Exam to 100% (35/35) -> total 85.0% -> A+ (10.0) -> Mirai = 10.0
    const result = simulateWhatIf(courses, 8.77, { 'course-dsa': 100 }, 'truncate');

    expect(result.baseline.miraiTrackCgpa).toBe(9.5);
    expect(result.simulated.miraiTrackCgpa).toBe(10.0);
    expect(result.miraiDelta).toBe(0.5);
    // Final: 10.0 * 0.6 + 8.77 * 0.4 = 6.0 + 3.508 = 9.508 -> 9.50
    expect(result.simulated.finalCgpa).toBe(9.5);
    expect(result.finalDelta).toBe(0.3);
    // Ensure original course array was not mutated
    const origFinal = courses[1].components.find((c) => c.isFinalExam);
    expect(origFinal?.kind === 'standard' ? origFinal.rawMarks : null).toBe(26);
  });
});
