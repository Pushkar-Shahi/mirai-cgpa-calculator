import { APP_PRESETS } from '../data/presets';
import type {
  AssessmentComponent,
  ClassCsvData,
  ClassCsvEntry,
  Course,
  PrecisionMode,
} from '../types/cgpa';
import { clamp, CLASS_SIZE } from './cgpaEngine';

export const STORAGE_KEY = 'mirai-cgpa-studio-v1';
const IDB_NAME = 'mirai-cgpa-studio-db';
const IDB_STORE = 'snapshots';
const IDB_RECORD_KEY = 'latest';

export interface PersistedState {
  courses: Course[];
  universityCgpa: number;
  precisionMode: PrecisionMode;
  activePresetId: string;
  isDark: boolean;
  selectedCourseId: string;
  simOverrides: Record<string, number>;
  updatedAt: number;
}

function finiteOr(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function sanitizeComponent(raw: unknown): AssessmentComponent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id ? obj.id : `comp-${Math.random().toString(36).slice(2, 7)}`;
  const name = typeof obj.name === 'string' && obj.name ? obj.name : 'Assessment';
  const maxWeight = Math.max(0, finiteOr(obj.maxWeight, 10));

  if (obj.kind === 'attendance') {
    return {
      id,
      name,
      kind: 'attendance',
      maxWeight,
      attendancePercent: clamp(finiteOr(obj.attendancePercent, 0), 0, 100),
      hasMedicalCertificate: Boolean(obj.hasMedicalCertificate),
    };
  }

  return {
    id,
    name,
    kind: 'standard',
    maxWeight,
    rawMarks: clamp(finiteOr(obj.rawMarks, 0), 0, maxWeight),
    isFinalExam: Boolean(obj.isFinalExam),
  };
}

function sanitizeClassCsv(raw: unknown): ClassCsvData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.entries)) return undefined;

  const entries: ClassCsvEntry[] = [];
  obj.entries.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const e = item as Record<string, unknown>;
    const score = typeof e.score === 'number' && Number.isFinite(e.score) ? clamp(e.score, 0, 100) : null;
    if (score === null) return;
    entries.push({
      id: typeof e.id === 'string' && e.id ? e.id : `csv-row-${idx + 1}`,
      label: typeof e.label === 'string' && e.label ? e.label : `Student #${idx + 1}`,
      score,
    });
  });

  if (entries.length === 0) return undefined;
  entries.sort((a, b) => b.score - a.score);

  const selfEntryId =
    typeof obj.selfEntryId === 'string' && entries.some((e) => e.id === obj.selfEntryId)
      ? obj.selfEntryId
      : undefined;

  return {
    fileName: typeof obj.fileName === 'string' && obj.fileName ? obj.fileName : 'class-marks.csv',
    uploadedAt: finiteOr(obj.uploadedAt, Date.now()),
    maxMarks: Math.max(1, finiteOr(obj.maxMarks, 100)),
    entries,
    selfEntryId,
  };
}

function sanitizeCourse(raw: unknown): Course | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.components)) return null;

  const components = obj.components
    .map(sanitizeComponent)
    .filter((c): c is AssessmentComponent => c !== null);

  if (components.length === 0) return null;

  // Saves made before ranks existed hold a manual "top %" instead.
  const legacyRank = (finiteOr(obj.manualPercentile, 15) / 100) * CLASS_SIZE;
  const classCsv = sanitizeClassCsv(obj.classCsv);
  const gradingMode =
    obj.gradingMode === 'csv'
      ? 'csv'
      : obj.gradingMode === 'manual'
        ? 'manual'
        : 'cohort';

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : `course-${Math.random().toString(36).slice(2, 7)}`,
    code: typeof obj.code === 'string' ? obj.code : 'COURSE',
    name: typeof obj.name === 'string' && obj.name ? obj.name : 'Course',
    credits: clamp(finiteOr(obj.credits, 1.0), 0.25, 20),
    gradingMode,
    cohortMean: clamp(finiteOr(obj.cohortMean, 68), 20, 95),
    cohortStdDev: clamp(finiteOr(obj.cohortStdDev, 12), 4, 30),
    manualRank: clamp(Math.round(finiteOr(obj.manualRank, legacyRank)), 1, CLASS_SIZE),
    classCsv,
    components,
  };
}

export function sanitizePersistedState(
  raw: unknown,
  prefersDark: boolean
): PersistedState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.courses)) return null;

  const courses = obj.courses
    .map(sanitizeCourse)
    .filter((c): c is Course => c !== null);

  // Allow empty course list only when explicitly saved as []
  if (obj.courses.length > 0 && courses.length === 0) {
    return null;
  }

  const simOverrides: Record<string, number> = {};
  if (obj.simOverrides && typeof obj.simOverrides === 'object') {
    for (const [k, v] of Object.entries(obj.simOverrides as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        simOverrides[k] = clamp(v, 0, 100);
      }
    }
  }

  const selectedCourseId =
    typeof obj.selectedCourseId === 'string' &&
    courses.some((c) => c.id === obj.selectedCourseId)
      ? obj.selectedCourseId
      : (courses[0]?.id ?? '');

  return {
    courses,
    universityCgpa: clamp(finiteOr(obj.universityCgpa, 0), 0, 10),
    precisionMode: obj.precisionMode === 'round' ? 'round' : 'truncate',
    activePresetId: typeof obj.activePresetId === 'string' ? obj.activePresetId : 'custom',
    isDark: typeof obj.isDark === 'boolean' ? obj.isDark : prefersDark,
    selectedCourseId,
    simOverrides,
    updatedAt: finiteOr(obj.updatedAt, Date.now()),
  };
}

export function getDefaultPersistedState(prefersDark: boolean): PersistedState {
  const defaultPreset = APP_PRESETS[0];
  const courses = structuredClone(defaultPreset.courses);
  return {
    courses,
    universityCgpa: defaultPreset.universityCgpa,
    precisionMode: 'truncate',
    activePresetId: defaultPreset.id,
    isDark: prefersDark,
    selectedCourseId: courses[0]?.id ?? '',
    simOverrides: {},
    updatedAt: 0,
  };
}

export function loadFromLocalStorage(prefersDark: boolean): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizePersistedState(JSON.parse(raw), prefersDark);
  } catch {
    return null;
  }
}

export function saveToLocalStorage(state: PersistedState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveToIndexedDb(state: PersistedState): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(state, IDB_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function loadFromIndexedDb(prefersDark: boolean): Promise<PersistedState | null> {
  const db = await openDatabase();
  if (!db) return null;
  try {
    const raw = await new Promise<unknown>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return sanitizePersistedState(raw, prefersDark);
  } finally {
    db.close();
  }
}

export function parseBackupJson(jsonText: string, prefersDark: boolean): PersistedState | null {
  try {
    return sanitizePersistedState(JSON.parse(jsonText), prefersDark);
  } catch {
    return null;
  }
}
