import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { exportBackup, importBackup, resetAllProgress, type BackupPayload } from '../lib/db';
import type { AppSettings } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<Omit<AppSettings, 'id'>>) => Promise<AppSettings>;
  onReloadStore: () => Promise<void>;
}

export function SettingsView({ settings, onUpdateSettings, onReloadStore }: SettingsViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = async () => {
    try {
      const payload = await exportBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wortkarte-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage({ type: 'ok', text: `Exported ${payload.cards.length} cards to JSON.` });
    } catch {
      setMessage({ type: 'err', text: 'Failed to export backup.' });
    }
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      const result = await importBackup(parsed);
      await onReloadStore();
      setMessage({
        type: 'ok',
        text: `Imported ${result.cardsCount} cards and ${result.logsCount} review logs.`,
      });
    } catch {
      setMessage({ type: 'err', text: 'Invalid backup file. Please select a Wortkarte JSON export.' });
    }
  };

  const handleReset = async () => {
    await resetAllProgress();
    await onReloadStore();
    setConfirmReset(false);
    setMessage({ type: 'ok', text: 'All study progress has been reset.' });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1c1b18] sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[#656159]">
            Tune your daily study pace and FSRS scheduler. Stored locally in your browser.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2 text-xs font-semibold text-[#be123c] transition-colors hover:bg-[#ffe4e6]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Reset All Progress
        </button>
      </div>

      {confirmReset && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-4">
          <span className="text-sm font-medium text-[#be123c]">
            Are you sure? Every review log and FSRS schedule will be erased.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleReset()}
              className="rounded-lg bg-[#be123c] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#9f1239]"
            >
              Yes, reset everything
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#656159] hover:text-[#1c1b18]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {message && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            message.type === 'ok'
              ? 'border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]'
              : 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Scheduler settings */}
      <section className="space-y-6 rounded-2xl border border-[#e7e2d8] bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-[#1c1b18]">FSRS Scheduler</h2>

        <div>
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-[#1c1b18]" htmlFor="retention">
              Target Retention
            </label>
            <span className="rounded-lg bg-[#eff6ff] px-2.5 py-0.5 font-mono text-sm font-semibold text-[#1d4ed8]">
              {Math.round(settings.requestRetention * 100)}%
            </span>
          </div>
          <input
            id="retention"
            type="range"
            min={0.8}
            max={0.97}
            step={0.01}
            value={settings.requestRetention}
            onChange={(e) =>
              void onUpdateSettings({ requestRetention: parseFloat(e.target.value) })
            }
            className="mt-2.5 w-full accent-[#1c1b18]"
          />
          <p className="mt-1.5 text-xs text-[#656159]">
            Higher retention (e.g. 95% before an exam) schedules more frequent reviews. Default is
            90%.
          </p>
        </div>

        <p className="border-t border-[#f1ede4] pt-4 text-xs text-[#656159]">
          Continuous study mode is active — there is no daily word limit. Due reviews always come
          first, followed by unseen words for as long as you want to study.
        </p>
      </section>

      {/* Study preferences */}
      <section className="space-y-4 rounded-2xl border border-[#e7e2d8] bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-[#1c1b18]">Study Preferences</h2>

        <ToggleRow
          label="Show article (der/die/das) on card front"
          description="Turn this off if you want to recall the noun gender before flipping."
          checked={settings.showArticleHint}
          onChange={(checked) => void onUpdateSettings({ showArticleHint: checked })}
        />

        <div className="border-t border-[#f1ede4] pt-4">
          <ToggleRow
            label="Auto-pronounce German words"
            description="Uses your browser's German (de-DE) text-to-speech voice when a card appears."
            checked={settings.autoSpeak}
            onChange={(checked) => void onUpdateSettings({ autoSpeak: checked })}
          />
        </div>

        <div className="border-t border-[#f1ede4] pt-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold text-[#1c1b18]" htmlFor="speech-rate">
              Speech Speed
            </label>
            <span className="rounded-lg bg-[#f5f2eb] px-2.5 py-0.5 font-mono text-sm font-semibold text-[#1c1b18]">
              {(settings.speechRate ?? 0.78).toFixed(2)}×
            </span>
          </div>
          <input
            id="speech-rate"
            type="range"
            min={0.55}
            max={1.1}
            step={0.01}
            value={settings.speechRate ?? 0.78}
            onChange={(e) => void onUpdateSettings({ speechRate: parseFloat(e.target.value) })}
            className="mt-2.5 w-full accent-[#1c1b18]"
          />
          <p className="mt-1.5 text-xs text-[#656159]">
            Default is 0.78× for clearer German pronunciation. Lower it further if words feel fast.
          </p>
        </div>
      </section>

      {/* Data backup */}
      <section className="space-y-4 rounded-2xl border border-[#e7e2d8] bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-[#1c1b18]">Local Backup</h2>
        <p className="text-xs text-[#656159]">
          Your progress is stored only in this browser&apos;s IndexedDB. Export a JSON file to back
          up or move to another device.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e7e2d8] bg-[#faf8f4] px-4 py-2 text-sm font-semibold text-[#1c1b18] hover:bg-[#efebe2]"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e7e2d8] bg-[#faf8f4] px-4 py-2 text-sm font-semibold text-[#1c1b18] hover:bg-[#efebe2]"
          >
            <Upload className="h-4 w-4" />
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
              e.target.value = '';
            }}
          />
        </div>
      </section>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div className="text-sm font-semibold text-[#1c1b18]">{label}</div>
        <div className="mt-0.5 text-xs text-[#656159]">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-[#1c1b18]' : 'bg-[#d6d0c4]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
