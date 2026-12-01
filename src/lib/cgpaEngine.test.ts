import { describe, expect, it } from 'vitest';
import {
  applyPrecision,
  calculateAttendanceMarks,
  calculatePortfolio,
  evaluateClassCsvDistribution,
  evaluateCourse,
  getBandRanks,
  mapPercentileToRubric,
  MIRAI_RUBRIC,
  simulateWhatIf,
} from './cgpaEngine';
import { APP_PRESETS, createDsaTemplate, createWebDevTemplate } from '../data/presets';
import { buildSampleCourseCsv } from './csvParser';
import type { ClassCsvData, Course } from '../types/cgpa';

function makeCsv(scores: number[], fileName = 'batch.csv'): ClassCsvData {
  return {
    fileName,
    uploadedAt: 1,
    maxMarks: 100,
    entries: scores.map((score, idx) => ({
      id: `row-${idx + 1}`,
      label: `Student ${idx + 1}`,
      score,
    })),
  };
}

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

describe('Pending & Partial CSV Portfolio States', () => {
  it('returns null grades & CGPA when a course has no CSV yet', () => {
    const clean = APP_PRESETS[0]; // default clean workspace with no CSVs uploaded
    const evalWeb = evaluateCourse(clean.courses[0]);

    expect(evalWeb.hasCsv).toBe(false);
    expect(evalWeb.totalScorePercent).toBe(88);
    expect(evalWeb.grade).toBeNull();
    expect(evalWeb.cgpa).toBeNull();

    const portfolio = calculatePortfolio(clean.courses, clean.universityCgpa, 'truncate');
    expect(portfolio.gradedCourseCount).toBe(0);
    expect(portfolio.pendingCourseCount).toBe(2);
    expect(portfolio.allCoursesReady).toBe(false);
    expect(portfolio.miraiTrackCgpa).toBeNull();
    expect(portfolio.finalCgpa).toBeNull();
  });

  it('computes provisional Mirai & Final CGPA when only one course has an uploaded CSV', () => {
    const webOnly = createWebDevTemplate({
      classCsv: buildSampleCourseCsv('Web Development', 'web.csv'),
    });
    const dsaMissing = createDsaTemplate({ classCsv: undefined });

    const portfolio = calculatePortfolio([webOnly, dsaMissing], 8.77, 'truncate');
    expect(portfolio.gradedCourseCount).toBe(1);
    expect(portfolio.pendingCourseCount).toBe(1);
    expect(portfolio.missingCsvCourseNames).toEqual(['Data Structures & Algorithms (DSA)']);
    expect(portfolio.allCoursesReady).toBe(false);
    // Web Dev 88.0% -> #3/36 (A+ 10.0)
    expect(portfolio.miraiTrackCgpa).toBe(10.0);
    // 10.0*0.6 + 8.77*0.4 = 9.508 -> 9.50
    expect(portfolio.finalCgpa).toBe(9.5);
  });
});

