import type { Course } from '../types/cgpa';

export interface AppPreset {
  id: string;
  name: string;
  description: string;
  universityCgpa: number;
  courses: Course[];
}

export function createWebDevTemplate(overrides?: Partial<Course>): Course {
  return {
    id: overrides?.id ?? 'course-web-dev',
    code: overrides?.code ?? 'WEB-101',
    name: overrides?.name ?? 'Web Development',
    credits: overrides?.credits ?? 1.0,
    gradingMode: overrides?.gradingMode ?? 'cohort',
    cohortMean: overrides?.cohortMean ?? 68,
    cohortStdDev: overrides?.cohortStdDev ?? 12,
    manualRank: overrides?.manualRank ?? 3,
    classCsv: overrides?.classCsv,
    components: overrides?.components ?? [
      {
        id: 'web-att',
        name: 'Attendance %',
        kind: 'attendance',
        maxWeight: 10,
        attendancePercent: 94,
        hasMedicalCertificate: false,
      },
      {
        id: 'web-tests',
        name: 'Bi-Weekly Tests Percentile / Avg',
        kind: 'standard',
        maxWeight: 10,
        rawMarks: 8.8,
      },
      {
        id: 'web-hack',
        name: '3 Hackathon Participation + Viva',
        kind: 'standard',
        maxWeight: 10,
        rawMarks: 9.2,
      },
      {
        id: 'web-cwhw',
        name: 'Classwork & Homework',
        kind: 'standard',
        maxWeight: 15,
        rawMarks: 13.5,
      },
      {
        id: 'web-mid',
        name: 'Mid-Term Exam',
        kind: 'standard',
        maxWeight: 20,
        rawMarks: 17.0,
      },
      {
        id: 'web-final',
        name: 'Final Exam',
        kind: 'standard',
        maxWeight: 35,
        rawMarks: 29.5,
        isFinalExam: true,
      },
    ],
  };
}

export function createDsaTemplate(overrides?: Partial<Course>): Course {
  return {
    id: overrides?.id ?? 'course-dsa',
    code: overrides?.code ?? 'DSA-101',
    name: overrides?.name ?? 'Data Structures & Algorithms (DSA)',
    credits: overrides?.credits ?? 1.0,
    gradingMode: overrides?.gradingMode ?? 'cohort',
    cohortMean: overrides?.cohortMean ?? 68,
    cohortStdDev: overrides?.cohortStdDev ?? 12,
    manualRank: overrides?.manualRank ?? 9,
    classCsv: overrides?.classCsv,
    components: overrides?.components ?? [
      {
        id: 'dsa-att',
        name: 'Attendance %',
        kind: 'attendance',
        maxWeight: 10,
        attendancePercent: 86,
        hasMedicalCertificate: false,
      },
      {
        id: 'dsa-tests',
        name: 'Bi-Weekly Tests Percentile / Avg',
        kind: 'standard',
        maxWeight: 10,
        rawMarks: 7.5,
      },
      {
        id: 'dsa-cwhw',
        name: 'Classwork & Homework',
        kind: 'standard',
        maxWeight: 20,
        rawMarks: 16.0,
      },
      {
        id: 'dsa-mid',
        name: 'Mid-Term Exam',
        kind: 'standard',
        maxWeight: 25,
        rawMarks: 18.5,
      },
      {
        id: 'dsa-final',
        name: 'Final Exam',
        kind: 'standard',
        maxWeight: 35,
        rawMarks: 26.0,
        isFinalExam: true,
      },
    ],
  };
}

