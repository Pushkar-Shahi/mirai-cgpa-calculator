import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Sparkles, Table2 } from 'lucide-react';
import {
  BreakdownAndRubricPanel,
  type BreakdownPanelTab,
} from './components/BreakdownAndRubricPanel';
import { ClassCsvModal } from './components/ClassCsvModal';
import { CourseInputPanel } from './components/CourseInputPanel';
import { CourseModal } from './components/CourseModal';
import { CsvHubBanner } from './components/CsvHubBanner';
import { ExecutiveScorecard } from './components/ExecutiveScorecard';
import { HeaderBar } from './components/HeaderBar';
import { WhatIfSimulator } from './components/WhatIfSimulator';
import { APP_PRESETS } from './data/presets';
import { calculatePortfolio, simulateWhatIf } from './lib/cgpaEngine';
import { formatFixed2 } from './lib/gradeStyles';
import {
  getDefaultPersistedState,
  loadFromIndexedDb,
  loadFromLocalStorage,
  parseBackupJson,
  saveToIndexedDb,
  saveToLocalStorage,
  type PersistedState,
} from './lib/storage';
import type { ClassCsvData, Course, PrecisionMode } from './types/cgpa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function getSystemPrefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  );
}

function loadInitial(): { state: PersistedState; hadLocalSave: boolean } {
  const prefersDark = getSystemPrefersDark();
  const saved = loadFromLocalStorage(prefersDark);
  if (saved) {
    return { state: saved, hadLocalSave: true };
  }
  return { state: getDefaultPersistedState(prefersDark), hadLocalSave: false };
}

