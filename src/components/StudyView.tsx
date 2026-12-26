import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CornerDownLeft,
  Eye,
  Lock,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  getIntervalForRating,
  getPromptModeForCard,
  getRatingPreviews,
  Rating,
  State,
  type Grade,
} from '../lib/fsrs';
import { formatIntervalShort, getArticleTheme, LEVEL_THEMES, POS_LABELS } from '../lib/format';
import { formatWordForSpeech, speakEnglish, speakGerman, stopGermanSpeech } from '../lib/speech';
import {
  checkTypingAnswer,
  getCardItem,
  SKILL_META,
  type AnswerCheckResult,
  type StudyCardItem,
} from '../lib/studyCards';
import {
  getConjugationSpeechText,
  getPronounLabel,
  PRONOUNS,
  VERB_CONJUGATIONS,
} from '../data/verbConjugations';
import { getDeckCounts, pickNextCardId } from '../hooks/useStudyStore';
import type { AppSettings, CardSkill, StoredCard, VocabLevel } from '../types';

interface RetryItem {
  cardId: string;
  showAfter: number;
}

interface StudyViewProps {
  skill: CardSkill;
  level: VocabLevel;
  category: string | null;
  cardsMap: Map<string, StoredCard>;
  unlockedWordIds: Set<string>;
  settings: AppSettings;
  reviewedTodayCount: number;
  onSubmitReview: (cardId: string, rating: Grade, mode?: 'card' | 'writing') => Promise<StoredCard>;
  onToggleAutoSpeak: (next: boolean) => void;
  onGoToExercise: (skill: CardSkill) => void;
  onExit: () => void;
}

const UMLAUT_CHARS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];

function getSpeechTextForItem(item: StudyCardItem): string {
  if (item.skill === 'plural' && item.word.plural) {
    return `die ${item.word.plural}`;
  }
  if (item.skill === 'conjugation' && item.pronoun && item.expectedForm) {
    return getConjugationSpeechText(item.pronoun, item.expectedForm);
  }
  return formatWordForSpeech(item.word.article, item.word.word);
}

const MAX_ACTIVE_RETRIES = 3;

function selectNextCardId(
  map: Map<string, StoredCard>,
  skill: CardSkill,
  category: string | null,
  unlockedWordIds: Set<string>,
  level: VocabLevel,
  retryQueue: RetryItem[],
  stepCount: number,
  lastWasRetry: boolean,
  justAnsweredId: string | null
): { id: string | null; nextRetryQueue: RetryItem[]; isRetry: boolean } {
  // If retry pile reached MAX_ACTIVE_RETRIES, clear one missed word before introducing new ones
  if (retryQueue.length >= MAX_ACTIVE_RETRIES) {
    const candidates = retryQueue.filter((item) => item.cardId !== justAnsweredId);
    const pool = candidates.length > 0 ? candidates : retryQueue;
    const oldest = [...pool].sort((a, b) => a.showAfter - b.showAfter)[0];
    if (oldest) {
      return {
        id: oldest.cardId,
        nextRetryQueue: retryQueue.filter((item) => item.cardId !== oldest.cardId),
        isRetry: true,
      };
    }
  }

  // Don't serve two retries back-to-back while fresh cards are available
  if (!lastWasRetry) {
    const readyIdx = retryQueue.findIndex(
      (item) => item.showAfter <= stepCount && item.cardId !== justAnsweredId
    );
    if (readyIdx !== -1) {
      const nextRetry = [...retryQueue];
      const [picked] = nextRetry.splice(readyIdx, 1);
      return { id: picked.cardId, nextRetryQueue: nextRetry, isRetry: true };
    }
  }

  const excludeIds = new Set(retryQueue.map((r) => r.cardId));
  if (justAnsweredId) excludeIds.add(justAnsweredId);

  const nextId = pickNextCardId(
    map,
    skill,
    category,
    unlockedWordIds,
    excludeIds,
    level,
    new Date(),
    lastWasRetry
  );
  if (nextId) {
    return { id: nextId, nextRetryQueue: retryQueue, isRetry: false };
  }

  // Fallback when no other new/due cards exist: serve earliest waiting retry card
  if (retryQueue.length > 0) {
    const [first, ...rest] = [...retryQueue].sort((a, b) => a.showAfter - b.showAfter);
    return { id: first.cardId, nextRetryQueue: rest, isRetry: true };
  }

  return { id: null, nextRetryQueue: [], isRetry: false };
}

