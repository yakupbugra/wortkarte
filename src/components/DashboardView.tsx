import { ArrowRight, BookOpenCheck, Check, CheckCircle2, Flame, Lock, Target } from 'lucide-react';
import { getCategoriesForLevel, LEVELS, WORDS_BY_LEVEL } from '../data/goetheA1';
import { LEVEL_THEMES } from '../lib/format';
import { State } from '../lib/fsrs';
import { SKILL_META } from '../lib/studyCards';
import type { CardSkill, StoredCard, VocabLevel } from '../types';
import type { StudyStats } from '../hooks/useStudyStore';

interface DashboardViewProps {
  stats: StudyStats;
  cardsMap: Map<string, StoredCard>;
  selectedLevel: VocabLevel;
  onSelectLevel: (level: VocabLevel) => void;
  onStartExercise: (skill: CardSkill, category?: string | null) => void;
  onBrowseWords: (category?: string) => void;
}

export function DashboardView({
  stats,
  cardsMap,
  selectedLevel,
  onSelectLevel,
  onStartExercise,
  onBrowseWords,
}: DashboardViewProps) {
  const availableCount = stats.dueNowCount + stats.newCount;
  const startedTotal = stats.learningCount + stats.reviewCount;
  const overallProgress =
    stats.totalWords > 0 ? Math.round((startedTotal / stats.totalWords) * 100) : 0;
  const maxBar = Math.max(5, ...stats.last7Days.map((d) => d.count));
  const levelCategories = getCategoriesForLevel(selectedLevel);
  const levelWords = WORDS_BY_LEVEL[selectedLevel];
  const levelTheme = LEVEL_THEMES[selectedLevel];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-8">
      {/* Prominent Course Selector */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748b]">
            Active Course
          </h2>
          <span className="text-xs font-medium text-[#64748b]">
            Select your German level
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          {LEVELS.map((lvl) => {
            const active = lvl === selectedLevel;
            const lt = LEVEL_THEMES[lvl];
            const total = WORDS_BY_LEVEL[lvl].length;
            let seen = 0;
            for (const w of WORDS_BY_LEVEL[lvl]) {
              const c = cardsMap.get(w.id);
              if (c && c.state !== State.New) seen += 1;
            }
            const pct = total > 0 ? Math.round((seen / total) * 100) : 0;

            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onSelectLevel(lvl)}
                aria-pressed={active}
                className={`group relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all sm:p-4 ${
                  active
                    ? `${lt.bg} ${lt.border} ring-2 ${lt.ring} shadow-sm`
                    : 'border-[#e2e8f0] bg-white hover:border-[#cbd5e1] hover:shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex h-8 min-w-10 items-center justify-center rounded-xl px-2 font-display text-sm font-bold ${
                      active ? `${lt.solidBg} ${lt.solidText}` : `${lt.bg} ${lt.text}`
                    }`}
                  >
                    {lvl}
                  </span>
                  {active && (
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full ${lt.solidBg} text-white`}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="mt-2.5 text-sm font-bold text-[#0f172a]">{lt.subtitle}</div>
                <div className="mt-0.5 text-[11px] font-medium text-[#64748b]">
                  {seen}/{total} words · {pct}%
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-inset ring-[#e2e8f0]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${lt.solidBg}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Hero section */}
      <section className="relative overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white p-6 shadow-[0_4px_24px_-8px_rgba(15,23,42,0.08)] sm:p-9">
        <div
          className={`pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-40 blur-3xl ${levelTheme.bg}`}
        />
        <div className="relative flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${levelTheme.bg} ${levelTheme.text} ${levelTheme.border}`}
              >
                <span className={`h-2 w-2 rounded-full ${levelTheme.dot}`} />
                German {selectedLevel} · {levelTheme.subtitle}
              </span>
              <span className="text-xs font-semibold text-[#64748b]">
                {stats.totalWords} words
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#0f172a] sm:text-4xl">
              {stats.dueNowCount > 0 ? (
                <>
                  <span className="text-[#4f46e5]">{stats.dueNowCount}</span>{' '}
                  {stats.dueNowCount === 1 ? 'word' : 'words'} due for review.
                </>
              ) : stats.newCount > 0 ? (
                <>Study at your own pace.</>
              ) : (
                <>All caught up for now.</>
              )}
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[#475569] sm:text-base">
              {stats.dueNowCount > 0
                ? `Standard FSRS-6 scheduling. New or missed words appear as Flashcards; known words continue as Writing.`
                : stats.newCount > 0
                  ? `No session limits — ${stats.newCount} unseen word${stats.newCount === 1 ? '' : 's'} ready. Stop anytime and FSRS-6 saves every card.`
                  : 'Every word is scheduled ahead. Practice unlocked Plurals, Verbs, or browse the word list anytime.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onStartExercise('meaning', null)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#4f46e5] px-5 py-3 text-sm font-bold text-white shadow-sm shadow-indigo-500/25 transition-all hover:bg-[#4338ca] active:scale-[0.99]"
              >
                <span>
                  {availableCount > 0
                    ? stats.reviewedTodayCount > 0
                      ? `Continue ${selectedLevel} Study`
                      : `Start ${selectedLevel} Study`
                    : `Open ${selectedLevel} Study`}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onBrowseWords()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-sm font-semibold text-[#334155] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a]"
              >
                Browse Words
              </button>
            </div>
          </div>

          {/* Deck Progress */}
          <div className="flex shrink-0 flex-row items-center gap-6 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-5 md:flex-col md:items-start md:gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                {selectedLevel} Progress
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold text-[#0f172a]">
                  {overallProgress}%
                </span>
                <span className="text-xs font-medium text-[#64748b]">
                  {startedTotal}/{stats.totalWords} seen
                </span>
              </div>
              <div className="mt-2 h-2 w-40 overflow-hidden rounded-full bg-[#e2e8f0]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${levelTheme.solidBg}`}
                  style={{ width: `${Math.min(100, overallProgress)}%` }}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
              <span className="rounded-md border border-[#bfdbfe] bg-[#eff6ff] px-2 py-0.5 text-[#1d4ed8]">
                der · m
              </span>
              <span className="rounded-md border border-[#fecdd3] bg-[#fff1f2] px-2 py-0.5 text-[#be123c]">
                die · f
              </span>
              <span className="rounded-md border border-[#a7f3d0] bg-[#ecfdf5] px-2 py-0.5 text-[#047857]">
                das · n
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Exercises */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#0f172a]">Exercises</h2>
          <span className="text-xs font-medium text-[#64748b]">
            Study: Flashcard → Writing · Plurals &amp; Verbs unlock after your first correct answer
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {stats.skillStats.map((sp) => {
            const meta = SKILL_META[sp.skill];
            const isGated = sp.skill === 'plural' || sp.skill === 'conjugation';
            const locked = isGated && sp.total === 0;
            const pct = sp.total > 0 ? Math.round((sp.seen / sp.total) * 100) : 0;

            return (
              <button
                key={sp.skill}
                type="button"
                onClick={() => onStartExercise(sp.skill, null)}
                className="group rounded-2xl border border-[#e2e8f0] bg-white p-4 text-left transition-all hover:border-[#a5b4fc] hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                    {meta.shortLabel}
                  </span>
                  {locked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-bold text-[#64748b]">
                      <Lock className="h-2.5 w-2.5" />
                      Locked
                    </span>
                  ) : sp.due > 0 ? (
                    <span className="rounded-full bg-[#e0e7ff] px-2 py-0.5 text-[10px] font-bold text-[#4338ca]">
                      {sp.due} due
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 text-base font-bold text-[#0f172a] group-hover:text-[#4f46e5]">
                  {meta.label}
                </div>
                <div className="mt-0.5 text-xs text-[#64748b]">
                  {isGated
                    ? `${sp.total} unlocked (${sp.fullTotal} total)`
                    : `${sp.seen}/${sp.total} seen · ${sp.mastered} mastered`}
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                  <div
                    className="h-full rounded-full bg-[#4f46e5] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Stat Cards */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <StatTile
          icon={Target}
          label="Reviewed Today"
          value={stats.reviewedTodayCount}
          sub={stats.accuracyToday !== null ? `${stats.accuracyToday}% recall` : 'No reviews yet'}
        />
        <StatTile
          icon={Flame}
          label="Current Streak"
          value={`${stats.streakDays}d`}
          sub={stats.streakDays > 0 ? 'Keep it going' : 'Start today'}
        />
        <StatTile
          icon={BookOpenCheck}
          label="In Progress"
          value={stats.learningCount + stats.reviewCount}
          sub={`${stats.newCount} unseen`}
        />
        <StatTile
          icon={CheckCircle2}
          label="Mastered"
          value={stats.masteredCount}
          sub="21d+ FSRS stability"
        />
      </section>

      {/* Activity + Categories */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0f172a]">7-Day Activity</h2>
            <span className="text-xs font-semibold text-[#64748b]">
              {stats.last7Days.reduce((sum, d) => sum + d.count, 0)} total
            </span>
          </div>
          <div className="flex h-36 items-end justify-between gap-2 pt-4">
            {stats.last7Days.map((day, idx) => {
              const heightPct = day.count > 0 ? Math.max(12, Math.round((day.count / maxBar) * 100)) : 4;
              return (
                <div key={`${day.label}-${idx}`} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#64748b]">
                    {day.count > 0 ? day.count : ''}
                  </span>
                  <div className="flex h-24 w-full items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        day.count === 0
                          ? 'bg-[#f1f5f9]'
                          : day.isToday
                            ? 'bg-[#4f46e5]'
                            : 'bg-[#94a3b8]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      day.isToday ? 'text-[#4f46e5]' : 'text-[#64748b]'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0f172a]">
              {selectedLevel} Topics
            </h2>
            <button
              type="button"
              onClick={() => onBrowseWords()}
              className="text-xs font-bold text-[#4f46e5] hover:underline"
            >
              Browse all words →
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {levelCategories.map((category) => {
              const wordsInCat = levelWords.filter((w) => w.category === category);
              let seen = 0;
              let due = 0;
              const now = new Date();
              for (const w of wordsInCat) {
                const c = cardsMap.get(w.id);
                if (c && c.state !== State.New) {
                  seen += 1;
                  if (new Date(c.due) <= now) due += 1;
                }
              }
              const pct = Math.round((seen / wordsInCat.length) * 100);
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onStartExercise('meaning', category)}
                  className="group rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-left transition-all hover:border-[#a5b4fc] hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0f172a] group-hover:text-[#4f46e5]">
                      {category}
                    </span>
                    {due > 0 ? (
                      <span className="rounded-full bg-[#e0e7ff] px-2 py-0.5 text-[10px] font-bold text-[#4338ca]">
                        {due} due
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-[#64748b]">
                        {seen}/{wordsInCat.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e2e8f0]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${levelTheme.solidBg}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

interface StatTileProps {
  icon: typeof Target;
  label: string;
  value: string | number;
  sub: string;
}

function StatTile({ icon: Icon, label, value, sub }: StatTileProps) {
  return (
    <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#64748b]">
        <Icon className="h-3.5 w-3.5 text-[#6366f1]" />
        <span>{label}</span>
      </div>
      <div className="mt-2 font-display text-2xl font-bold text-[#0f172a] sm:text-3xl">
        {value}
      </div>
      <div className="mt-0.5 text-xs text-[#64748b]">{sub}</div>
    </div>
  );
}
