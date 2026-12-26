import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw, Search, Volume2 } from 'lucide-react';
import { A1_CATEGORIES, ALL_WORDS, LEVELS } from '../data/goetheA1';
import { getCardStatusLabel } from '../lib/fsrs';
import { getArticleTheme, POS_LABELS } from '../lib/format';
import { formatWordForSpeech, speakGerman } from '../lib/speech';
import type { StoredCard, VocabLevel } from '../types';

interface WordBrowserViewProps {
  cardsMap: Map<string, StoredCard>;
  initialCategory?: string;
  onResetCard: (wordId: string) => Promise<void>;
}

const STATUS_BADGES: Record<string, string> = {
  New: 'bg-[#f5f2eb] text-[#656159]',
  Learning: 'bg-[#fef3c7] text-[#b45309]',
  Relearning: 'bg-[#ffe4e6] text-[#be123c]',
  Review: 'bg-[#dbeafe] text-[#1d4ed8]',
  Mastered: 'bg-[#d1fae5] text-[#047857]',
};

type SortKey = 'german' | 'english' | 'topic' | 'status';
type SortDir = 'asc' | 'desc';

function getStatusSortValue(card: StoredCard | undefined): number {
  if (!card || card.reps === 0) return card?.known ? 100000 : -1;
  if (card.known) return 100000;
  return card.stability;
}

export function WordBrowserView({
  cardsMap,
  initialCategory = 'All',
  onResetCard,
}: WordBrowserViewProps) {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | VocabLevel>('All');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [articleFilter, setArticleFilter] = useState<'All' | 'der' | 'die' | 'das' | 'none'>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const handleSort = (key: SortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      // Status defaults to descending (Mastered first) on first click
      setSortDir(key === 'status' ? 'desc' : 'asc');
    } else {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#1c1b18]" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#1c1b18]" />
    );
  };

  const filteredWords = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ALL_WORDS.filter((w) => {
      if (levelFilter !== 'All' && w.level !== levelFilter) return false;
      if (categoryFilter !== 'All' && w.category !== categoryFilter) return false;
      if (articleFilter === 'none' && w.article !== null) return false;
      if (articleFilter !== 'All' && articleFilter !== 'none' && w.article !== articleFilter) {
        return false;
      }
      if (statusFilter !== 'All') {
        const status = getCardStatusLabel(cardsMap.get(w.id));
        if (statusFilter === 'Due') {
          const c = cardsMap.get(w.id);
          if (!c || c.known || new Date(c.due) > new Date()) return false;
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
      return (getStatusSortValue(cardsMap.get(a.id)) - getStatusSortValue(cardsMap.get(b.id))) * dir;
    });
  }, [query, levelFilter, categoryFilter, articleFilter, statusFilter, sortKey, sortDir, cardsMap]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1c1b18] sm:text-3xl">
            Word List
          </h1>
          <p className="mt-1 text-sm text-[#656159]">
            Showing {filteredWords.length} of {ALL_WORDS.length} words (A1–B2)
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 space-y-3 rounded-2xl border border-[#e7e2d8] bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8a8478]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search German word, plural, or English meaning..."
              className="w-full rounded-xl border border-[#e7e2d8] bg-[#faf8f4] py-2 pr-3 pl-9 text-sm text-[#1c1b18] placeholder-[#8a8478] focus:border-[#1c1b18] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as 'All' | VocabLevel)}
            className="rounded-xl border border-[#e7e2d8] bg-[#faf8f4] px-3 py-2 text-sm font-medium text-[#1c1b18] focus:border-[#1c1b18] focus:outline-none"
          >
            <option value="All">All Levels</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#e7e2d8] bg-[#faf8f4] px-3 py-2 text-sm font-medium text-[#1c1b18] focus:border-[#1c1b18] focus:outline-none"
          >
            <option value="All">All Topics</option>
            {A1_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#e7e2d8] bg-[#faf8f4] px-3 py-2 text-sm font-medium text-[#1c1b18] focus:border-[#1c1b18] focus:outline-none"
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
                    ? 'bg-[#1c1b18] text-[#faf8f4]'
                    : 'bg-[#f5f2eb] text-[#656159] hover:text-[#1c1b18]'
                }`}
              >
                {art === 'All' ? 'All types' : art === 'none' ? 'Verbs / Other' : art}
              </button>
            );
          })}
        </div>
      </div>

      {/* Word table */}
      <div className="overflow-hidden rounded-2xl border border-[#e7e2d8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e7e2d8] bg-[#faf8f4] text-[11px] font-semibold uppercase tracking-wider text-[#656159]">
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('german')}
                    className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#1c1b18]"
                  >
                    <span>German</span>
                    {renderSortIcon('german')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('english')}
                    className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#1c1b18]"
                  >
                    <span>English</span>
                    {renderSortIcon('english')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('topic')}
                    className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#1c1b18]"
                  >
                    <span>Topic</span>
                    {renderSortIcon('topic')}
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#1c1b18]"
                  >
                    <span>FSRS Status</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1ede4]">
              {filteredWords.map((w) => {
                const theme = getArticleTheme(w.article);
                const card = cardsMap.get(w.id);
                const status = getCardStatusLabel(card);
                const dueLabel =
                  card && card.known
                    ? 'Already known'
                    : card && card.reps > 0
                      ? new Date(card.due) <= new Date()
                        ? 'Due now'
                        : new Date(card.due).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })
                      : '';
                // Mastery progress based on FSRS stability (21 days = Mastered)
                const masteryPct =
                  card && card.known
                    ? 100
                    : card && card.reps > 0
                      ? Math.min(100, Math.round((card.stability / 21) * 100))
                      : null;

                return (
                  <tr key={w.id} className="transition-colors hover:bg-[#faf8f4]/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#f5f2eb] px-1.5 py-0.5 text-[10px] font-bold text-[#656159]">
                          {w.level}
                        </span>
                        {w.article && (
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-xs font-semibold ${theme.bg} ${theme.text} ${theme.border}`}
                          >
                            {w.article}
                          </span>
                        )}
                        <span className="font-semibold text-[#1c1b18]">{w.word}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#8a8478]">
                        {POS_LABELS[w.partOfSpeech]}
                        {w.plural ? ` · Pl. die ${w.plural}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#1c1b18]">{w.english}</div>
                      <div className="mt-0.5 line-clamp-1 text-xs text-[#8a8478]">
                        {w.exampleDe}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#656159]">{w.category}</td>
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
                            className="text-[11px] font-semibold text-[#1c1b18]"
                          >
                            {masteryPct}%
                          </span>
                        )}
                      </div>
                      {masteryPct !== null && (
                        <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-[#efebe2]">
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
                      {dueLabel && !card?.known && (
                        <div className="mt-1 text-[11px] text-[#8a8478]">{dueLabel}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => speakGerman(formatWordForSpeech(w.article, w.word))}
                          title="Pronounce"
                          className="rounded-lg p-1.5 text-[#656159] transition-colors hover:bg-[#efebe2] hover:text-[#1c1b18]"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        {card && (
                          <button
                            type="button"
                            onClick={() => void onResetCard(w.id)}
                            title="Reset progress for this word"
                            className="rounded-lg p-1.5 text-[#8a8478] transition-colors hover:bg-[#ffe4e6] hover:text-[#be123c]"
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
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-[#656159]">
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
