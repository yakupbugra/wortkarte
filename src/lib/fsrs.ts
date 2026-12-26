import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
  type RecordLogItem,
  type StepUnit,
} from 'ts-fsrs';
import type { StoredCard } from '../types';
import { formatIntervalShort } from './format';

export { Rating, State };
export type { Grade };

export const LEARNING_STEPS: readonly StepUnit[] = ['1m', '1d'];
export const RELEARNING_STEPS: readonly StepUnit[] = ['10m'];

export function createScheduler(requestRetention = 0.9) {
  return fsrs(
    generatorParameters({
      request_retention: requestRetention,
      enable_fuzz: true,
      enable_short_term: true,
      learning_steps: LEARNING_STEPS,
      relearning_steps: RELEARNING_STEPS,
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

export function cardToStored(wordId: string, card: Card, known?: boolean): StoredCard {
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
    ...(known ? { known: true } : {}),
  };
}

export function createKnownCard(
  wordId: string,
  stored: StoredCard | undefined,
  requestRetention: number,
  now = new Date()
): StoredCard {
  const scheduler = createScheduler(requestRetention);
  const card = storedToCard(stored, now);
  const result = scheduler.repeat(card, now)[Rating.Easy].card;
  const knownCard: Card = {
    ...result,
    state: State.Review,
    stability: Math.max(result.stability, 90),
    scheduled_days: 365,
    due: new Date(now.getTime() + 365 * 86400000),
    last_review: now,
  };
  return cardToStored(wordId, knownCard, true);
}

export interface RatingPreview {
  rating: Grade;
  label: string;
  intervalLabel: string;
  key: string;
  item: RecordLogItem;
}

export function getRatingPreviews(
  stored: StoredCard | undefined,
  requestRetention: number,
  now = new Date()
): RatingPreview[] {
  const scheduler = createScheduler(requestRetention);
  const card = storedToCard(stored, now);
  const record = scheduler.repeat(card, now);

  const isNewCard = !stored || stored.state === State.New;
  const meta: Array<{ rating: Grade; label: string; key: string }> = isNewCard
    ? [
        { rating: Rating.Again, label: 'Learn', key: '1' },
        { rating: Rating.Easy, label: 'Already Known', key: '2' },
      ]
    : [
        { rating: Rating.Again, label: 'Again', key: '1' },
        { rating: Rating.Good, label: 'Good', key: '2' },
        { rating: Rating.Easy, label: 'Already Learned', key: '3' },
      ];

  return meta.map(({ rating, label, key }) => {
    const item = record[rating];
    return {
      rating,
      label,
      key,
      intervalLabel:
        rating === Rating.Easy ? 'Learned' : formatIntervalShort(now, item.card.due),
      item,
    };
  });
}

export function getCardStatusLabel(
  stored: StoredCard | undefined
): 'New' | 'Learning' | 'Review' | 'Relearning' | 'Mastered' {
  if (!stored || stored.state === State.New) return 'New';
  if (stored.known) return 'Mastered';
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
  if (!stored || !stored.last_review || stored.state === State.New || stored.known) return null;
  const scheduler = createScheduler(requestRetention);
  const card = storedToCard(stored, now);
  const r = scheduler.retrievability(card, now);
  if (typeof r !== 'number' || Number.isNaN(r)) return null;
  return Math.round(r * 100);
}
