import type { AcademicStanding, LetterGrade } from '../types/cgpa';

export function formatFixed2(value: number): string {
  return value.toFixed(2);
}

export function getGradeBadgeClasses(grade: LetterGrade | null): string {
  if (!grade) {
    return 'bg-amber-500/15 text-amber-800 ring-1 ring-amber-600/30 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/35';
  }
  switch (grade) {
    case 'A+':
    case 'A':
      return 'bg-emerald-500/15 text-emerald-800 ring-1 ring-emerald-600/30 dark:bg-emerald-400/15 dark:text-emerald-300 dark:ring-emerald-400/35';
    case 'A-':
    case 'B+':
      return 'bg-teal-500/15 text-teal-800 ring-1 ring-teal-600/30 dark:bg-teal-400/15 dark:text-teal-300 dark:ring-teal-400/35';
    case 'B':
    case 'B-':
      return 'bg-blue-500/15 text-blue-800 ring-1 ring-blue-600/30 dark:bg-blue-400/15 dark:text-blue-300 dark:ring-blue-400/35';
    case 'C':
    case 'D':
      return 'bg-amber-500/15 text-amber-800 ring-1 ring-amber-600/30 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/35';
    case 'E':
      return 'bg-orange-500/15 text-orange-800 ring-1 ring-orange-600/30 dark:bg-orange-400/15 dark:text-orange-300 dark:ring-orange-400/35';
    case 'F':
      return 'bg-rose-500/15 text-rose-800 ring-1 ring-rose-600/35 dark:bg-rose-500/20 dark:text-rose-200 dark:ring-rose-400/40';
  }
}

export function getStandingBadgeClasses(tone: AcademicStanding['tone']): string {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-400/45';
    case 'teal':
      return 'bg-teal-400/20 text-teal-100 ring-1 ring-teal-400/45';
    case 'blue':
      return 'bg-sky-400/20 text-sky-100 ring-1 ring-sky-400/45';
    case 'amber':
      return 'bg-amber-400/20 text-amber-100 ring-1 ring-amber-400/45';
    case 'rose':
      return 'bg-rose-400/20 text-rose-100 ring-1 ring-rose-400/45';
  }
}

export function getProgressBarColor(percent: number): string {
  if (percent >= 80) return 'bg-teal-600 dark:bg-teal-400';
  if (percent >= 60) return 'bg-blue-600 dark:bg-blue-400';
  if (percent >= 40) return 'bg-amber-600 dark:bg-amber-400';
  return 'bg-rose-600 dark:bg-rose-400';
}
