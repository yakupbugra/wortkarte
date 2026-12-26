import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
  type RecordLogItem,
} from 'ts-fsrs';
import type { StoredCard } from '../types';
import { formatIntervalShort } from './format';

export { Rating, State };
export type { Grade };

/**
 * Pure standard FSRS-6 scheduler.
 * Only request_retention is user-configurable; all other parameters
 * (learning_steps: ['1m', '10m'], relearning_steps: ['10m'], weights, etc.)
 * use official ts-fsrs v6 defaults.
 */
export function createScheduler(requestRetention = 0.9) {
  return fsrs(
    generatorParameters({
      request_retention: requestRetention,
    })
  );
}

export function storedToCard(stored: StoredCard | undefined, now = new Date()): Card {
  if (!stored) {
    return createEmptyCard(now);
  }
  return {
    due: new Date(stored.due),
    stability: stored.stability,
    difficulty: stored.difficulty,
    scheduled_days: stored.scheduled_days,
    learning_steps: stored.learning_steps ?? 0,
    reps: stored.reps,
    lapses: stored.lapses,
    state: stored.state as State,
    last_review: stored.last_review ? new Date(stored.last_review) : undefined,
  };
}

export function cardToStored(
  wordId: string,
  card: Card,
  meta?: { lastRating?: number; lastMode?: 'card' | 'writing' }
): StoredCard {
  return {
    wordId,
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
    ...(meta?.lastRating !== undefined ? { lastRating: meta.lastRating } : {}),
    ...(meta?.lastMode !== undefined ? { lastMode: meta.lastMode } : {}),
  };
}

export interface RatingPreview {
  rating: Grade;
  label: string;
  intervalLabel: string;
  key: string;
  item: RecordLogItem;
}

/**
 * Unified Study flashcard previews: strictly 2 buttons using standard FSRS-6 grades.
 * - "I didn't know" -> Rating.Again
 * - "I knew"        -> Rating.Good
 */
export function getRatingPreviews(
  stored: StoredCard | undefined,
  requestRetention: number,
  now = new Date()
): RatingPreview[] {
  const scheduler = createScheduler(requestRetention);
  const card = storedToCard(stored, now);
  const record = scheduler.repeat(card, now);

  const meta: Array<{ rating: Grade; label: string; key: string }> = [
    { rating: Rating.Again, label: "I didn't know", key: '1' },
    { rating: Rating.Good, label: 'I knew', key: '2' },
  ];

  return meta.map(({ rating, label, key }) => {
    const item = record[rating];
    return {
      rating,
      label,
      key,
      intervalLabel: formatIntervalShort(now, item.card.due),
      item,
    };
  });
}

/**
 * Returns the next prompt interval preview for a given FSRS-6 rating
 * (used by Writing, Plurals, and Verbs auto-rating).
 */
export function getIntervalForRating(
  stored: StoredCard | undefined,
  rating: Grade,
  requestRetention: number,
  now = new Date()
): string {
  const scheduler = createScheduler(requestRetention);
  const card = storedToCard(stored, now);
  const item = scheduler.repeat(card, now)[rating];
  return formatIntervalShort(now, item.card.due);
}

/**
 * Determines whether a word in the unified Study flow should appear as a
 * Flashcard (DE -> EN) or Writing prompt (EN -> DE).
 *
 * Rules:
 * - New cards or cards failed last time (Again) -> always Flashcard.
 * - After a success (Good / Easy) -> alternates Card <-> Writing.
 */
export function getPromptModeForCard(stored: StoredCard | undefined): 'card' | 'writing' {
  if (!stored || stored.state === State.New) return 'card';
  if (stored.lastRating === Rating.Again) return 'card';
  return stored.lastMode === 'card' ? 'writing' : 'card';
}

export function getCardStatusLabel(
  stored: StoredCard | undefined
): 'New' | 'Learning' | 'Review' | 'Relearning' | 'Mastered' {
  if (!stored || stored.state === State.New) return 'New';
  if (stored.state === State.Learning) return 'Learning';
  if (stored.state === State.Relearning) return 'Relearning';
  if (stored.state === State.Review && stored.stability >= 21) return 'Mastered';
  return 'Review';
}

export function getRetrievabilityPercent(
  stored: StoredCard | undefined,
  requestRetention: number,
  now = new Date()
): number | null {
  if (!stored || !stored.last_review || stored.state === State.New) return null;
  const scheduler = createScheduler(requestRetention);
  const card = storedToCard(stored, now);
  const r = scheduler.retrievability(card, now);
  if (typeof r !== 'number' || Number.isNaN(r)) return null;
  return Math.round(r * 100);
}
