import { BookOpen, Flame, Keyboard, Languages, LayoutGrid, Layers, List, Settings } from 'lucide-react';
import type { AppView } from '../types';

interface NavbarProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  meaningDueCount: number;
  typingDueCount: number;
  pluralDueCount: number;
  verbDueCount: number;
  streakDays: number;
}

export function Navbar({
  view,
  onNavigate,
  meaningDueCount,
  typingDueCount,
  pluralDueCount,
  verbDueCount,
  streakDays,
}: NavbarProps) {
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
      label: 'Flashcard',
      mobileLabel: 'Cards',
      icon: BookOpen,
      badge: meaningDueCount > 0 ? meaningDueCount : undefined,
    },
    {
      id: 'typing',
      label: 'Writing',
      mobileLabel: 'Write',
      icon: Keyboard,
      badge: typingDueCount > 0 ? typingDueCount : undefined,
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
      <header className="sticky top-0 z-20 border-b border-[#e7e2d8]/90 bg-[#faf8f4]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 md:py-3">
          {/* Logo */}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="group flex shrink-0 items-center gap-2.5 text-left focus:outline-none"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1c1b18] font-display text-base font-semibold text-[#faf8f4] shadow-sm transition-transform group-hover:scale-105 md:h-9 md:w-9 md:text-lg">
              W
            </span>
            <div className="md:hidden lg:block">
              <div className="font-display text-base font-semibold leading-none tracking-tight text-[#1c1b18] md:text-lg">
                Wortkarte
              </div>
              <div className="mt-0.5 hidden text-[11px] font-medium tracking-wide text-[#656159] lg:block">
                Goethe A1 · FSRS
              </div>
            </div>
          </button>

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
                  className={`relative flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors lg:px-3 ${
                    active
                      ? 'bg-[#1c1b18] text-[#faf8f4]'
                      : 'text-[#656159] hover:bg-[#efebe2] hover:text-[#1c1b18]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {badge !== undefined && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                        active ? 'bg-[#faf8f4]/20 text-[#faf8f4]' : 'bg-[#dbeafe] text-[#1d4ed8]'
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
            <div className="inline-flex items-center gap-1 rounded-full border border-[#e7e2d8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#57534e]">
              <Flame className={`h-3 w-3 ${streakDays > 0 ? 'text-amber-500' : 'text-[#a8a29e]'}`} />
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
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    active
                      ? 'bg-[#1c1b18] text-[#faf8f4]'
                      : 'border border-[#e7e2d8] bg-white text-[#656159]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          {/* Desktop streak pill */}
          <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[#e7e2d8] bg-white px-3 py-1 text-xs font-semibold text-[#57534e] xl:flex">
            <Flame className={`h-3.5 w-3.5 ${streakDays > 0 ? 'text-amber-500' : 'text-[#a8a29e]'}`} />
            <span>{streakDays}d streak</span>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e7e2d8] bg-[#faf8f4]/95 px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          {primaryItems.map((item) => {
            const active = view === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors ${
                  active ? 'bg-[#1c1b18] text-[#faf8f4]' : 'text-[#656159]'
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {item.badge !== undefined && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] rounded-full px-1 py-0.25 text-center text-[9px] font-bold leading-tight ${
                        active ? 'bg-[#3b82f6] text-white' : 'bg-[#dbeafe] text-[#1d4ed8]'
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
