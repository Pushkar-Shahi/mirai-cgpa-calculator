import { buildSampleCourseCsv } from '../lib/csvParser';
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
    scoreMode: overrides?.scoreMode ?? 'components',
    directFinalPercent: overrides?.directFinalPercent ?? 88.0,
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
    scoreMode: overrides?.scoreMode ?? 'components',
    directFinalPercent: overrides?.directFinalPercent ?? 76.0,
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
 * Slide 18 Demo uses distinct Web Dev (36-student) & DSA (32-student) CSVs:
 * Web Dev: 88.0% -> #3/36 (8.33%) -> A+ (10.0)
 * DSA:     76.0% -> #8/32 (25.00%) -> A- (9.0)
 * Mirai Track CGPA = (10.0 * 1.0 + 9.0 * 1.0) / 2.0 = 9.50
 * University Track CGPA = 8.77
 * Final CGPA = (9.50 * 0.60) + (8.77 * 0.40) = 9.208 -> 9.20 (truncated)
 */
export const APP_PRESETS: AppPreset[] = [
  {
    id: 'clean-csv-workspace',
    name: 'My Courses (Upload Web Dev & DSA CSVs)',
    description: 'Separate Web Dev & DSA slots waiting for your descending class marks CSVs',
    universityCgpa: 8.77,
    courses: [createWebDevTemplate(), createDsaTemplate()],
  },
  {
    id: 'slide-18-demo',
    name: 'Demo: Sample Web Dev + DSA CSVs (9.20)',
    description: 'Preloaded distinct Web Dev & DSA CSVs matching Slide 18: 9.50 Mirai + 8.77 Univ = 9.20',
    universityCgpa: 8.77,
    courses: [
      createWebDevTemplate({
        classCsv: buildSampleCourseCsv('Web Development', 'web-dev-sample.csv'),
      }),
      createDsaTemplate({
        classCsv: buildSampleCourseCsv('DSA', 'dsa-sample.csv'),
      }),
    ],
  },
  {
    id: 'blank',
    name: 'Reset All Scores & CSVs to Zero',
    description: 'Clears uploaded CSVs and resets Web Dev, DSA & University CGPA to zero',
    universityCgpa: 0,
    courses: [
      createWebDevTemplate({
        scoreMode: 'components',
        directFinalPercent: 0,
        classCsv: undefined,
        components: createWebDevTemplate().components.map((c) =>
          c.kind === 'attendance'
            ? { ...c, attendancePercent: 0, hasMedicalCertificate: false }
            : { ...c, rawMarks: 0 }
        ),
      }),
      createDsaTemplate({
        scoreMode: 'components',
        directFinalPercent: 0,
        classCsv: undefined,
        components: createDsaTemplate().components.map((c) =>
          c.kind === 'attendance'
            ? { ...c, attendancePercent: 0, hasMedicalCertificate: false }
            : { ...c, rawMarks: 0 }
        ),
      }),
    ],
  },
];
