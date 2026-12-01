export type PrecisionMode = 'truncate' | 'round';
export type CourseScoreMode = 'components' | 'direct';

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

export interface ClassCsvEntry {
  id: string;
  label: string;
  score: number;
}

export interface ClassCsvData {
  fileName: string;
  uploadedAt: number;
  maxMarks: number;
  entries: ClassCsvEntry[];
  selfEntryId?: string;
}

export interface CsvCutoffRow {
  grade: LetterGrade;
  cgpa: number;
  rangeText: string;
  firstRank: number | null;
  lastRank: number | null;
  minScore: number | null;
  maxScore: number | null;
  studentCount: number;
}

export interface GradedCsvRow {
  id: string;
  rank: number;
  label: string;
  score: number;
  topPercentile: number;
  grade: LetterGrade;
  cgpa: number;
  isFailOverride: boolean;
  isSelf: boolean;
}

export interface ClassCsvEvaluation {
  classSize: number;
  userRank: number;
  userTopPercentile: number;
  userGrade: LetterGrade;
  userCgpa: number;
  cutoffs: CsvCutoffRow[];
  leaderboard: GradedCsvRow[];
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
  scoreMode: CourseScoreMode;
  directFinalPercent: number;
  classCsv?: ClassCsvData;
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
  scoreMode: CourseScoreMode;
  hasCsv: boolean;
  totalEarnedMarks: number;
  totalMaxWeight: number;
  totalScorePercent: number;
  classRank: number | null;
  classSize: number | null;
  topPercentile: number | null;
  grade: LetterGrade | null;
  cgpa: number | null;
  qualityPoints: number | null;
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
  gradedCourseCount: number;
  pendingCourseCount: number;
  missingCsvCourseNames: string[];
  allCoursesReady: boolean;
  totalCredits: number;
  gradedCredits: number;
  totalQualityPoints: number;
  miraiTrackCgpaRaw: number | null;
  miraiTrackCgpa: number | null;
  universityTrackCgpa: number;
  miraiContribution: number | null;
  universityContribution: number;
  finalCgpaRaw: number | null;
  finalCgpa: number | null;
  academicStanding: AcademicStanding | null;
}

export interface WhatIfCourseSimulation {
  courseId: string;
  courseName: string;
  code: string;
  credits: number;
  scoreMode: CourseScoreMode;
  hasCsv: boolean;
  finalExamMaxWeight: number;
  currentFinalPercent: number;
  simulatedFinalPercent: number;
  simulatedFinalMarks: number;
  currentTotalScore: number;
  simulatedTotalScore: number;
  currentGrade: LetterGrade | null;
  simulatedGrade: LetterGrade | null;
  currentCgpa: number | null;
  simulatedCgpa: number | null;
  scoreDelta: number;
  cgpaDelta: number | null;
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
  miraiDelta: number | null;
  finalDelta: number | null;
  courseSimulations: WhatIfCourseSimulation[];
}