describe('Direct Final % Mode & Failing Override with CSV', () => {
  it('evaluates directFinalPercent directly against the course CSV', () => {
    const course = createWebDevTemplate({
      scoreMode: 'direct',
      directFinalPercent: 95,
      classCsv: makeCsv([98, 94, 90, 86, 82, 78, 74, 70, 65, 60]),
    });
    const ev = evaluateCourse(course);
    expect(ev.totalScorePercent).toBe(95);
    expect(ev.classRank).toBe(2); // beats 94, behind 98 -> 2/10 (20%) => A (9.5)
    expect(ev.grade).toBe('A');
    expect(ev.cgpa).toBe(9.5);
  });

  it('forces Grade F and CGPA 4.0 when absolute score < 40% even if ranked Top 10% in CSV', () => {
    const course: Course = {
      id: 'test-fail',
      code: 'TST-1',
      name: 'Failing Check',
      credits: 1.0,
      scoreMode: 'components',
      directFinalPercent: 39.99,
      classCsv: makeCsv([39.99, 35, 30, 25, 20, 18, 15, 12, 10, 5]),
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
    expect(evaluated.classRank).toBe(1);
    expect(evaluated.isFailOverride).toBe(true);
    expect(evaluated.grade).toBe('F');
    expect(evaluated.cgpa).toBe(4.0);
  });

  it('passes at exactly 40.00% and uses CSV percentile rubric', () => {
    const course: Course = {
      id: 'test-pass',
      code: 'TST-2',
      name: 'Pass Boundary Check',
      credits: 1.0,
      scoreMode: 'direct',
      directFinalPercent: 40,
      classCsv: makeCsv([90, 85, 80, 75, 70, 65, 60, 55, 50, 38]),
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
    expect(evaluated.classRank).toBe(10); // 10/10 = 100% -> Bottom 20% E (6.0)
    expect(evaluated.isFailOverride).toBe(false);
    expect(evaluated.grade).toBe('E');
    expect(evaluated.cgpa).toBe(6.0);
  });
});

describe('applyPrecision & Slide 18 Distinct CSV Demo Verification', () => {
  it('handles truncation without IEEE-754 underflow and standard rounding', () => {
    expect(applyPrecision(9.208, 'truncate')).toBe(9.2);
    expect(applyPrecision(9.208, 'round')).toBe(9.21);
    expect(applyPrecision(9.5 * 0.6 + 8.75 * 0.4, 'truncate')).toBe(9.2);
  });

  it('matches Slide 18 example using separate Web Dev & DSA CSVs (Mirai 9.50, Univ 8.77 => 9.20)', () => {
    const demo = APP_PRESETS.find((p) => p.id === 'slide-18-demo')!;
    const portfolio = calculatePortfolio(demo.courses, demo.universityCgpa, 'truncate');

    expect(portfolio.allCoursesReady).toBe(true);
    expect(portfolio.evaluatedCourses[0].classSize).toBe(36);
    expect(portfolio.evaluatedCourses[1].classSize).toBe(32);
    expect(portfolio.evaluatedCourses[0].grade).toBe('A+');
    expect(portfolio.evaluatedCourses[0].cgpa).toBe(10.0);
    expect(portfolio.evaluatedCourses[1].grade).toBe('A-');
    expect(portfolio.evaluatedCourses[1].cgpa).toBe(9.0);
    expect(portfolio.miraiTrackCgpa).toBe(9.5);
    expect(portfolio.universityTrackCgpa).toBe(8.77);
    expect(portfolio.finalCgpa).toBe(9.2);

    const rounded = calculatePortfolio(demo.courses, demo.universityCgpa, 'round');
    expect(rounded.finalCgpa).toBe(9.21);
  });

  it('computes credit-weighted Mirai Track CGPA properly across unequal credits', () => {
    const demo = APP_PRESETS.find((p) => p.id === 'slide-18-demo')!;
    const web = { ...demo.courses[0], credits: 2.0 }; // 10.0 * 2 = 20
    const dsa = { ...demo.courses[1], credits: 1.0 }; // 9.0 * 1 = 9
    const portfolio = calculatePortfolio([web, dsa], 8.0, 'truncate');
    expect(portfolio.miraiTrackCgpa).toBe(9.66);
    expect(portfolio.totalCredits).toBe(3);
  });
});

describe('Class CSV empirical ranking, cutoffs & What-If targets', () => {
  it('handles getBandRanks cleanly for arbitrary cohort sizes and guards size <= 0', () => {
    expect(getBandRanks(MIRAI_RUBRIC[0], 0)).toEqual({ first: 1, last: 0 });
    expect(getBandRanks(MIRAI_RUBRIC[0], 100)).toEqual({ first: 1, last: 10 });
  });

  it('grades 100 descending students into exact 10/10/.../20 percentile slabs with <40% F override', () => {
    const csv = makeCsv(
      Array.from({ length: 100 }, (_, i) => 100 - i * 0.65),
      'batch100.csv'
    );

    const result = evaluateClassCsvDistribution(csv);
    expect(result.classSize).toBe(100);
    expect(result.cutoffs.find((c) => c.grade === 'A+')?.studentCount).toBe(10);
    expect(result.cutoffs.find((c) => c.grade === 'A')?.studentCount).toBe(10);
    expect(result.cutoffs.find((c) => c.grade === 'A-')?.studentCount).toBe(10);
    expect(result.cutoffs.find((c) => c.grade === 'D')?.studentCount).toBe(10);
    const eCount = result.cutoffs.find((c) => c.grade === 'E')?.studentCount ?? 0;
    const fCount = result.cutoffs.find((c) => c.grade === 'F')?.studentCount ?? 0;
    expect(eCount + fCount).toBe(20);
    expect(fCount).toBeGreaterThan(0);
  });

  it('gives tied scores the exact same competition rank and grade', () => {
    const csv = makeCsv([98, 95, 95, 92, 88, 84, 80, 75, 70, 60], 'ties.csv');
    const result = evaluateClassCsvDistribution(csv);
    expect(result.leaderboard[1]).toMatchObject({ rank: 2, topPercentile: 20, grade: 'A' });
    expect(result.leaderboard[2]).toMatchObject({ rank: 2, topPercentile: 20, grade: 'A' });
    expect(result.leaderboard[3]).toMatchObject({ rank: 4, topPercentile: 40, grade: 'B+' });
  });

  it('solves What-If Final Exam & Direct % targets accurately against uploaded CSV', () => {
    const scores = [99, 97, 92, 88, 82, 78, 72, 65, 55, 45];
    const csv: ClassCsvData = {
      ...makeCsv(scores, 'high-batch.csv'),
      selfEntryId: 'row-4',
    };

    const web = createWebDevTemplate({ classCsv: csv });
    const evalWeb = evaluateCourse(web);
    expect(evalWeb.classSize).toBe(10);
    expect(evalWeb.classRank).toBe(4);
    expect(evalWeb.grade).toBe('B+');
    expect(evalWeb.cgpa).toBe(8.5);

    const [sim] = simulateWhatIf([web], 8.77, {}, 'truncate').courseSimulations;
    expect(sim.nextTierTarget?.grade).toBe('A-');
    expect(sim.nextTierTarget?.maxRank).toBe(3);
    expect(sim.nextTierTarget?.requiredFinalPercent).not.toBeNull();

    const atTarget = simulateWhatIf(
      [web],
      8.77,
      { [web.id]: sim.nextTierTarget!.requiredFinalPercent! },
      'truncate'
    ).simulated.evaluatedCourses[0];
    expect(atTarget.cgpa).toBeGreaterThanOrEqual(9.0);

    // Direct Final % mode supports What-If overrides seamlessly without mutating course
    const directCourse = createWebDevTemplate({
      scoreMode: 'direct',
      directFinalPercent: 70,
      classCsv: csv,
    });
    const directSim = simulateWhatIf([directCourse], 8.0, { [directCourse.id]: 97 }, 'truncate');
    expect(directSim.simulated.evaluatedCourses[0].totalScorePercent).toBe(97);
    expect(directSim.simulated.evaluatedCourses[0].grade).toBe('A');
    expect(directCourse.directFinalPercent).toBe(70);

    // If Rank #3 is 95 (> max achievable 93.5 with components), requiredFinalPercent is null
    const unreachableCsv: ClassCsvData = {
      ...csv,
      entries: makeCsv([99, 97, 95, 88, 82, 78, 72, 65, 55, 45]).entries,
    };
    const [unreachableSim] = simulateWhatIf(
      [createWebDevTemplate({ classCsv: unreachableCsv })],
      8.77,
      {},
      'truncate'
    ).courseSimulations;
    expect(unreachableSim.nextTierTarget?.requiredFinalPercent).toBeNull();
  });
});
