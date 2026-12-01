import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MonitorDown,
  Moon,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import { APP_PRESETS } from '../data/presets';
import type { PrecisionMode } from '../types/cgpa';

interface HeaderBarProps {
  activePresetId: string;
  onSelectPreset: (presetId: string) => void;
  precisionMode: PrecisionMode;
  onChangePrecisionMode: (mode: PrecisionMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  canPromptInstall: boolean;
  isStandalone: boolean;
  onInstallApp: () => void;
  importError: string | null;
}

export function HeaderBar({
  activePresetId,
  onSelectPreset,
  precisionMode,
  onChangePrecisionMode,
  isDark,
  onToggleTheme,
  onExportBackup,
  onImportBackup,
  canPromptInstall,
  isStandalone,
  onInstallApp,
  importError,
}: HeaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showInstallTip, setShowInstallTip] = useState(false);

  const handleInstallClick = () => {
    if (canPromptInstall) {
      onInstallApp();
    } else {
      setShowInstallTip((v) => !v);
    }
  };

  return (
    <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md md:sticky md:top-0 md:z-30 dark:border-slate-800/80 dark:bg-[#0b1322]/90">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-6 md:py-3 lg:px-8">
        {/* 1. Brand */}
        <div className="order-1 flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3 md:flex-initial">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0f1e36] text-white shadow-sm ring-1 ring-slate-900/10 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-400/30"
            aria-hidden="true"
          >
            <svg viewBox="0 0 28 24" className="h-5 w-5 fill-current">
              <path d="M2 21V6.5C2 4.8 3.9 3.9 5.3 4.9L11.5 9.8C12.9 10.9 15.1 10.9 16.5 9.8L22.7 4.9C24.1 3.9 26 4.8 26 6.5V21H21.2V11.8L15.8 15.9C14.7 16.7 13.3 16.7 12.2 15.9L6.8 11.8V21H2Z" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                Mirai × University CGPA Studio
              </h1>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Auto-Saved</span>
                <span className="sm:hidden">Saved</span>
              </span>
            </div>
            <p className="hidden text-xs text-slate-600 sm:block dark:text-slate-300">
              Per-course class CSV percentile grading, attendance rules &amp; What-If simulator
            </p>
          </div>
        </div>

        {/* 2. Install + Theme Toggle (Row 1 right on mobile, far right on desktop) */}
        <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">
          {!isStandalone && (
            <div className="relative">
              <button
                type="button"
                onClick={handleInstallClick}
                title="Install as a standalone desktop/mobile app"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-600 px-3 text-xs font-bold text-white shadow-2xs transition hover:bg-teal-700 md:min-h-[36px]"
              >
                <MonitorDown className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Install</span>
                <span className="hidden sm:inline">Install App</span>
              </button>

              {showInstallTip && !canPromptInstall && (
                <div
                  role="status"
                  className="absolute right-0 z-40 mt-2 hidden w-72 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-xl md:block dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <p className="font-bold text-slate-900 dark:text-white">
                    Install as Standalone App
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs">
                    <li>
                      <strong>Safari (Mac):</strong> File → <em>Add to Dock</em>
                    </li>
                    <li>
                      <strong>Chrome / Edge:</strong> Address bar → <em>Install Mirai CGPA</em>
                    </li>
                    <li>
                      <strong>iPhone / iPad:</strong> Share → <em>Add to Home Screen</em>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 md:h-9 md:w-9 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {isDark ? (
              <Sun className="h-4.5 w-4.5 text-amber-400 md:h-4 md:w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4.5 w-4.5 md:h-4 md:w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* 3. Preset + Precision + Backup Controls (Row 2 full-width on mobile, center on desktop) */}
        <div className="order-3 flex w-full flex-wrap items-center gap-2 md:order-2 md:w-auto">
          {/* Preset selector */}
          <div className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 md:min-h-[36px] md:flex-initial dark:border-slate-700 dark:bg-slate-900">
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <label htmlFor="preset-select" className="sr-only">
              Load preset scenario
            </label>
            <select
              id="preset-select"
              value={activePresetId}
              onChange={(e) => {
                if (e.target.value) onSelectPreset(e.target.value);
              }}
              className="w-full min-w-0 truncate bg-transparent text-sm font-semibold text-slate-800 outline-none md:text-xs dark:text-slate-100"
            >
              <option value="custom" disabled className="dark:bg-slate-900">
                Custom Workspace (Saved)
              </option>
              {APP_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id} className="dark:bg-slate-900">
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          {/* Precision Toggle */}
          <div
            className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900"
            role="group"
            aria-label="Final CGPA decimal precision mode"
          >
            <button
              type="button"
              onClick={() => onChangePrecisionMode('truncate')}
              className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition md:min-h-[28px] ${
                precisionMode === 'truncate'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
              title="Truncate to 2 decimal places (Slide 18 default: 9.208 → 9.20)"
            >
              Truncate (.xx)
            </button>
            <button
              type="button"
              onClick={() => onChangePrecisionMode('round')}
              className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition md:min-h-[28px] ${
                precisionMode === 'round'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
              title="Standard rounding to 2 decimal places (9.208 → 9.21)"
            >
              Round (.xx)
            </button>
          </div>

          {/* Backup Export / Import */}
          <div className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={onExportBackup}
              title="Export your saved CGPA workspace (.json)"
              aria-label="Export backup JSON"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 md:min-h-[28px] md:min-w-0 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Backup</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Restore CGPA workspace from a backup (.json)"
              aria-label="Import backup JSON"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 md:min-h-[28px] md:min-w-0 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Upload className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Restore</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Mobile Install Tip Banner (shown on tap in Safari/iOS) */}
        {showInstallTip && !canPromptInstall && !isStandalone && (
          <div
            role="status"
            className="order-4 w-full rounded-xl border border-teal-200 bg-teal-50/90 p-3 text-xs text-slate-700 md:hidden dark:border-teal-500/30 dark:bg-teal-950/50 dark:text-slate-200"
          >
            <div className="flex items-center justify-between gap-2">
              <strong className="text-slate-900 dark:text-white">Add to Home Screen / Dock</strong>
              <button
                type="button"
                onClick={() => setShowInstallTip(false)}
                className="text-[11px] font-bold text-teal-700 dark:text-teal-300"
              >
                Dismiss
              </button>
            </div>
            <p className="mt-1 text-[11px]">
              On iPhone Safari tap <strong>Share</strong> → <em>Add to Home Screen</em>. On Android
              Chrome tap <strong>⋮</strong> → <em>Install app</em>.
            </p>
          </div>
        )}
      </div>

      {importError && (
        <div className="border-t border-rose-200 bg-rose-50 px-4 py-1.5 text-center text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {importError}
        </div>
      )}
    </header>
  );
}