export function StudyView({
  skill,
  level,
  category,
  cardsMap,
  unlockedWordIds,
  settings,
  reviewedTodayCount,
  onSubmitReview,
  onToggleAutoSpeak,
  onGoToExercise,
  onExit,
}: StudyViewProps) {
  const [currentId, setCurrentId] = useState<string | null>(() =>
    pickNextCardId(cardsMap, skill, category, unlockedWordIds, new Set(), level, new Date())
  );
  // Active prompt mode for unified Study flow ('card' = DE->EN, 'writing' = EN->DE)
  // Locked per card view so it doesn't flicker right after submitting a review.
  const [activeMode, setActiveMode] = useState<'card' | 'writing'>(() => {
    if (skill !== 'meaning') return 'writing';
    const initialId = pickNextCardId(
      cardsMap,
      skill,
      category,
      unlockedWordIds,
      new Set(),
      level,
      new Date()
    );
    return getPromptModeForCard(initialId ? cardsMap.get(initialId) : undefined);
  });

  const [retryQueue, setRetryQueue] = useState<RetryItem[]>([]);
  const [stepCount, setStepCount] = useState(0);
  const [lastWasRetry, setLastWasRetry] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [typedValue, setTypedValue] = useState('');
  const [checkResult, setCheckResult] = useState<AnswerCheckResult | null>(null);
  const [autoRated, setAutoRated] = useState<{
    rating: Grade;
    intervalLabel: string;
    nextStored: StoredCard;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastSpokenRef = useRef<string | null>(null);

  // Reset cursor when switching exercise, level, or category
  useEffect(() => {
    const nextId = pickNextCardId(
      cardsMap,
      skill,
      category,
      unlockedWordIds,
      new Set(),
      level,
      new Date()
    );
    setRetryQueue([]);
    setStepCount(0);
    setLastWasRetry(false);
    setRevealed(false);
    setTypedValue('');
    setCheckResult(null);
    setAutoRated(null);
    lastSpokenRef.current = null;
    setCurrentId(nextId);
    setActiveMode(
      skill === 'meaning'
        ? getPromptModeForCard(nextId ? cardsMap.get(nextId) : undefined)
        : 'writing'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skill, level, category]);

  const item = currentId ? getCardItem(skill, currentId) : null;
  const word = item?.word ?? null;
  const storedCard = currentId ? cardsMap.get(currentId) : undefined;
  const isUnifiedStudy = skill === 'meaning';
  const isWritingMode = isUnifiedStudy && activeMode === 'writing';
  const isTypingPrompt = skill !== 'meaning' || isWritingMode;
  const isGated = skill === 'plural' || skill === 'conjugation';

  const deckCounts = useMemo(
    () => getDeckCounts(cardsMap, skill, category, unlockedWordIds, level, new Date()),
    [cardsMap, skill, category, unlockedWordIds, level]
  );

  const previews = useMemo(() => {
    if (!currentId || isTypingPrompt) return [];
    return getRatingPreviews(storedCard, settings.requestRetention, new Date());
  }, [currentId, isTypingPrompt, storedCard, settings.requestRetention]);

  useEffect(() => {
    if (isTypingPrompt && !revealed && item) {
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(t);
    }
  }, [isTypingPrompt, revealed, item, stepCount]);

  useEffect(() => {
    if (!item || !settings.autoSpeak) return;
    const isFlashcardBack = isUnifiedStudy && !isWritingMode && revealed;
    const shouldSpeak =
      (isUnifiedStudy && !isWritingMode && !revealed && stepCount > 0) ||
      isFlashcardBack ||
      (item.skill === 'plural' && !revealed && stepCount > 0) ||
      (revealed && (isWritingMode || item.skill === 'conjugation' || item.skill === 'plural'));

    if (!shouldSpeak) return;

    const token = `${item.cardId}-${item.skill}-${activeMode}-${stepCount}-${revealed ? 'back' : 'front'}`;
    if (lastSpokenRef.current === token) return;
    lastSpokenRef.current = token;
    const timer = window.setTimeout(() => {
      if (isFlashcardBack) {
        speakEnglish(item.word.english);
      } else {
        const text =
          item.skill === 'plural' && !revealed
            ? formatWordForSpeech(item.word.article, item.word.word)
            : getSpeechTextForItem(item);
        speakGerman(text);
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [item, settings.autoSpeak, stepCount, revealed, isUnifiedStudy, isWritingMode, activeMode]);

  useEffect(() => {
    return () => {
      stopGermanSpeech();
    };
  }, []);

  const handleToggleAutoSpeak = useCallback(() => {
    const next = !settings.autoSpeak;
    if (!next) {
      stopGermanSpeech();
    } else {
      lastSpokenRef.current = null;
    }
    onToggleAutoSpeak(next);
  }, [settings.autoSpeak, onToggleAutoSpeak]);

  const advanceCard = useCallback(
    (cardItem: StudyCardItem, rating: Grade, nextStored: StoredCard) => {
      const updatedMap = new Map(cardsMap);
      updatedMap.set(cardItem.cardId, nextStored);

      const updatedUnlocked = new Set(unlockedWordIds);
      if (isUnifiedStudy && (rating === Rating.Good || rating === Rating.Easy)) {
        updatedUnlocked.add(cardItem.wordId);
      }

      const nextStep = stepCount + 1;
      const updatedRetry = retryQueue.filter((r) => r.cardId !== cardItem.cardId);

      if (rating === Rating.Again) {
        updatedRetry.push({ cardId: cardItem.cardId, showAfter: nextStep + 2 });
      }

      const { id: nextId, nextRetryQueue, isRetry } = selectNextCardId(
        updatedMap,
        skill,
        category,
        updatedUnlocked,
        level,
        updatedRetry,
        nextStep,
        lastWasRetry,
        cardItem.cardId
      );

      setRetryQueue(nextRetryQueue);
      setStepCount(nextStep);
      setLastWasRetry(isRetry);
      setCurrentId(nextId);
      setActiveMode(
        skill === 'meaning'
          ? getPromptModeForCard(nextId ? updatedMap.get(nextId) : undefined)
          : 'writing'
      );
      setRevealed(false);
      setTypedValue('');
      setCheckResult(null);
      setAutoRated(null);
    },
    [cardsMap, category, isUnifiedStudy, lastWasRetry, level, retryQueue, skill, stepCount, unlockedWordIds]
  );

  const submitAutoRating = useCallback(
    async (cardItem: StudyCardItem, result: AnswerCheckResult) => {
      if (submitting) return;
      const rating: Grade =
        result.status === 'correct'
          ? Rating.Good
          : isWritingMode && result.status === 'almost'
            ? Rating.Hard
            : Rating.Again;
      const intervalLabel = getIntervalForRating(
        cardsMap.get(cardItem.cardId),
        rating,
        settings.requestRetention,
        new Date()
      );
      setCheckResult(result);
      setRevealed(true);
      setSubmitting(true);
      try {
        const nextStored = await onSubmitReview(
          cardItem.cardId,
          rating,
          isUnifiedStudy ? 'writing' : undefined
        );
        setAutoRated({ rating, intervalLabel, nextStored });
      } finally {
        setSubmitting(false);
      }
    },
    [cardsMap, isUnifiedStudy, isWritingMode, onSubmitReview, settings.requestRetention, submitting]
  );

  const handleCheckTyping = useCallback(() => {
    if (!item || revealed || submitting) return;
    if (!typedValue.trim()) {
      void submitAutoRating(item, { status: 'wrong', message: 'Answer shown — marked Again' });
      return;
    }
    const res = checkTypingAnswer(item, typedValue);
    void submitAutoRating(item, res);
  }, [item, revealed, submitAutoRating, submitting, typedValue]);

  const handleRevealFlashcard = useCallback(() => {
    if (!item || revealed || submitting) return;
    if (isTypingPrompt) {
      void submitAutoRating(item, { status: 'wrong', message: 'Answer shown — marked Again' });
      return;
    }
    setCheckResult(null);
    setRevealed(true);
  }, [isTypingPrompt, item, revealed, submitAutoRating, submitting]);

  const handleNextAfterAutoRate = useCallback(() => {
    if (!item || !autoRated || submitting) return;
    advanceCard(item, autoRated.rating, autoRated.nextStored);
  }, [advanceCard, autoRated, item, submitting]);

  const insertChar = (ch: string) => {
    const el = inputRef.current;
    if (!el) {
      setTypedValue((prev) => prev + ch);
      return;
    }
    const start = el.selectionStart ?? typedValue.length;
    const end = el.selectionEnd ?? typedValue.length;
    const next = typedValue.slice(0, start) + ch + typedValue.slice(end);
    setTypedValue(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  const handleRate = async (rating: Grade) => {
    if (!item || submitting) return;
    setSubmitting(true);
    try {
      const nextStored = await onSubmitReview(
        item.cardId,
        rating,
        isUnifiedStudy ? 'card' : undefined
      );
      advanceCard(item, rating, nextStored);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!item || !word) return;
      const target = e.target as HTMLElement | null;
      const isInInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if (!isInInput && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        speakGerman(
          isWritingMode && !revealed
            ? formatWordForSpeech(word.article, word.word)
            : getSpeechTextForItem(item)
        );
        return;
      }

      if (!isInInput && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        handleToggleAutoSpeak();
        return;
      }

      if (!revealed) {
        if (!isInInput && (e.code === 'Space' || e.key === 'Enter')) {
          e.preventDefault();
          handleRevealFlashcard();
        }
        return;
      }

      // Writing / Plurals / Verbs auto-rate — Space/Enter moves straight to next card
      if (isTypingPrompt) {
        if (e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleNextAfterAutoRate();
        }
        return;
      }

      // Flashcard mode: strictly 2 buttons (1 = I didn't know, 2 / Space / Enter = I knew)
      if (e.key === '1') {
        e.preventDefault();
        void handleRate(Rating.Again);
      } else if (e.key === '2' || e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        void handleRate(Rating.Good);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const meta = SKILL_META[skill];

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Exercise header */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-[#64748b] transition-colors hover:bg-[#e2e8f0] hover:text-[#0f172a]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Exit</span>
        </button>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold shadow-sm ${LEVEL_THEMES[level].solidBg} ${LEVEL_THEMES[level].solidText}`}
          >
            {level} · {LEVEL_THEMES[level].subtitle}
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              isUnifiedStudy
                ? isWritingMode
                  ? 'bg-[#eff6ff] text-[#1d4ed8]'
                  : 'bg-[#f1f5f9] text-[#475569]'
                : meta.badgeClass
            }`}
          >
            {isUnifiedStudy ? (isWritingMode ? 'Writing' : 'Flashcard') : meta.label}
          </span>
          {category && (
            <span className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs font-medium text-[#0f172a]">
              {category}
            </span>
          )}
        </div>
      </div>

      {/* Empty / Locked / Caught-up state */}
      {!item || !word ? (
        <div className="animate-card-in mt-8 rounded-3xl border border-[#e2e8f0] bg-white p-8 text-center shadow-sm sm:p-10">
          {isGated && deckCounts.total === 0 ? (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f1f5f9] text-[#64748b]">
                <Lock className="h-7 w-7" />
              </div>
              <h2 className="mt-5 font-display text-2xl font-semibold text-[#0f172a] sm:text-3xl">
                No {skill === 'plural' ? 'nouns' : 'verbs'} unlocked yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#64748b]">
                Answer {skill === 'plural' ? 'nouns with plurals' : 'verbs'} correctly at least
                once in <strong>Study</strong> to unlock them here.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onGoToExercise('meaning')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f172a] px-5 py-2.5 text-sm font-semibold text-[#f8fafc] hover:bg-[#1e293b]"
                >
                  <span>Start Study</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ecfdf5] text-[#059669]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-5 font-display text-3xl font-semibold text-[#0f172a]">
                All caught up in {meta.label}!
              </h2>
              <p className="mt-2 text-sm text-[#64748b]">
                {deckCounts.nextDueAt
                  ? `Next review here is due in ${formatIntervalShort(new Date(), deckCounts.nextDueAt)}.`
                  : 'All cards are scheduled ahead.'}
                {isGated && ' Study more words to unlock more cards here.'}
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                {isGated && (
                  <button
                    type="button"
                    onClick={() => onGoToExercise('meaning')}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0f172a] px-5 py-2.5 text-sm font-semibold text-[#f8fafc] hover:bg-[#1e293b]"
                  >
                    <span>Continue Study</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExit}
                  className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5 text-sm font-semibold text-[#0f172a] hover:bg-[#e2e8f0]"
                >
                  Back to Today
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Live queue bar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#e2e8f0] bg-white px-2.5 py-0.5 text-[#0f172a]">
                {reviewedTodayCount} today
              </span>
              {deckCounts.due + retryQueue.filter((r) => r.cardId !== item.cardId).length > 0 && (
                <span className="rounded-full bg-[#dbeafe] px-2.5 py-0.5 font-semibold text-[#1d4ed8]">
                  {deckCounts.due + retryQueue.filter((r) => r.cardId !== item.cardId).length} due
                </span>
              )}
              <span className="text-[#64748b]">{deckCounts.unseen} new</span>
            </div>
            <span className="text-[11px] text-[#64748b]">
              {deckCounts.seen}/{deckCounts.total} {isGated ? 'unlocked seen' : 'seen'}
            </span>
          </div>

          <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-[#e2e8f0]">
            <div
              className="h-full rounded-full bg-[#059669] transition-all duration-300"
              style={{
                width: `${Math.min(
                  100,
                  deckCounts.total > 0 ? Math.round((deckCounts.seen / deckCounts.total) * 100) : 0
                )}%`,
              }}
            />
          </div>

          {/* Card */}
          <div
            key={`${item.cardId}-${skill}-${activeMode}-${stepCount}`}
            className={`animate-card-in overflow-hidden rounded-3xl border bg-white shadow-[0_6px_30px_-10px_rgba(28,27,24,0.08)] transition-colors ${
              revealed && word.article && isUnifiedStudy
                ? getArticleTheme(word.article).border
                : 'border-[#e2e8f0]'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-3 sm:px-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#64748b]">
                  {POS_LABELS[word.partOfSpeech]} · {word.category}
                </span>
                {(!storedCard || storedCard.state === State.New) && (
                  <span className="rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#1d4ed8]">
                    New
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleAutoSpeak}
                  aria-pressed={settings.autoSpeak}
                  title={
                    settings.autoSpeak ? 'Mute auto-pronounce (M)' : 'Enable auto-pronounce (M)'
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    settings.autoSpeak
                      ? 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8] hover:bg-[#dbeafe]'
                      : 'border-[#e2e8f0] bg-[#f8fafc] text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#0f172a]'
                  }`}
                >
                  {settings.autoSpeak ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {settings.autoSpeak ? 'Auto On' : 'Muted'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    speakGerman(
                      isWritingMode && !revealed
                        ? formatWordForSpeech(word.article, word.word)
                        : getSpeechTextForItem(item)
                    )
                  }
                  title="Listen (R)"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-xs font-medium text-[#475569] transition-colors hover:bg-[#e2e8f0] hover:text-[#0f172a]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Listen</span>
                </button>
              </div>
            </div>

            <div className="px-6 py-9 text-center sm:px-10 sm:py-11">
              {isUnifiedStudy && !isWritingMode && (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {word.article && (revealed || settings.showArticleHint) && (
                      <span
                        className={`rounded-xl border px-3 py-1 font-display text-2xl font-medium sm:text-3xl ${getArticleTheme(word.article).bg} ${getArticleTheme(word.article).text} ${getArticleTheme(word.article).border}`}
                      >
                        {word.article}
                      </span>
                    )}
                    <h2 className="font-display text-4xl font-semibold tracking-tight text-[#0f172a] sm:text-5xl">
                      {word.word}
                    </h2>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {POS_LABELS[word.partOfSpeech]}
                      </span>
                      {word.category && (
                        <span className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[11px] font-medium text-[#64748b]">
                          {word.category}
                        </span>
                      )}
                    </div>
                  </div>

                  {!revealed && (
                    <div className="mx-auto mt-6 inline-flex max-w-lg items-center gap-2.5 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5 text-left">
                      <p className="text-sm font-medium text-[#334155] sm:text-base">
                        {word.exampleDe}
                      </p>
                      <button
                        type="button"
                        onClick={() => speakGerman(word.exampleDe)}
                        title="Play example sentence"
                        className="shrink-0 rounded-lg p-1.5 text-[#64748b] transition-colors hover:bg-[#e2e8f0] hover:text-[#0f172a]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </>
              )}

              {isWritingMode && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                    Write in German{word.article ? ' (with der / die / das)' : ''}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                    <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0f172a] sm:text-4xl">
                      {word.english}
                    </h2>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {POS_LABELS[word.partOfSpeech]}
                      </span>
                      {word.category && (
                        <span className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[11px] font-medium text-[#64748b]">
                          {word.category}
                        </span>
                      )}
                    </div>
                  </div>
                  {word.word.includes('/') && !revealed && (
                    <p className="mt-2 text-xs text-[#64748b]">Any single form is accepted</p>
                  )}
                </>
              )}

              {skill === 'plural' && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                    What is the plural?
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                    {word.article && (
                      <span
                        className={`rounded-xl border px-3 py-1 font-display text-2xl font-medium ${getArticleTheme(word.article).bg} ${getArticleTheme(word.article).text} ${getArticleTheme(word.article).border}`}
                      >
                        {word.article}
                      </span>
                    )}
                    <h2 className="font-display text-4xl font-semibold text-[#0f172a] sm:text-5xl">
                      {word.word}
                    </h2>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {POS_LABELS[word.partOfSpeech]}
                      </span>
                      {word.category && (
                        <span className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[11px] font-medium text-[#64748b]">
                          {word.category}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-[#64748b]">{word.english}</p>
                </>
              )}

              {skill === 'conjugation' && item.pronoun && (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                    Präsens Conjugation
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                    <h2 className="font-display text-4xl font-semibold text-[#0f172a] sm:text-5xl">
                      {word.word}
                    </h2>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {POS_LABELS[word.partOfSpeech]}
                      </span>
                      {word.category && (
                        <span className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[11px] font-medium text-[#64748b]">
                          {word.category}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-[#64748b]">{word.english}</p>
                  <div className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-[#a7f3d0] bg-[#ecfdf5] px-5 py-2 text-lg font-semibold text-[#047857]">
                    <span>{getPronounLabel(item.pronoun)}</span>
                    <span className="font-normal text-[#059669]/60">___</span>
                  </div>
                </>
              )}

              {isTypingPrompt && !revealed && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCheckTyping();
                  }}
                  className="mx-auto mt-7 max-w-md space-y-3"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={typedValue}
                    onChange={(e) => setTypedValue(e.target.value)}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder={
                      skill === 'plural'
                        ? 'die ...'
                        : skill === 'conjugation'
                          ? 'conjugated verb...'
                          : word.article
                            ? 'der / die / das ...'
                            : 'type German word...'
                    }
                    className="w-full rounded-2xl border border-[#cbd5e1] bg-[#f8fafc] px-4 py-3.5 text-center text-lg font-medium text-[#0f172a] placeholder-[#94a3b8] focus:border-[#0f172a] focus:bg-white focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {UMLAUT_CHARS.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => insertChar(ch)}
                        className="h-8 min-w-8 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2 text-sm font-medium text-[#334155] transition-colors hover:bg-[#e2e8f0]"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0f172a] px-5 py-3 text-sm font-semibold text-[#f8fafc] shadow-sm transition-all hover:bg-[#1e293b]"
                    >
                      <CornerDownLeft className="h-4 w-4" />
                      <span>{typedValue.trim() ? 'Check Answer' : 'Show Answer'}</span>
                    </button>
                    {typedValue.trim() && (
                      <button
                        type="button"
                        onClick={handleRevealFlashcard}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-sm font-semibold text-[#475569] hover:bg-[#e2e8f0]"
                      >
                        <Eye className="h-4 w-4" />
                        <span>Flip</span>
                      </button>
                    )}
                  </div>
                </form>
              )}

              {!isTypingPrompt && !revealed && (
                <div className="mt-8">
                  <button
                    type="button"
                    onClick={handleRevealFlashcard}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0f172a] px-6 py-4 text-sm font-semibold text-[#f8fafc] shadow-sm transition-all hover:bg-[#1e293b] sm:w-auto sm:min-w-[220px]"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Show Answer</span>
                    <span className="ml-1 hidden rounded border border-white/25 bg-white/10 px-1.5 py-0.5 text-[10px] font-medium sm:inline">
                      Space
                    </span>
                  </button>
                </div>
              )}

              {revealed && (
                <div className="animate-fade-in mt-7 border-t border-[#e2e8f0] pt-6 text-left">
                  {checkResult && (
                    <div
                      className={`mb-5 flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
                        checkResult.status === 'correct'
                          ? 'border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]'
                          : checkResult.status === 'almost'
                            ? 'border-[#fde68a] bg-[#fffbeb] text-[#b45309]'
                            : 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]'
                      }`}
                    >
                      {checkResult.status === 'correct' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0" />
                      )}
                      <span>
                        {typedValue.trim()
                          ? `You typed "${typedValue.trim()}" · ${checkResult.message}`
                          : checkResult.message}
                      </span>
                    </div>
                  )}

                  {isUnifiedStudy && !isWritingMode && (
                    <div className="text-center">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                        English Meaning
                      </div>
                      <div className="mt-1.5 text-2xl font-semibold text-[#0f172a] sm:text-3xl">
                        {word.english}
                      </div>
                      {word.plural && (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#f1f5f9] px-3 py-1 text-xs font-medium text-[#475569]">
                          <span>Plural:</span>
                          <span className="font-semibold text-[#0f172a]">die {word.plural}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {isWritingMode && (
                    <div className="text-center">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                        German Answer
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
                        {word.article && (
                          <span
                            className={`rounded-xl border px-3 py-1 font-display text-2xl font-medium ${getArticleTheme(word.article).bg} ${getArticleTheme(word.article).text} ${getArticleTheme(word.article).border}`}
                          >
                            {word.article}
                          </span>
                        )}
                        <span className="font-display text-3xl font-semibold text-[#0f172a] sm:text-4xl">
                          {word.word}
                        </span>
                      </div>
                      {word.plural && (
                        <div className="mt-2 text-xs text-[#64748b]">
                          Plural:{' '}
                          <span className="font-semibold text-[#0f172a]">die {word.plural}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {skill === 'plural' && (
                    <div className="text-center">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                        Plural Form
                      </div>
                      <div className="mt-2 flex flex-wrap items-baseline justify-center gap-2.5">
                        <span className="rounded-xl border border-[#e2e8f0] bg-[#f1f5f9] px-3 py-1 font-display text-2xl font-medium text-[#334155]">
                          die
                        </span>
                        <span className="font-display text-3xl font-semibold text-[#0f172a] sm:text-4xl">
                          {word.plural}
                        </span>
                      </div>
                    </div>
                  )}

                  {skill === 'conjugation' && item.pronoun && item.expectedForm && (
                    <div>
                      <div className="text-center">
                        <div className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">
                          Correct Form
                        </div>
                        <div className="mt-1.5 font-display text-3xl font-semibold text-[#047857]">
                          {getPronounLabel(item.pronoun)} {item.expectedForm}
                        </div>
                      </div>

                      {VERB_CONJUGATIONS[word.id] && (
                        <div className="mx-auto mt-5 grid max-w-md grid-cols-2 gap-1.5 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
                          {PRONOUNS.map((p) => {
                            const form = VERB_CONJUGATIONS[word.id]?.[p.key];
                            if (!form) return null;
                            const active = p.key === item.pronoun;
                            return (
                              <div
                                key={p.key}
                                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 ${
                                  active
                                    ? 'bg-[#d1fae5] font-semibold text-[#047857]'
                                    : 'text-[#475569]'
                                }`}
                              >
                                <span className="opacity-75">{p.label}</span>
                                <span className="font-semibold text-[#0f172a]">{form}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {skill !== 'plural' && (
                    <div className="mt-6 rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-base font-medium text-[#0f172a]">{word.exampleDe}</p>
                          <p className="mt-1 text-sm text-[#64748b]">{word.exampleEn}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakGerman(word.exampleDe)}
                          title="Play example sentence"
                          className="shrink-0 rounded-lg border border-[#e2e8f0] bg-white p-2 text-[#475569] transition-colors hover:bg-[#e2e8f0] hover:text-[#0f172a]"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {(word.note || (storedCard && storedCard.reps > 0)) && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748b]">
                      {word.note ? (
                        <span className="rounded-lg bg-[#f1f5f9] px-2.5 py-1 font-medium text-[#475569]">
                          Note: {word.note}
                        </span>
                      ) : (
                        <span />
                      )}
                      {storedCard && storedCard.reps > 0 && (
                        <span className="font-mono text-[11px] text-[#64748b]">
                          D {storedCard.difficulty.toFixed(1)} · S {storedCard.stability.toFixed(1)}d ·{' '}
                          {storedCard.reps} reps
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Strictly 2 buttons in Flashcard mode: I didn't know (Again) / I knew (Good) */}
          {revealed && !isTypingPrompt && (
            <div className="animate-fade-in mt-5 grid grid-cols-2 gap-3">
              {previews.map((p) => {
                const tone =
                  p.rating === Rating.Again
                    ? 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c] hover:bg-[#ffe4e6]'
                    : 'border-[#a7f3d0] bg-[#ecfdf5] text-[#047857] hover:bg-[#d1fae5]';

                return (
                  <button
                    key={p.label}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRate(p.rating)}
                    className={`flex flex-col items-center justify-center rounded-2xl border px-3 py-3.5 transition-all active:scale-[0.98] disabled:opacity-60 ${tone}`}
                  >
                    <span className="text-sm font-semibold">{p.label}</span>
                    <span className="mt-0.5 text-xs font-medium opacity-80">{p.intervalLabel}</span>
                    <span className="mt-1 hidden text-[10px] font-semibold opacity-60 sm:inline">
                      [{p.key}]
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Auto-rated Next button for Writing, Plurals, and Verbs */}
          {revealed && isTypingPrompt && (
            <div className="animate-fade-in mt-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
              {autoRated && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                    autoRated.rating === Rating.Good
                      ? 'border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]'
                      : autoRated.rating === Rating.Hard
                        ? 'border-[#fde68a] bg-[#fffbeb] text-[#b45309]'
                        : 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]'
                  }`}
                >
                  {autoRated.rating === Rating.Good
                    ? `Rated Good · next in ${autoRated.intervalLabel}`
                    : autoRated.rating === Rating.Hard
                      ? `Minor typo (Hard) · next in ${autoRated.intervalLabel}`
                      : `Rated Again · retry in ${autoRated.intervalLabel}`}
                </span>
              )}
              <button
                type="button"
                disabled={!autoRated || submitting}
                onClick={handleNextAfterAutoRate}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f172a] px-6 py-3 text-sm font-semibold text-[#f8fafc] shadow-sm transition-all hover:bg-[#1e293b] disabled:opacity-60 sm:w-auto"
              >
                <span>Next Card</span>
                <ArrowRight className="h-4 w-4" />
                <span className="ml-1 hidden rounded border border-white/25 bg-white/10 px-1.5 py-0.5 text-[10px] sm:inline">
                  Enter
                </span>
              </button>
            </div>
          )}

          <div className="mt-6 hidden items-center justify-center gap-4 text-[11px] text-[#64748b] sm:flex">
            {isTypingPrompt ? (
              <span className="flex items-center gap-1">
                <kbd className="kbd">Enter</kbd> Check / Next
              </span>
            ) : (
              <>
                <span className="flex items-center gap-1">
                  <kbd className="kbd">Space</kbd> Flip / I knew
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="kbd">1</kbd>–<kbd className="kbd">2</kbd> Rate
                </span>
              </>
            )}
            <span className="flex items-center gap-1">
              <kbd className="kbd">R</kbd> Listen
            </span>
            <span className="flex items-center gap-1">
              <kbd className="kbd">M</kbd> Mute
            </span>
          </div>
        </>
      )}
    </div>
  );
}
