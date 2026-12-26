import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw, Search, Volume2 } from 'lucide-react';
import { getCategoriesForLevel, WORDS_BY_LEVEL } from '../data/goetheA1';
import { getCardStatusLabel } from '../lib/fsrs';
import { formatRemainingTime, getArticleTheme, LEVEL_THEMES, POS_LABELS } from '../lib/format';
import { formatWordForSpeech, speakGerman } from '../lib/speech';
import type { StoredCard, VocabLevel } from '../types';

interface WordBrowserViewProps {
  selectedLevel: VocabLevel;
  cardsMap: Map<string, StoredCard>;
  initialCategory?: string;
  onResetCard: (wordId: string) => Promise<void>;
}

const STATUS_BADGES: Record<string, string> = {
  New: 'bg-[#f1f5f9] text-[#64748b]',
  Learning: 'bg-[#fef3c7] text-[#b45309]',
  Relearning: 'bg-[#ffe4e6] text-[#be123c]',
  Review: 'bg-[#dbeafe] text-[#1d4ed8]',
  Mastered: 'bg-[#d1fae5] text-[#047857]',
};

type SortKey = 'german' | 'english' | 'topic' | 'status';
type SortDir = 'asc' | 'desc';

function getNextReviewSortValue(card: StoredCard | undefined): number {
  if (!card || card.reps === 0) return Number.POSITIVE_INFINITY;
  return new Date(card.due).getTime();
}

