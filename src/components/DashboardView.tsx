import { ArrowRight, BookOpenCheck, CheckCircle2, Flame, Keyboard, Lock, Target } from 'lucide-react';
import { getCategoriesForLevel, LEVELS, WORDS_BY_LEVEL } from '../data/goetheA1';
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

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {/* Hero section */}
      <section className="relative overflow-hidden rounded-3xl border border-[#e7e2d8] bg-white p-6 shadow-[0_2px_20px_-6px_rgba(28,27,24,0.06)] sm:p-10">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-full border border-[#e7e2d8] bg-[#faf8f4] p-1">
                {LEVELS.map((lvl) => {
                  const active = lvl === selectedLevel;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onSelectLevel(lvl)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                        active
                          ? 'bg-[#1c1b18] text-[#faf8f4]'
                          : 'text-[#656159] hover:text-[#1c1b18]'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-medium text-[#656159]">
                German {selectedLevel} · {stats.totalWords} words
              </span>
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1c1b18] sm:text-4xl">
              {stats.dueNowCount > 0 ? (
                <>
                  <span className="text-[#1d4ed8]">{stats.dueNowCount}</span>{' '}
                  {stats.dueNowCount === 1 ? 'word' : 'words'} due for review.
                </>
              ) : stats.newCount > 0 ? (
                <>Study at your own pace.</>
              ) : (
                <>All caught up for now.</>
              )}
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[#656159] sm:text-base">
              {stats.dueNowCount > 0
                ? `DE → EN and EN → DE share the same FSRS schedule. Rate words Good or Already Know to unlock Plurals and Verb conjugations.`
                : stats.newCount > 0
                  ? `No session limits — ${stats.newCount} unseen Goethe A1 word${stats.newCount === 1 ? '' : 's'} ready. Stop anytime and FSRS saves every card.`
                  : 'Every word is learned or scheduled ahead. Practice unlocked Plurals, Verbs, or browse the word list anytime.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onStartExercise('meaning', null)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1c1b18] px-5 py-3 text-sm font-semibold text-[#faf8f4] shadow-sm transition-all hover:bg-[#312f2a] active:scale-[0.99]"
              >
                <span>
                  {availableCount > 0
                    ? stats.reviewedTodayCount > 0
                      ? 'Continue DE → EN'
                      : 'Start DE → EN'
                    : 'Open DE → EN'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onStartExercise('typing', null)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#e7e2d8] bg-[#faf8f4] px-4 py-3 text-sm font-semibold text-[#1c1b18] transition-colors hover:bg-[#efebe2]"
              >
                <Keyboard className="h-4 w-4 text-[#1d4ed8]" />
                <span>EN → DE Typing</span>
              </button>
            </div>
          </div>

          {/* Deck Progress */}
          <div className="flex shrink-0 flex-row items-center gap-6 rounded-2xl border border-[#e7e2d8] bg-[#faf8f4] p-5 md:flex-col md:items-start md:gap-4">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-[#656159]">
                Deck Progress
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-3xl font-semibold text-[#1c1b18]">
                  {overallProgress}%
                </span>
                <span className="text-xs text-[#656159]">
                  {startedTotal}/{stats.totalWords} seen
                </span>
              </div>
              <div className="mt-2 h-2 w-40 overflow-hidden rounded-full bg-[#e7e2d8]">
                <div
                  className="h-full rounded-full bg-[#1c1b18] transition-all duration-500"
                  style={{ width: `${Math.min(100, overallProgress)}%` }}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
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

      {/* 4 Exercises */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#1c1b18]">Exercises</h2>
          <span className="text-xs text-[#656159]">
            DE → EN &amp; EN → DE share progress · Plurals &amp; Verbs unlock after Good / Already Know
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                className="group rounded-2xl border border-[#e7e2d8] bg-white p-4 text-left transition-all hover:border-[#c9c2b4] hover:shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}>
                    {meta.shortLabel}
                  </span>
                  {locked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#f5f2eb] px-2 py-0.5 text-[10px] font-semibold text-[#8a8478]">
                      <Lock className="h-2.5 w-2.5" />
                      Locked
                    </span>
                  ) : sp.due > 0 ? (
                    <span className="rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8]">
                      {sp.due} due
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 text-sm font-semibold text-[#1c1b18] group-hover:text-[#1d4ed8]">
                  {meta.label}
                </div>
                <div className="mt-0.5 text-[11px] text-[#656159]">
                  {isGated
                    ? `${sp.total} unlocked (${sp.fullTotal} total)`
                    : `${sp.seen}/${sp.total} seen · ${sp.mastered} mastered`}
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#efebe2]">
                  <div
                    className="h-full rounded-full bg-[#1c1b18] transition-all duration-300"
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
          sub="Known or 21d+ stability"
        />
      </section>

      {/* Activity + Categories */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#e7e2d8] bg-white p-5">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1c1b18]">7-Day Activity</h2>
            <span className="text-xs font-medium text-[#656159]">
              {stats.last7Days.reduce((sum, d) => sum + d.count, 0)} total
            </span>
          </div>
          <div className="flex h-36 items-end justify-between gap-2 pt-4">
            {stats.last7Days.map((day, idx) => {
              const heightPct = day.count > 0 ? Math.max(12, Math.round((day.count / maxBar) * 100)) : 4;
              return (
                <div key={`${day.label}-${idx}`} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[11px] font-medium text-[#656159]">
                    {day.count > 0 ? day.count : ''}
                  </span>
                  <div className="flex h-24 w-full items-end">
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        day.count === 0
                          ? 'bg-[#efebe2]'
                          : day.isToday
                            ? 'bg-[#1d4ed8]'
                            : 'bg-[#1c1b18]/80'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      day.isToday ? 'font-semibold text-[#1d4ed8]' : 'text-[#656159]'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e7e2d8] bg-white p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1c1b18]">Topics</h2>
            <button
              type="button"
              onClick={() => onBrowseWords()}
              className="text-xs font-semibold text-[#1d4ed8] hover:underline"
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
                  if (!c.known && new Date(c.due) <= now) due += 1;
                }
              }
              const pct = Math.round((seen / wordsInCat.length) * 100);
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onStartExercise('meaning', category)}
                  className="group rounded-xl border border-[#e7e2d8] bg-[#faf8f4] p-3.5 text-left transition-all hover:border-[#c9c2b4] hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1c1b18] group-hover:text-[#1d4ed8]">
                      {category}
                    </span>
                    {due > 0 ? (
                      <span className="rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8]">
                        {due} due
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-[#656159]">
                        {seen}/{wordsInCat.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e7e2d8]">
                    <div
                      className="h-full rounded-full bg-[#059669] transition-all duration-300"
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
    <div className="rounded-2xl border border-[#e7e2d8] bg-white p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-[#656159]">
        <Icon className="h-3.5 w-3.5 text-[#8a8478]" />
        <span>{label}</span>
      </div>
      <div className="mt-2 font-display text-2xl font-semibold text-[#1c1b18] sm:text-3xl">
        {value}
      </div>
      <div className="mt-0.5 text-xs text-[#656159]">{sub}</div>
    </div>
  );
}
