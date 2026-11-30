import type { AcademicStanding, LetterGrade } from '../types/cgpa';

export function formatFixed2(value: number): string {
  return value.toFixed(2);
}

export function getGradeBadgeClasses(grade: LetterGrade): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:bg-emerald-400/15 dark:text-emerald-300 dark:ring-emerald-400/30';
    case 'A-':
    case 'B+':
      return 'bg-teal-500/15 text-teal-700 ring-1 ring-teal-500/30 dark:bg-teal-400/15 dark:text-teal-300 dark:ring-teal-400/30';
    case 'B':
    case 'B-':
      return 'bg-blue-500/15 text-blue-700 ring-1 ring-blue-500/30 dark:bg-blue-400/15 dark:text-blue-300 dark:ring-blue-400/30';
    case 'C':
    case 'D':
      return 'bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/30';
    case 'E':
      return 'bg-orange-500/15 text-orange-700 ring-1 ring-orange-500/30 dark:bg-orange-400/15 dark:text-orange-300 dark:ring-orange-400/30';
    case 'F':
      return 'bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/35 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-400/35';
  }
}

export function getStandingBadgeClasses(tone: AcademicStanding['tone']): string {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-400/40';
    case 'teal':
      return 'bg-teal-400/20 text-teal-200 ring-1 ring-teal-400/40';
    case 'blue':
      return 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/40';
    case 'amber':
      return 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40';
    case 'rose':
      return 'bg-rose-400/20 text-rose-200 ring-1 ring-rose-400/40';
  }
}

export function getProgressBarColor(percent: number): string {
  if (percent >= 80) return 'bg-teal-500 dark:bg-teal-400';
  if (percent >= 60) return 'bg-blue-500 dark:bg-blue-400';
  if (percent >= 40) return 'bg-amber-500 dark:bg-amber-400';
  return 'bg-rose-500 dark:bg-rose-400';
}
