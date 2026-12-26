import { BookOpen, Flame, Languages, LayoutGrid, Layers, List, Settings } from 'lucide-react';
import { LEVELS } from '../data/goetheA1';
import { LEVEL_THEMES } from '../lib/format';
import type { AppView, VocabLevel } from '../types';

interface NavbarProps {
  view: AppView;
  selectedLevel: VocabLevel;
  onSelectLevel: (level: VocabLevel) => void;
  onNavigate: (view: AppView) => void;
  studyDueCount: number;
  pluralDueCount: number;
  verbDueCount: number;
  streakDays: number;
}

export function Navbar({
  view,
  selectedLevel,
  onSelectLevel,
  onNavigate,
  studyDueCount,
  pluralDueCount,
  verbDueCount,
  streakDays,
}: NavbarProps) {
  const levelTheme = LEVEL_THEMES[selectedLevel];

  const primaryItems: Array<{
    id: AppView;
    label: string;
    mobileLabel: string;
    icon: typeof LayoutGrid;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Today', mobileLabel: 'Today', icon: LayoutGrid },
    {
      id: 'meaning',
      label: 'Study',
      mobileLabel: 'Study',
      icon: BookOpen,
      badge: studyDueCount > 0 ? studyDueCount : undefined,
    },
    {
      id: 'plural',
      label: 'Plurals',
      mobileLabel: 'Plurals',
      icon: Layers,
      badge: pluralDueCount > 0 ? pluralDueCount : undefined,
    },
    {
      id: 'conjugation',
      label: 'Verbs',
      mobileLabel: 'Verbs',
      icon: Languages,
      badge: verbDueCount > 0 ? verbDueCount : undefined,
    },
  ];

  const utilityItems: Array<{ id: AppView; label: string; icon: typeof List; badge?: number }> = [
    { id: 'words', label: 'Word List', icon: List },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-[#e2e8f0] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 md:py-3">
          {/* Logo + Active Course */}
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="group flex shrink-0 items-center gap-2.5 text-left focus:outline-none"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#4f46e5] to-[#6366f1] font-display text-base font-bold text-white shadow-sm shadow-indigo-500/25 transition-transform group-hover:scale-105 md:h-9 md:w-9 md:text-lg">
                W
              </span>
              <div className="md:hidden lg:block">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-base font-bold leading-none tracking-tight text-[#0f172a] md:text-lg">
                    Wortkarte
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none ${levelTheme.solidBg} ${levelTheme.solidText} lg:hidden`}
                  >
                    {selectedLevel}
                  </span>
                </div>
                <div className="mt-0.5 hidden text-[11px] font-medium tracking-wide text-[#64748b] lg:block">
                  German {selectedLevel} · FSRS
                </div>
              </div>
            </button>

            {/* Quick Course Switcher (desktop) */}
            <div
              className="hidden items-center gap-0.5 rounded-xl border border-[#e2e8f0] bg-[#f4f6fb] p-0.5 lg:flex"
              aria-label="Active course level"
            >
              {LEVELS.map((lvl) => {
                const active = lvl === selectedLevel;
                const lt = LEVEL_THEMES[lvl];
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onSelectLevel(lvl)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-all ${
                      active
                        ? `${lt.solidBg} ${lt.solidText} shadow-sm`
                        : 'text-[#64748b] hover:bg-white hover:text-[#0f172a]'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 md:flex">
            {[...primaryItems, ...utilityItems].map((item) => {
              const active = view === item.id;
              const Icon = item.icon;
              const badge = 'badge' in item ? item.badge : undefined;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-semibold transition-all lg:px-3 ${
                    active
                      ? 'bg-[#4f46e5] text-white shadow-sm shadow-indigo-500/20'
                      : 'text-[#475569] hover:bg-[#f1f5f9] hover:text-[#0f172a]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {badge !== undefined && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        active ? 'bg-white/25 text-white' : 'bg-[#e0e7ff] text-[#4338ca]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Mobile right actions: streak + Word List + Settings */}
          <div className="flex items-center gap-1.5 md:hidden">
            <div className="inline-flex items-center gap-1 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-bold text-[#334155]">
              <Flame className={`h-3 w-3 ${streakDays > 0 ? 'text-amber-500' : 'text-[#94a3b8]'}`} />
              <span>{streakDays}d</span>
            </div>
            {utilityItems.map((item) => {
              const active = view === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  onClick={() => onNavigate(item.id)}
                  className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                    active
                      ? 'bg-[#4f46e5] text-white shadow-sm'
                      : 'border border-[#e2e8f0] bg-white text-[#475569]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          {/* Desktop streak pill */}
          <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1 text-xs font-bold text-[#334155] xl:flex">
            <Flame className={`h-3.5 w-3.5 ${streakDays > 0 ? 'text-amber-500' : 'text-[#94a3b8]'}`} />
            <span>{streakDays}d streak</span>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e2e8f0] bg-white/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          {primaryItems.map((item) => {
            const active = view === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition-colors ${
                  active ? 'bg-[#4f46e5] text-white shadow-sm' : 'text-[#64748b]'
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {item.badge !== undefined && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] rounded-full px-1 py-0.25 text-center text-[9px] font-bold leading-tight ${
                        active ? 'bg-white text-[#4f46e5]' : 'bg-[#e0e7ff] text-[#4338ca]'
                      }`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="truncate">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