export function WordBrowserView({
  selectedLevel,
  cardsMap,
  initialCategory = 'All',
  onResetCard,
}: WordBrowserViewProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [articleFilter, setArticleFilter] = useState<'All' | 'der' | 'die' | 'das' | 'none'>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const levelWords = WORDS_BY_LEVEL[selectedLevel];
  const levelCategories = useMemo(() => getCategoriesForLevel(selectedLevel), [selectedLevel]);
  const levelTheme = LEVEL_THEMES[selectedLevel];

  useEffect(() => {
    setCategoryFilter((prev) => (prev === 'All' || levelCategories.includes(prev) ? prev : 'All'));
  }, [levelCategories]);

  const handleSort = (key: SortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#0f172a]" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#0f172a]" />
    );
  };

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = levelWords.filter((w) => {
      if (categoryFilter !== 'All' && w.category !== categoryFilter) return false;
      if (articleFilter === 'none' && w.article !== null) return false;
      if (articleFilter !== 'All' && articleFilter !== 'none' && w.article !== articleFilter) {
        return false;
      }
      if (statusFilter !== 'All') {
        const status = getCardStatusLabel(cardsMap.get(w.id));
        if (statusFilter === 'Due') {
          const c = cardsMap.get(w.id);
          if (!c || new Date(c.due) > new Date()) return false;
        } else if (status !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const haystack = `${w.article ?? ''} ${w.word} ${w.english} ${w.plural ?? ''} ${w.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (!sortKey) return list;

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'german') {
        return a.word.localeCompare(b.word, 'de') * dir;
      }
      if (sortKey === 'english') {
        return a.english.localeCompare(b.english, 'en') * dir;
      }
      if (sortKey === 'topic') {
        return a.category.localeCompare(b.category, 'en') * dir;
      }
      const aVal = getNextReviewSortValue(cardsMap.get(a.id));
      const bVal = getNextReviewSortValue(cardsMap.get(b.id));
      if (aVal === bVal) return 0;
      if (!Number.isFinite(aVal)) return 1;
      if (!Number.isFinite(bVal)) return -1;
      return (aVal - bVal) * dir;
    });
  }, [query, levelWords, categoryFilter, articleFilter, statusFilter, sortKey, sortDir, cardsMap]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-[#0f172a] sm:text-3xl">
              Word List
            </h1>
            <span
              className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold shadow-sm ${levelTheme.solidBg} ${levelTheme.solidText}`}
            >
              {selectedLevel} · {levelTheme.subtitle}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#64748b]">
            Showing {filteredWords.length} of {levelWords.length} words in {selectedLevel}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 space-y-3 rounded-2xl border border-[#e2e8f0] bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search German word, plural, or English meaning..."
              className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] py-2 pr-3 pl-9 text-sm text-[#0f172a] placeholder-[#64748b] focus:border-[#0f172a] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-sm font-medium text-[#0f172a] focus:border-[#4f46e5] focus:outline-none"
          >
            <option value="All">All Topics</option>
            {levelCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-sm font-medium text-[#0f172a] focus:border-[#0f172a] focus:outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Due">Due Now</option>
            <option value="New">New</option>
            <option value="Learning">Learning</option>
            <option value="Review">Review</option>
            <option value="Mastered">Mastered</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'der', 'die', 'das', 'none'] as const).map((art) => {
            const active = articleFilter === art;
            return (
              <button
                key={art}
                type="button"
                onClick={() => setArticleFilter(art)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#0f172a] text-[#f8fafc]'
                    : 'bg-[#f1f5f9] text-[#64748b] hover:text-[#0f172a]'
                }`}
              >
                {art === 'All' ? 'All types' : art === 'none' ? 'Verbs / Other' : art}
              </button>
            );
          })}
        </div>
      </div>

      {/* Word table */}
      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('german')}
                    className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#0f172a]"
                  >
                    <span>German</span>
                    {renderSortIcon('german')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('english')}
                    className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#0f172a]"
                  >
                    <span>English</span>
                    {renderSortIcon('english')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('topic')}
                    className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#0f172a]"
                  >
                    <span>Topic</span>
                    {renderSortIcon('topic')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#0f172a]"
                  >
                    <span>Next</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0]">
              {filteredWords.map((w) => {
                const theme = getArticleTheme(w.article);
                const card = cardsMap.get(w.id);
                const status = getCardStatusLabel(card);
                const dueLabel =
                  card && card.reps > 0
                    ? formatRemainingTime(new Date(), new Date(card.due))
                    : '';
                // Mastery progress based on FSRS stability (21 days = Mastered)
                const masteryPct =
                  card && card.reps > 0
                    ? Math.min(100, Math.round((card.stability / 21) * 100))
                    : null;

                return (
                  <tr key={w.id} className="transition-colors hover:bg-[#f8fafc]/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#f1f5f9] px-1.5 py-0.5 text-[10px] font-bold text-[#64748b]">
                          {w.level}
                        </span>
                        {w.article && (
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-xs font-semibold ${theme.bg} ${theme.text} ${theme.border}`}
                          >
                            {w.article}
                          </span>
                        )}
                        <span className="font-semibold text-[#0f172a]">{w.word}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#64748b]">
                        {POS_LABELS[w.partOfSpeech]}
                        {w.plural ? ` · Pl. die ${w.plural}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#0f172a]">{w.english}</div>
                      <div className="mt-0.5 line-clamp-1 text-xs text-[#64748b]">
                        {w.exampleDe}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748b]">{w.category}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGES[status]}`}
                        >
                          {status}
                        </span>
                        {masteryPct !== null && (
                          <span
                            title="Mastery progress (based on FSRS Stability, 21d = 100%)"
                            className="text-[11px] font-semibold text-[#0f172a]"
                          >
                            {masteryPct}%
                          </span>
                        )}
                      </div>
                      {masteryPct !== null && (
                        <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-[#e2e8f0]">
                          <div
                            className={`h-full rounded-full ${
                              masteryPct >= 100
                                ? 'bg-[#059669]'
                                : masteryPct >= 40
                                  ? 'bg-[#2563eb]'
                                  : 'bg-[#d97706]'
                            }`}
                            style={{ width: `${Math.max(masteryPct > 0 ? 4 : 0, masteryPct)}%` }}
                          />
                        </div>
                      )}
                      {dueLabel && (
                        <div className="mt-1 text-[11px] text-[#64748b]">{dueLabel}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => speakGerman(formatWordForSpeech(w.article, w.word))}
                          title="Pronounce"
                          className="rounded-lg p-1.5 text-[#64748b] transition-colors hover:bg-[#e2e8f0] hover:text-[#0f172a]"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        {card && (
                          <button
                            type="button"
                            onClick={() => void onResetCard(w.id)}
                            title="Reset progress for this word"
                            className="rounded-lg p-1.5 text-[#64748b] transition-colors hover:bg-[#ffe4e6] hover:text-[#be123c]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredWords.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-[#64748b]">
                    No words match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
