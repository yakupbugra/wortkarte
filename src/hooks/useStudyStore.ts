import { useCallback, useEffect, useMemo, useState } from 'react';
import { db, DEFAULT_SETTINGS, getSettings, saveSettings } from '../lib/db';
import { cardToStored, createKnownCard, createScheduler, Rating, State, storedToCard, type Grade } from '../lib/fsrs';
import { isSameDay, startOfToday } from '../lib/format';
import { CARDS_BY_SKILL, getCardsForSkill } from '../lib/studyCards';
import type { AppSettings, CardSkill, ReviewLogEntry, StoredCard, VocabLevel } from '../types';
import { WORDS_BY_LEVEL } from '../data/goetheA1';

export interface SkillProgress {
  skill: CardSkill;
  total: number; // Unlocked total for plural/conjugation, full deck for meaning/typing
  fullTotal: number;
  seen: number;
  due: number;
  mastered: number;
}

export interface StudyStats {
  totalWords: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  masteredCount: number;
  dueNowCount: number;
  reviewedTodayCount: number;
  accuracyToday: number | null;
  streakDays: number;
  nextDueAt: Date | null;
  skillStats: SkillProgress[];
  last7Days: Array<{ label: string; count: number; isToday: boolean }>;
}

export function getDeckCounts(
  cardsMap: Map<string, StoredCard>,
  skill: CardSkill,
  category: string | null,
  unlockedWordIds: Set<string>,
  level: VocabLevel,
  now = new Date()
) {
  const items = getCardsForSkill(skill, category, unlockedWordIds, level);

  let due = 0;
  let unseen = 0;
  let seen = 0;
  let nextDueAt: Date | null = null;

  for (const item of items) {
    const c = cardsMap.get(item.cardId);
    if (!c || c.state === State.New) {
      unseen += 1;
    } else {
      seen += 1;
      if (!c.known) {
        const d = new Date(c.due);
        if (d <= now) {
          due += 1;
        } else if (!nextDueAt || d < nextDueAt) {
          nextDueAt = d;
        }
      }
    }
  }

  return { total: items.length, seen, due, unseen, nextDueAt };
}

export function pickNextCardId(
  cardsMap: Map<string, StoredCard>,
  skill: CardSkill,
  category: string | null,
  unlockedWordIds: Set<string>,
  excludeIds: Set<string>,
  level: VocabLevel,
  now = new Date(),
  preferNew = false
): string | null {
  const items = getCardsForSkill(skill, category, unlockedWordIds, level);

  if (preferNew) {
    for (const item of items) {
      if (excludeIds.has(item.cardId)) continue;
      const c = cardsMap.get(item.cardId);
      if (!c || c.state === State.New) {
        return item.cardId;
      }
    }
  }

  // Priority 1: earliest due non-known card
  let earliestDue: { id: string; time: number } | null = null;
  for (const item of items) {
    if (excludeIds.has(item.cardId)) continue;
    const c = cardsMap.get(item.cardId);
    if (!c || c.state === State.New || c.known) continue;
    const dueTime = new Date(c.due).getTime();
    if (dueTime <= now.getTime()) {
      if (!earliestDue || dueTime < earliestDue.time) {
        earliestDue = { id: item.cardId, time: dueTime };
      }
    }
  }
  if (earliestDue) return earliestDue.id;

  // Priority 2: next unseen (New) card in deck order
  for (const item of items) {
    if (excludeIds.has(item.cardId)) continue;
    const c = cardsMap.get(item.cardId);
    if (!c || c.state === State.New) {
      return item.cardId;
    }
  }

  return null;
}

