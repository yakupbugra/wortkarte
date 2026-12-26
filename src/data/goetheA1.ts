import type { VocabLevel, VocabWord } from '../types';
import { A1_BASICS } from './a1-basics';
import { A1_TIME_PEOPLE } from './a1-time-people';
import { A1_HOME_FOOD } from './a1-home-food';
import { A1_CITY_TRAVEL } from './a1-city-travel';
import { A1_VERBS } from './a1-verbs';
import { A1_ADJECTIVES } from './a1-adjectives';
import { A1_GOETHE_MISSING } from './a1-goethe-missing';
import { A2_WORDS } from './a2-vocab';
import { A2_GOETHE_NOUNS } from './a2-goethe-nouns';
import { A2_GOETHE_VERBS } from './a2-goethe-verbs';
import { A2_GOETHE_MISSING } from './a2-goethe-missing';
import { B1_WORDS } from './b1-vocab';
import { B1_GOETHE_NOUNS } from './b1-goethe-nouns';
import { B1_GOETHE_VERBS } from './b1-goethe-verbs';
import { B1_NOUNS_A_E } from './b1-nouns-a-e';
import { B1_VERBS_A_G } from './b1-verbs-a-g';
import { B1_VERBS_H_T } from './b1-verbs-h-s';
import { B1_VERBS_U_Z } from './b1-verbs-u-z';
import { B2_WORDS } from './b2-vocab';
import { B2_MODELLSATZ_WORDS } from './b2-modellsatz';

export const LEVELS: readonly VocabLevel[] = ['A1', 'A2', 'B1', 'B2'];

const RAW_ALL_WORDS: VocabWord[] = [
  ...A1_BASICS,
  ...A1_TIME_PEOPLE,
  ...A1_HOME_FOOD,
  ...A1_CITY_TRAVEL,
  ...A1_VERBS,
  ...A1_ADJECTIVES,
  ...A1_GOETHE_MISSING,
  ...A2_WORDS,
  ...A2_GOETHE_NOUNS,
  ...A2_GOETHE_VERBS,
  ...A2_GOETHE_MISSING,
  ...B1_WORDS,
  ...B1_GOETHE_NOUNS,
  ...B1_GOETHE_VERBS,
  ...B1_NOUNS_A_E,
  ...B1_VERBS_A_G,
  ...B1_VERBS_H_T,
  ...B1_VERBS_U_Z,
  ...B2_WORDS,
  ...B2_MODELLSATZ_WORDS,
];

// Deduplicate defensively by id
const seen = new Set<string>();
export const ALL_WORDS: VocabWord[] = RAW_ALL_WORDS.filter((w) => {
  if (seen.has(w.id)) return false;
  seen.add(w.id);
  return true;
});

// Keep GOETHE_A1_WORDS pointing to ALL_WORDS for compatibility with existing imports,
// while filtering by selectedLevel in Dashboard, Study, and WordBrowser.
export const GOETHE_A1_WORDS: VocabWord[] = ALL_WORDS;

export const WORDS_BY_LEVEL: Record<VocabLevel, VocabWord[]> = {
  A1: ALL_WORDS.filter((w) => w.level === 'A1'),
  A2: ALL_WORDS.filter((w) => w.level === 'A2'),
  B1: ALL_WORDS.filter((w) => w.level === 'B1'),
  B2: ALL_WORDS.filter((w) => w.level === 'B2'),
};

export const WORD_BY_ID: Map<string, VocabWord> = new Map(
  ALL_WORDS.map((w) => [w.id, w])
);

export const A1_CATEGORIES: string[] = Array.from(
  new Set(ALL_WORDS.map((w) => w.category))
);

export function getCategoriesForLevel(level: VocabLevel | 'All'): string[] {
  const pool = level === 'All' ? ALL_WORDS : WORDS_BY_LEVEL[level];
  return Array.from(new Set(pool.map((w) => w.category)));
}
