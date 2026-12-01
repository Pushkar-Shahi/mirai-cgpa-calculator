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

  it('converts an older saved "top %" into a rank out of 34', () => {
    const def = getDefaultPersistedState(false);
    const legacy = def.courses.map(({ manualRank: _unused, ...course }, i) => ({
      ...course,
      manualPercentile: [15, 100][i],
    }));

    const sanitized = sanitizePersistedState({ ...def, courses: legacy }, false);
    expect(sanitized!.courses.map((c) => c.manualRank)).toEqual([5, 34]);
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

  it('preserves uploaded Class CSV entries and selfEntryId across sanitization', () => {
    const def = getDefaultPersistedState(false);
    def.courses[0].gradingMode = 'csv';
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

    const sanitized = sanitizePersistedState(JSON.parse(JSON.stringify(def)), false);
    expect(sanitized?.courses[0].gradingMode).toBe('csv');
    expect(sanitized?.courses[0].classCsv?.fileName).toBe('web-batch.csv');
    expect(sanitized?.courses[0].classCsv?.entries).toHaveLength(2);
    expect(sanitized?.courses[0].classCsv?.selfEntryId).toBe('r2');
  });
});