export function useStudyStore() {
  const [cardsMap, setCardsMap] = useState<Map<string, StoredCard>>(new Map());
  const [reviewLogs, setReviewLogs] = useState<ReviewLogEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const [cards, logs, s] = await Promise.all([
      db.cards.toArray(),
      db.reviewLogs.toArray(),
      getSettings(),
    ]);
    const map = new Map<string, StoredCard>();
    for (const c of cards) {
      map.set(c.wordId, c);
    }
    setCardsMap(map);
    setReviewLogs(logs);
    setSettings(s);
    setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const submitReview = useCallback(
    async (cardId: string, rating: Grade) => {
      const now = new Date();
      const existing = cardsMap.get(cardId);

      let nextStored: StoredCard;
      let logEntry: ReviewLogEntry;

      if (rating === Rating.Easy) {
        nextStored = createKnownCard(cardId, existing, settings.requestRetention, now);
        logEntry = {
          wordId: cardId,
          rating,
          state: existing ? existing.state : State.New,
          reviewedAt: now.toISOString(),
          scheduledDays: nextStored.scheduled_days,
          learningSteps: nextStored.learning_steps,
        };
      } else {
        const scheduler = createScheduler(settings.requestRetention);
        const card = storedToCard(existing, now);
        const result = scheduler.repeat(card, now)[rating];
        nextStored = cardToStored(cardId, result.card);

        logEntry = {
          wordId: cardId,
          rating,
          state: existing ? existing.state : State.New,
          reviewedAt: now.toISOString(),
          scheduledDays: result.log.scheduled_days,
          learningSteps: result.log.learning_steps,
        };
      }

      // Asymmetric sync:
      // 1. EN → DE (typing) updates DE → EN (meaning), except on a pendingKnownCheck fail so DE → EN stays known.
      // 2. DE → EN "Already Know" (Easy) schedules EN → DE for a check 3 days later (pendingKnownCheck).
      const cardsToSave: StoredCard[] = [nextStored];
      if (!cardId.includes('::') && rating === Rating.Easy) {
        const typingId = `${cardId}::typing`;
        const existingTyping = cardsMap.get(typingId);
        if (!existingTyping?.known) {
          const checkDue = new Date(now.getTime() + 3 * 86400000);
          cardsToSave.push({
            wordId: typingId,
            due: checkDue.toISOString(),
            stability: Math.max(existingTyping?.stability ?? 0, 3),
            difficulty: existingTyping?.difficulty ?? 3,
            scheduled_days: 3,
            learning_steps: 0,
            reps: existingTyping?.reps ?? 0,
            lapses: existingTyping?.lapses ?? 0,
            state: State.Review,
            last_review: existingTyping?.last_review,
            pendingKnownCheck: true,
          });
        }
      } else if (cardId.endsWith('::typing')) {
        const meaningId = cardId.slice(0, -'::typing'.length);
        const existingMeaning = cardsMap.get(meaningId);
        const isPendingCheck = Boolean(existing?.pendingKnownCheck);
        if (!(isPendingCheck && rating !== Rating.Easy)) {
          let nextMeaning: StoredCard;
          if (rating === Rating.Easy) {
            nextMeaning = createKnownCard(meaningId, existingMeaning, settings.requestRetention, now);
          } else {
            const scheduler = createScheduler(settings.requestRetention);
            const meaningCard = storedToCard(existingMeaning, now);
            const meaningResult = scheduler.repeat(meaningCard, now)[rating];
            nextMeaning = cardToStored(meaningId, meaningResult.card);
          }
          cardsToSave.push(nextMeaning);
        }
      }

      await db.transaction('rw', db.cards, db.reviewLogs, async () => {
        await db.cards.bulkPut(cardsToSave);
        await db.reviewLogs.add(logEntry);
      });

      setCardsMap((prev) => {
        const next = new Map(prev);
        for (const c of cardsToSave) {
          next.set(c.wordId, c);
        }
        return next;
      });
      setReviewLogs((prev) => [...prev, logEntry]);

      return nextStored;
    },
    [cardsMap, settings.requestRetention]
  );

  const resetCard = useCallback(async (cardId: string) => {
    await db.cards.delete(cardId);
    setCardsMap((prev) => {
      const next = new Map(prev);
      next.delete(cardId);
      return next;
    });
  }, []);

  const updateSettings = useCallback(async (partial: Partial<Omit<AppSettings, 'id'>>) => {
    const updated = await saveSettings(partial);
    setSettings(updated);
    return updated;
  }, []);

  // Words unlocked for Plurals (#3) and Verbs (#4):
  // must have an active base card (not reset) AND be rated Good or Already Know at least once in DE→EN or EN→DE
  const unlockedWordIds = useMemo(() => {
    const set = new Set<string>();
    for (const [id, card] of cardsMap.entries()) {
      if (id.endsWith('::typing') && card.known) {
        set.add(id.slice(0, -'::typing'.length));
      } else if (!id.includes('::') && card.known) {
        set.add(id);
      }
    }
    for (const log of reviewLogs) {
      if (log.rating !== Rating.Good && log.rating !== Rating.Easy) continue;
      if (log.wordId.endsWith('::typing')) {
        const baseId = log.wordId.slice(0, -'::typing'.length);
        if (cardsMap.has(log.wordId) || cardsMap.has(baseId)) set.add(baseId);
      } else if (!log.wordId.includes('::') && cardsMap.has(log.wordId)) {
        set.add(log.wordId);
      }
    }
    return set;
  }, [cardsMap, reviewLogs]);

  // Compute summary stats scoped to active level
  const selectedLevel: VocabLevel = settings.selectedLevel ?? 'A1';
  const levelWords = WORDS_BY_LEVEL[selectedLevel];
  const now = new Date();
  const todayStart = startOfToday();

  let newCount = 0;
  let learningCount = 0;
  let reviewCount = 0;
  let masteredCount = 0;
  let dueNowCount = 0;
  let nextDueAt: Date | null = null;

  for (const w of levelWords) {
    const c = cardsMap.get(w.id);
    if (!c || c.state === State.New) {
      newCount += 1;
    } else if (c.known) {
      reviewCount += 1;
      masteredCount += 1;
    } else {
      if (c.state === State.Learning || c.state === State.Relearning) {
        learningCount += 1;
      } else {
        reviewCount += 1;
        if (c.stability >= 21) masteredCount += 1;
      }
      const d = new Date(c.due);
      if (d <= now) {
        dueNowCount += 1;
      } else if (!nextDueAt || d < nextDueAt) {
        nextDueAt = d;
      }
    }
  }

  const skills: CardSkill[] = ['meaning', 'typing', 'plural', 'conjugation'];
  const skillStats: SkillProgress[] = skills.map((skill) => {
    const fullTotal = CARDS_BY_SKILL[skill].filter((item) => item.word.level === selectedLevel).length;
    const list = getCardsForSkill(skill, null, unlockedWordIds, selectedLevel);
    let seen = 0;
    let due = 0;
    let mastered = 0;
    for (const item of list) {
      const c = cardsMap.get(item.cardId);
      if (!c || c.state === State.New) continue;
      seen += 1;
      if (c.known || (c.state === State.Review && c.stability >= 21)) {
        mastered += 1;
      }
      if (!c.known && new Date(c.due) <= now) {
        due += 1;
      }
    }
    return { skill, total: list.length, fullTotal, seen, due, mastered };
  });

  const todayLogs: ReviewLogEntry[] = [];
  const activeDayKeys = new Set<string>();

  for (const log of reviewLogs) {
    const dt = new Date(log.reviewedAt);
    activeDayKeys.add(`${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`);
    if (dt >= todayStart) {
      todayLogs.push(log);
    }
  }

  const passedToday = todayLogs.filter((l) => l.rating >= Rating.Hard).length;
  const accuracyToday = todayLogs.length > 0 ? Math.round((passedToday / todayLogs.length) * 100) : null;

  // Streak calculation
  let streakDays = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  const todayKey = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
  if (!activeDayKeys.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDayKeys.has(`${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`)) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Last 7 days counts
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const last7Days: StudyStats['last7Days'] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const count = reviewLogs.filter((l) => isSameDay(new Date(l.reviewedAt), d)).length;
    last7Days.push({
      label: dayNames[d.getDay()],
      count,
      isToday: i === 0,
    });
  }

  const stats: StudyStats = {
    totalWords: levelWords.length,
    newCount,
    learningCount,
    reviewCount,
    masteredCount,
    dueNowCount,
    reviewedTodayCount: todayLogs.length,
    accuracyToday,
    streakDays,
    nextDueAt,
    skillStats,
    last7Days,
  };

  return {
    cardsMap,
    reviewLogs,
    settings,
    stats,
    unlockedWordIds,
    loading,
    submitReview,
    resetCard,
    updateSettings,
    reload,
  };
}
