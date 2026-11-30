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

  it('rejects malformed backup JSON and accepts valid exported state', () => {
    expect(parseBackupJson('{bad json', false)).toBeNull();
    const def = getDefaultPersistedState(true);
    def.universityCgpa = 9.12;
    def.activePresetId = 'custom';
    const parsed = parseBackupJson(JSON.stringify(def), false);
    expect(parsed?.universityCgpa).toBe(9.12);
    expect(parsed?.isDark).toBe(true);
  });
});