export function App() {
  const [boot] = useState(loadInitial);
  const hasUserEditedRef = useRef(false);

  const [courses, setCourses] = useState<Course[]>(boot.state.courses);
  const [universityCgpa, setUniversityCgpa] = useState<number>(boot.state.universityCgpa);
  const [precisionMode, setPrecisionMode] = useState<PrecisionMode>(boot.state.precisionMode);
  const [activePresetId, setActivePresetId] = useState<string>(boot.state.activePresetId);
  const [isDark, setIsDark] = useState<boolean>(boot.state.isDark);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(boot.state.selectedCourseId);
  const [simOverrides, setSimOverrides] = useState<Record<string, number>>(
    boot.state.simOverrides
  );

  const [modalState, setModalState] = useState<
    { open: false } | { open: true; mode: 'create' | 'edit'; course?: Course }
  >({ open: false });
  const [csvModalCourseId, setCsvModalCourseId] = useState<string | null>(null);
  const [breakdownTab, setBreakdownTab] = useState<BreakdownPanelTab>('breakdown');
  const [mobileTab, setMobileTab] = useState<'courses' | 'breakdown' | 'whatif'>('courses');
  const [importError, setImportError] = useState<string | null>(null);
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    );
  });

  // Recover from IndexedDB if localStorage was unavailable or cleared before user edits
  useEffect(() => {
    if (boot.hadLocalSave) return;
    let active = true;
    loadFromIndexedDb(getSystemPrefersDark()).then((idbState) => {
      if (!active || !idbState || hasUserEditedRef.current) return;
      setCourses(idbState.courses);
      setUniversityCgpa(idbState.universityCgpa);
      setPrecisionMode(idbState.precisionMode);
      setActivePresetId(idbState.activePresetId);
      setIsDark(idbState.isDark);
      setSelectedCourseId(idbState.selectedCourseId);
      setSimOverrides(idbState.simOverrides);
      saveToLocalStorage(idbState);
    });
    return () => {
      active = false;
    };
  }, [boot.hadLocalSave]);

  // Listen for PWA installability events
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Keep a ref to latest snapshot so pagehide/beforeunload always flushes the latest values
  const latestSnapshot = useMemo<PersistedState>(
    () => ({
      courses,
      universityCgpa,
      precisionMode,
      activePresetId,
      isDark,
      selectedCourseId,
      simOverrides,
      updatedAt: Date.now(),
    }),
    [
      courses,
      universityCgpa,
      precisionMode,
      activePresetId,
      isDark,
      selectedCourseId,
      simOverrides,
    ]
  );

  const snapshotRef = useRef(latestSnapshot);
  snapshotRef.current = latestSnapshot;

  useEffect(() => {
    saveToLocalStorage(latestSnapshot);
    void saveToIndexedDb(latestSnapshot);
  }, [latestSnapshot]);

  useEffect(() => {
    const flush = () => {
      saveToLocalStorage(snapshotRef.current);
      void saveToIndexedDb(snapshotRef.current);
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
    };
  }, []);

  const portfolio = useMemo(
    () => calculatePortfolio(courses, universityCgpa, precisionMode),
    [courses, universityCgpa, precisionMode]
  );

  const simulation = useMemo(
    () => simulateWhatIf(courses, universityCgpa, simOverrides, precisionMode),
    [courses, universityCgpa, simOverrides, precisionMode]
  );

  const hasSimOverrides = Object.keys(simOverrides).length > 0;

  const markEdited = () => {
    hasUserEditedRef.current = true;
    setImportError(null);
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = APP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    markEdited();
    const cloned = structuredClone(preset.courses);
    setCourses(cloned);
    setUniversityCgpa(preset.universityCgpa);
    setActivePresetId(preset.id);
    setSelectedCourseId(cloned[0]?.id ?? '');
    setSimOverrides({});
  };

  const handleUpdateCourse = (updated: Course) => {
    markEdited();
    setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setActivePresetId('custom');
  };

  const handleSaveCourseCsv = (courseId: string, csvData: ClassCsvData) => {
    markEdited();
    setCourses((prev) =>
      prev.map((c) => (c.id === courseId ? { ...c, classCsv: csvData } : c))
    );
    setActivePresetId('custom');
  };

  const handleClearCourseCsv = (courseId: string) => {
    markEdited();
    setCourses((prev) =>
      prev.map((c) => (c.id === courseId ? { ...c, classCsv: undefined } : c))
    );
    setActivePresetId('custom');
  };

  const handleSaveCourseModal = (saved: Course) => {
    markEdited();
    if (modalState.open && modalState.mode === 'create') {
      setCourses((prev) => [...prev, saved]);
      setSelectedCourseId(saved.id);
    } else {
      setCourses((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
    }
    setActivePresetId('custom');
    setModalState({ open: false });
  };

  const handleDeleteCourse = (courseId: string) => {
    markEdited();
    setCourses((prev) => {
      const next = prev.filter((c) => c.id !== courseId);
      if (selectedCourseId === courseId) {
        setSelectedCourseId(next[0]?.id ?? '');
      }
      return next;
    });
    setSimOverrides((prev) => {
      if (!(courseId in prev)) return prev;
      const copy = { ...prev };
      delete copy[courseId];
      return copy;
    });
    setActivePresetId('custom');
  };

  const handleApplySimulation = () => {
    if (!hasSimOverrides) return;
    markEdited();
    setCourses((prev) =>
      prev.map((course) => {
        const pct = simOverrides[course.id];
        if (pct === undefined) return course;
        if (course.scoreMode === 'direct') {
          return { ...course, directFinalPercent: pct };
        }
        return {
          ...course,
          components: course.components.map((comp) =>
            comp.kind === 'standard' && comp.isFinalExam
              ? { ...comp, rawMarks: (pct / 100) * Math.max(0, comp.maxWeight) }
              : comp
          ),
        };
      })
    );
    setSimOverrides({});
    setActivePresetId('custom');
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(snapshotRef.current, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mirai-cgpa-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (file: File) => {
    file.text().then((text) => {
      const restored = parseBackupJson(text, getSystemPrefersDark());
      if (!restored) {
        setImportError('Invalid backup file. Please select a JSON file exported from Mirai CGPA Studio.');
        return;
      }
      markEdited();
      setCourses(restored.courses);
      setUniversityCgpa(restored.universityCgpa);
      setPrecisionMode(restored.precisionMode);
      setActivePresetId(restored.activePresetId);
      setIsDark(restored.isDark);
      setSelectedCourseId(restored.selectedCourseId);
      setSimOverrides(restored.simOverrides);
    });
  };

  const handleInstallApp = async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    const result = await deferredInstallPrompt.userChoice;
    if (result.outcome === 'accepted') {
      setDeferredInstallPrompt(null);
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 transition-colors dark:bg-[#070d19] dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-teal-600 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <HeaderBar
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        precisionMode={precisionMode}
        onChangePrecisionMode={(mode) => {
          markEdited();
          setPrecisionMode(mode);
        }}
        isDark={isDark}
        onToggleTheme={() => {
          markEdited();
          setIsDark((d) => !d);
        }}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        canPromptInstall={Boolean(deferredInstallPrompt)}
        isStandalone={isStandalone}
        onInstallApp={handleInstallApp}
        importError={importError}
      />

      <main
        id="main-content"
        className="mx-auto max-w-7xl space-y-4 px-3.5 pt-4 pb-32 sm:space-y-6 sm:px-6 sm:pt-6 md:pb-8 lg:px-8 2xl:max-w-[1440px]"
      >
        {/* Executive Live Scorecard */}
        <ExecutiveScorecard
          portfolio={portfolio}
          precisionMode={precisionMode}
          onChangeUniversityCgpa={(val) => {
            markEdited();
            setUniversityCgpa(val);
            setActivePresetId('custom');
          }}
        />

        {/* Per-Course Class CSV Hub (Separate Web Dev, DSA & Custom Course CSVs) */}
        <CsvHubBanner
          courses={courses}
          portfolio={portfolio}
          selectedCourseId={selectedCourseId}
          onSelectCourse={setSelectedCourseId}
          onSaveCourseCsv={handleSaveCourseCsv}
          onClearCourseCsv={handleClearCourseCsv}
          onOpenCsvModal={(course) => setCsvModalCourseId(course.id)}
        />

        {/* Responsive Bento Grid: Focused 3-Tab Workspace (< md), Tablet 2-Col Bento (md–lg), Sticky Desktop Split (lg+) */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
          <div className={mobileTab === 'courses' ? 'block md:block lg:col-span-7' : 'hidden md:block lg:col-span-7'}>
            <CourseInputPanel
              courses={courses}
              evaluatedCourses={portfolio.evaluatedCourses}
              selectedCourseId={selectedCourseId}
              onSelectCourse={setSelectedCourseId}
              onUpdateCourse={handleUpdateCourse}
              onOpenCreateModal={() => setModalState({ open: true, mode: 'create' })}
              onOpenEditModal={(course) =>
                setModalState({ open: true, mode: 'edit', course })
              }
              onOpenCsvModal={(course) => setCsvModalCourseId(course.id)}
              onOpenLeaderboard={() => {
                setBreakdownTab('leaderboard');
                setMobileTab('breakdown');
              }}
              onDeleteCourse={handleDeleteCourse}
            />
          </div>

          <div
            className={
              mobileTab === 'courses'
                ? 'hidden gap-5 md:grid md:grid-cols-2 lg:sticky lg:top-20 lg:col-span-5 lg:grid-cols-1 lg:gap-6'
                : 'grid grid-cols-1 gap-5 md:grid-cols-2 lg:sticky lg:top-20 lg:col-span-5 lg:grid-cols-1 lg:gap-6'
            }
          >
            <div className={mobileTab === 'breakdown' ? 'block' : 'hidden md:block'}>
              <BreakdownAndRubricPanel
                courses={courses}
                portfolio={portfolio}
                selectedCourseId={selectedCourseId}
                onSelectCourse={setSelectedCourseId}
                onOpenCsvModal={(course) => setCsvModalCourseId(course.id)}
                activeTab={breakdownTab}
                onChangeTab={setBreakdownTab}
              />
            </div>

            <div className={mobileTab === 'whatif' ? 'block' : 'hidden md:block'}>
              <WhatIfSimulator
                simulation={simulation}
                hasOverrides={hasSimOverrides}
                onChangeOverride={(courseId, pct) => {
                  markEdited();
                  setSimOverrides((prev) => ({ ...prev, [courseId]: pct }));
                }}
                onResetSimulator={() => {
                  markEdited();
                  setSimOverrides({});
                }}
                onApplySimulation={handleApplySimulation}
              />
            </div>
          </div>
        </div>
      </main>

      <footer className="mx-auto max-w-7xl border-t border-slate-200/70 px-4 pt-5 pb-28 text-center text-xs text-slate-600 sm:px-6 md:pb-6 lg:px-8 2xl:max-w-[1440px] dark:border-slate-800/70 dark:text-slate-300">
        Mirai School of Technology × University Track (60% / 40% Weighting) • Attendance Tiers,
        &lt;40% Failing Override &amp; Percentile Rubric Engine • Offline-Ready PWA
      </footer>

      {/* Sticky Phone Bottom Dock (< md): Live CGPA Strip + 3-Tab Switcher */}
      <nav
        aria-label="Mobile workspace navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-[#0b1322]/95"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-1.5 text-xs dark:border-slate-800/80">
          <div className="font-mono-num flex items-center gap-2">
            <span className="text-slate-600 dark:text-slate-300">
              M{' '}
              <strong className="text-teal-700 dark:text-teal-300">
                {portfolio.miraiTrackCgpa !== null ? formatFixed2(portfolio.miraiTrackCgpa) : '—'}
              </strong>
            </span>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">•</span>
            <span className="text-slate-600 dark:text-slate-300">
              U <strong className="text-blue-700 dark:text-blue-300">{formatFixed2(portfolio.universityTrackCgpa)}</strong>
            </span>
          </div>
          <div className="font-mono-num flex items-center gap-2">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Final:</span>
            <span className="rounded-md bg-[#0f1e36] px-2 py-0.5 text-xs font-extrabold text-white dark:bg-teal-500/20 dark:text-teal-200">
              {portfolio.finalCgpa !== null ? formatFixed2(portfolio.finalCgpa) : 'CSV?'}
            </span>
            {hasSimOverrides && simulation.simulated.finalCgpa !== null && (
              <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
                Sim {formatFixed2(simulation.simulated.finalCgpa)}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 px-2 py-1.5">
          {[
            { id: 'courses' as const, label: 'Scores', icon: BookOpen },
            { id: 'breakdown' as const, label: 'Breakdown', icon: Table2 },
            { id: 'whatif' as const, label: 'What-If', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = mobileTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMobileTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-teal-500/15 text-teal-800 dark:bg-teal-400/15 dark:text-teal-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {modalState.open && (
        <CourseModal
          mode={modalState.mode}
          initialCourse={modalState.course}
          onSave={handleSaveCourseModal}
          onClose={() => setModalState({ open: false })}
        />
      )}

      {csvModalCourseId && (() => {
        const target = courses.find((c) => c.id === csvModalCourseId);
        if (!target) return null;
        return (
          <ClassCsvModal
            course={target}
            onSaveCsv={(csvData) => {
              handleSaveCourseCsv(target.id, csvData);
              setCsvModalCourseId(null);
            }}
            onClearCsv={() => {
              handleClearCourseCsv(target.id);
              setCsvModalCourseId(null);
            }}
            onClose={() => setCsvModalCourseId(null)}
          />
        );
      })()}
    </div>
  );
}

export default App;