/**
 * Verify Student A preset:
 * Web Dev: 10 + 8.8 + 9.2 + 13.5 + 17.0 + 29.5 = 88.0 -> z=(88-68)/12=+1.67 -> Top 4.78% -> Rank 2/34 -> A+ (10.0)
 * DSA: 8 + 7.5 + 16.0 + 18.5 + 26.0 = 76.0 -> z=(76-68)/12=+0.67 -> Top 25.25% -> Rank 9/34 -> A- (9.0)
 * Mirai Track CGPA = (10.0 * 1.0 + 9.0 * 1.0) / 2.0 = 9.50
 * University Track CGPA = 8.77
 * Final CGPA = (9.50 * 0.60) + (8.77 * 0.40) = 9.208 -> 9.20 (truncated)
 */
export const APP_PRESETS: AppPreset[] = [
  {
    id: 'student-a',
    name: 'Student A (Slide 18 Example — 9.20)',
    description: 'Matches Slide 18: Mirai 9.50 (60%) + University 8.77 (40%) = 9.20',
    universityCgpa: 8.77,
    courses: [createWebDevTemplate(), createDsaTemplate()],
  },
  {
    id: 'borderline',
    name: 'Borderline Attendance & Fail Override Demo',
    description: 'Demonstrates 68% attendance w/o Med Cert and <40% F override',
    universityCgpa: 7.45,
    courses: [
      createWebDevTemplate({
        components: [
          {
            id: 'web-att',
            name: 'Attendance %',
            kind: 'attendance',
            maxWeight: 10,
            attendancePercent: 68,
            hasMedicalCertificate: true,
          },
          {
            id: 'web-tests',
            name: 'Bi-Weekly Tests Percentile / Avg',
            kind: 'standard',
            maxWeight: 10,
            rawMarks: 6.0,
          },
          {
            id: 'web-hack',
            name: '3 Hackathon Participation + Viva',
            kind: 'standard',
            maxWeight: 10,
            rawMarks: 7.0,
          },
          {
            id: 'web-cwhw',
            name: 'Classwork & Homework',
            kind: 'standard',
            maxWeight: 15,
            rawMarks: 10.0,
          },
          {
            id: 'web-mid',
            name: 'Mid-Term Exam',
            kind: 'standard',
            maxWeight: 20,
            rawMarks: 12.0,
          },
          {
            id: 'web-final',
            name: 'Final Exam',
            kind: 'standard',
            maxWeight: 35,
            rawMarks: 22.0,
            isFinalExam: true,
          },
        ],
      }),
      createDsaTemplate({
        components: [
          {
            id: 'dsa-att',
            name: 'Attendance %',
            kind: 'attendance',
            maxWeight: 10,
            attendancePercent: 64,
            hasMedicalCertificate: false,
          },
          {
            id: 'dsa-tests',
            name: 'Bi-Weekly Tests Percentile / Avg',
            kind: 'standard',
            maxWeight: 10,
            rawMarks: 4.0,
          },
          {
            id: 'dsa-cwhw',
            name: 'Classwork & Homework',
            kind: 'standard',
            maxWeight: 20,
            rawMarks: 8.5,
          },
          {
            id: 'dsa-mid',
            name: 'Mid-Term Exam',
            kind: 'standard',
            maxWeight: 25,
            rawMarks: 11.0,
          },
          {
            id: 'dsa-final',
            name: 'Final Exam',
            kind: 'standard',
            maxWeight: 35,
            rawMarks: 13.0,
            isFinalExam: true,
          },
        ],
      }),
    ],
  },
  {
    id: 'blank',
    name: 'Reset All Scores to Zero',
    description: 'Keeps default Web Dev & DSA schemes with zeroed inputs',
    universityCgpa: 0,
    courses: [
      createWebDevTemplate({
        components: createWebDevTemplate().components.map((c) =>
          c.kind === 'attendance'
            ? { ...c, attendancePercent: 0, hasMedicalCertificate: false }
            : { ...c, rawMarks: 0 }
        ),
      }),
      createDsaTemplate({
        components: createDsaTemplate().components.map((c) =>
          c.kind === 'attendance'
            ? { ...c, attendancePercent: 0, hasMedicalCertificate: false }
            : { ...c, rawMarks: 0 }
        ),
      }),
    ],
  },
];
