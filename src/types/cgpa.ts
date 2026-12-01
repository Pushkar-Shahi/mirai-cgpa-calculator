export type PrecisionMode = 'truncate' | 'round';
export type GradingMode = 'cohort' | 'manual';

export type LetterGrade =
  | 'A+'
  | 'A'
  | 'A-'
  | 'B+'
  | 'B'
  | 'B-'
  | 'C'
  | 'D'
  | 'E'
  | 'F';

export interface RubricBand {
  grade: Exclude<LetterGrade, 'F'>;
  cgpa: number;
  minPercentile: number;
  maxPercentile: number;
  label: string;
  rangeText: string;
}

export interface AttendanceComponent {
  id: string;
  name: string;
  kind: 'attendance';
  maxWeight: number;
  attendancePercent: number;
  hasMedicalCertificate: boolean;
  isFinalExam?: false;
}

export interface StandardComponent {
  id: string;
  name: string;
  kind: 'standard';
  maxWeight: number;
  rawMarks: number;
  isFinalExam?: boolean;
}

export type AssessmentComponent = AttendanceComponent | StandardComponent;

export interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  gradingMode: GradingMode;
  cohortMean: number;
  cohortStdDev: number;
  manualRank: number;
  components: AssessmentComponent[];
}

export interface EvaluatedComponent {
  id: string;
  name: string;
  kind: 'attendance' | 'standard';
  maxWeight: number;
  earnedMarks: number;
  percent: number;
  isFinalExam: boolean;
  attendanceTierLabel?: string;
  medicalEligible?: boolean;
}

export interface EvaluatedCourse {
  courseId: string;
  code: string;
  name: string;
  credits: number;
  gradingMode: GradingMode;
  totalEarnedMarks: number;
  totalMaxWeight: number;
  totalScorePercent: number;
  classRank: number;
  topPercentile: number;
  grade: LetterGrade;
  cgpa: number;
  qualityPoints: number;
  isFailOverride: boolean;
  rubricLabel: string;
  components: EvaluatedComponent[];
  finalExamComponent?: {
    id: string;
    name: string;
    maxWeight: number;
    currentMarks: number;
    currentPercent: number;
  };
}

export interface AcademicStanding {
  title: string;
  tier: string;
  tone: 'emerald' | 'teal' | 'blue' | 'amber' | 'rose';
}

export interface PortfolioEvaluation {
  evaluatedCourses: EvaluatedCourse[];
  totalCredits: number;
  totalQualityPoints: number;
  miraiTrackCgpaRaw: number;
  miraiTrackCgpa: number;
  universityTrackCgpa: number;
  miraiContribution: number;
  universityContribution: number;
  finalCgpaRaw: number;
  finalCgpa: number;
  academicStanding: AcademicStanding;
}

export interface WhatIfCourseSimulation {
  courseId: string;
  courseName: string;
  code: string;
  credits: number;
  finalExamMaxWeight: number;
  currentFinalPercent: number;
  simulatedFinalPercent: number;
  simulatedFinalMarks: number;
  currentTotalScore: number;
  simulatedTotalScore: number;
  currentGrade: LetterGrade;
  simulatedGrade: LetterGrade;
  currentCgpa: number;
  simulatedCgpa: number;
  scoreDelta: number;
  cgpaDelta: number;
  minFinalToPassPercent: number | null;
  nextTierTarget: {
    grade: Exclude<LetterGrade, 'F'>;
    cgpa: number;
    maxRank: number;
    requiredFinalPercent: number | null;
  } | null;
}

export interface WhatIfPortfolioResult {
  baseline: PortfolioEvaluation;
  simulated: PortfolioEvaluation;
  miraiDelta: number;
  finalDelta: number;
  courseSimulations: WhatIfCourseSimulation[];
}
