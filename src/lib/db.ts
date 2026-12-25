import Dexie, { type Table } from 'dexie';
import type { AppSettings, ReviewLogEntry, StoredCard } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  dailyNewLimit: 20,
  requestRetention: 0.9,
  autoSpeak: true,
  showArticleHint: true,
  speechRate: 0.78,
  selectedLevel: 'A1',
};

export class WortkarteDB extends Dexie {
  cards!: Table<StoredCard, string>;
  reviewLogs!: Table<ReviewLogEntry, number>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('wortkarte-db');
    this.version(1).stores({
      cards: 'wordId, due, state, last_review',
      reviewLogs: '++id, wordId, reviewedAt, rating',
      settings: 'id',
    });
    // Enable auto-pronounce by default for existing local profiles
    this.version(2)
      .stores({
        cards: 'wordId, due, state, last_review',
        reviewLogs: '++id, wordId, reviewedAt, rating',
        settings: 'id',
      })
      .upgrade(async (tx) => {
        await tx.table('settings').where('id').equals('default').modify({ autoSpeak: true });
      });
  }
}

export const db = new WortkarteDB();

export async function getSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('default');
  if (existing) return existing;
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function saveSettings(partial: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
  const current = await getSettings();
  const updated: AppSettings = { ...current, ...partial, id: 'default' };
  await db.settings.put(updated);
  return updated;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  cards: StoredCard[];
  reviewLogs: ReviewLogEntry[];
  settings: AppSettings;
}

export async function exportBackup(): Promise<BackupPayload> {
  const [cards, reviewLogs, settings] = await Promise.all([
    db.cards.toArray(),
    db.reviewLogs.toArray(),
    getSettings(),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    cards,
    reviewLogs,
    settings,
  };
}

export async function importBackup(payload: BackupPayload): Promise<{ cardsCount: number; logsCount: number }> {
  if (!payload || payload.version !== 1 || !Array.isArray(payload.cards) || !Array.isArray(payload.reviewLogs)) {
    throw new Error('Invalid backup file format.');
  }
  await db.transaction('rw', db.cards, db.reviewLogs, db.settings, async () => {
    await db.cards.clear();
    await db.reviewLogs.clear();
    if (payload.cards.length > 0) {
      await db.cards.bulkPut(payload.cards);
    }
    if (payload.reviewLogs.length > 0) {
      await db.reviewLogs.bulkPut(payload.reviewLogs.map(({ id: _id, ...rest }) => rest));
    }
    if (payload.settings) {
      await db.settings.put({ ...DEFAULT_SETTINGS, ...payload.settings, id: 'default' });
    }
  });
  return { cardsCount: payload.cards.length, logsCount: payload.reviewLogs.length };
}

export async function resetAllProgress(): Promise<void> {
  await db.transaction('rw', db.cards, db.reviewLogs, async () => {
    await db.cards.clear();
    await db.reviewLogs.clear();
  });
}
