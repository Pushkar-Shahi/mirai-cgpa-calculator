import { describe, expect, it } from 'vitest';
import { getDefaultPersistedState, parseBackupJson, sanitizePersistedState } from './storage';

describe('storage persistence sanitization', () => {
  it('recovers courses even if universityCgpa or simOverrides were null/corrupted', () => {
    const def = getDefaultPersistedState(false);
    const corrupted = {
      ...def,
      universityCgpa: null,
      simOverrides: { 'course-dsa': 92.5, invalid: 'bad' },
      selectedCourseId: 'non-existent',
    };

    const sanitized = sanitizePersistedState(corrupted, false);
    expect(sanitized).not.toBeNull();
    expect(sanitized!.courses.length).toBe(2);
    expect(sanitized!.universityCgpa).toBe(0);
    expect(sanitized!.simOverrides).toEqual({ 'course-dsa': 92.5 });
    expect(sanitized!.selectedCourseId).toBe(def.courses[0].id);
  });

  it('migrates legacy snapshots by dropping old cohort/manual fields and preserving components + CSV', () => {
    const def = getDefaultPersistedState(false);
    const legacyCourses = def.courses.map((course) => ({
      ...course,
      gradingMode: 'cohort',
      cohortMean: 72,
      cohortStdDev: 14,
      manualRank: 11,
      scoreMode: undefined,
      directFinalPercent: undefined,
    }));

    const sanitized = sanitizePersistedState({ ...def, courses: legacyCourses }, false);
    expect(sanitized).not.toBeNull();
    expect(sanitized!.courses[0].scoreMode).toBe('components');
    expect(sanitized!.courses[0].directFinalPercent).toBe(88);
    expect('gradingMode' in sanitized!.courses[0]).toBe(false);
    expect('cohortMean' in sanitized!.courses[0]).toBe(false);
    expect('manualRank' in sanitized!.courses[0]).toBe(false);
  });

  it('rejects malformed backup JSON and accepts valid exported state', () => {
    expect(parseBackupJson('{bad json', false)).toBeNull();
    const def = getDefaultPersistedState(true);
    def.universityCgpa = 9.12;
    def.activePresetId = 'custom';
    const parsed = parseBackupJson(JSON.stringify(def), false);
    expect(parsed?.universityCgpa).toBe(9.12);
    expect(parsed?.isDark).toBe(true);
  });

  it('preserves separate Web Dev & DSA Class CSVs, selfEntryId, and direct score mode', () => {
    const def = getDefaultPersistedState(false);
    def.courses[0].scoreMode = 'direct';
    def.courses[0].directFinalPercent = 91.5;
    def.courses[0].classCsv = {
      fileName: 'web-batch.csv',
      uploadedAt: 123456,
      maxMarks: 100,
      entries: [
        { id: 'r1', label: 'Aarav', score: 96 },
        { id: 'r2', label: 'Diya', score: 88 },
      ],
      selfEntryId: 'r2',
    };
    def.courses[1].classCsv = {
      fileName: 'dsa-batch.csv',
      uploadedAt: 123459,
      maxMarks: 100,
      entries: [
        { id: 'd1', label: 'Kabir', score: 90 },
        { id: 'd2', label: 'Meera', score: 80 },
        { id: 'd3', label: 'Rohan', score: 70 },
      ],
    };

    const sanitized = sanitizePersistedState(JSON.parse(JSON.stringify(def)), false);
    expect(sanitized?.courses[0].scoreMode).toBe('direct');
    expect(sanitized?.courses[0].directFinalPercent).toBe(91.5);
    expect(sanitized?.courses[0].classCsv?.fileName).toBe('web-batch.csv');
    expect(sanitized?.courses[0].classCsv?.entries).toHaveLength(2);
    expect(sanitized?.courses[0].classCsv?.selfEntryId).toBe('r2');

    expect(sanitized?.courses[1].classCsv?.fileName).toBe('dsa-batch.csv');
    expect(sanitized?.courses[1].classCsv?.entries).toHaveLength(3);
  });
});
