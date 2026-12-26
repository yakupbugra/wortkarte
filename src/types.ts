export type GermanArticle = 'der' | 'die' | 'das' | null;

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'preposition'
  | 'pronoun'
  | 'conjunction'
  | 'number'
  | 'phrase'
  | 'other';

export type VocabLevel = 'A1' | 'A2' | 'B1' | 'B2';

export interface VocabWord {
  id: string;
  word: string;
  article: GermanArticle;
  plural: string | null;
  partOfSpeech: PartOfSpeech;
  level: VocabLevel;
  category: string;
  english: string;
  exampleDe: string;
  exampleEn: string;
  note?: string;
}

export type StoredCardState = 'new' | 'learning' | 'review' | 'relearning';

export interface StoredCard {
  wordId: string;
  due: string; // ISO string
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps?: number;
  elapsed_days?: number; // legacy v4 backups
  reps: number;
  lapses: number;
  state: number; // ts-fsrs State enum value (0=New, 1=Learning, 2=Review, 3=Relearning)
  last_review?: string; // ISO string
  lastRating?: number; // Last rating given (1=Again, 2=Hard, 3=Good, 4=Easy)
  lastMode?: 'card' | 'writing'; // Last prompt mode shown in unified Study flow
}

export interface ReviewLogEntry {
  id?: number;
  wordId: string;
  rating: number; // 1=Again, 2=Hard, 3=Good, 4=Easy
  state: number;
  reviewedAt: string; // ISO string
  scheduledDays: number;
  learningSteps?: number;
}

export interface AppSettings {
  id: 'default';
  dailyNewLimit: number;
  requestRetention: number; // 0.80 - 0.97
  autoSpeak: boolean;
  showArticleHint: boolean;
  speechRate?: number; // 0.5 - 1.2 (default 0.78)
  selectedLevel?: VocabLevel; // Active level filter for Dashboard & Study (default 'A1')
}

export type AppView =
  | 'dashboard'
  | 'meaning'
  | 'plural'
  | 'conjugation'
  | 'words'
  | 'settings';

export type CardSkill = 'meaning' | 'plural' | 'conjugation';
