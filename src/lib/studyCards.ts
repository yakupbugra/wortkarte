import { GOETHE_A1_WORDS, WORD_BY_ID } from '../data/goetheA1';
import {
  PRONOUNS,
  VERB_CONJUGATIONS,
  type PronounKey,
} from '../data/verbConjugations';
import type { CardSkill, VocabLevel, VocabWord } from '../types';

export interface StudyCardItem {
  cardId: string; // StoredCard.wordId in IndexedDB
  wordId: string; // Base VocabWord.id
  skill: CardSkill;
  word: VocabWord;
  pronoun?: PronounKey; // Only for conjugation cards
  expectedForm?: string; // Only for conjugation cards
}

export const SKILL_META: Record<
  CardSkill,
  { label: string; shortLabel: string; badgeClass: string; description: string }
> = {
  meaning: {
    label: 'Study',
    shortLabel: 'Card → Write',
    badgeClass: 'bg-[#eff6ff] text-[#1d4ed8]',
    description: 'Flashcard (DE → EN) until known, then Writing (EN → DE) with standard FSRS-6',
  },
  plural: {
    label: 'Plurals',
    shortLabel: 'Plural',
    badgeClass: 'bg-[#fff1f2] text-[#be123c]',
    description: 'Unlocked after your first correct answer in Study',
  },
  conjugation: {
    label: 'Verbs',
    shortLabel: 'Präsens',
    badgeClass: 'bg-[#ecfdf5] text-[#047857]',
    description: 'Unlocked after your first correct answer in Study',
  },
};

export function makeCardId(wordId: string, skill: CardSkill, pronoun?: PronounKey): string {
  if (skill === 'meaning') return wordId;
  if (skill === 'conjugation' && pronoun) return `${wordId}::conj::${pronoun}`;
  return `${wordId}::${skill}`;
}

const ALL_MEANING_CARDS: StudyCardItem[] = GOETHE_A1_WORDS.map((word) => ({
  cardId: makeCardId(word.id, 'meaning'),
  wordId: word.id,
  skill: 'meaning',
  word,
}));

const ALL_PLURAL_CARDS: StudyCardItem[] = GOETHE_A1_WORDS.filter(
  (w) => w.partOfSpeech === 'noun' && Boolean(w.plural)
).map((word) => ({
  cardId: makeCardId(word.id, 'plural'),
  wordId: word.id,
  skill: 'plural',
  word,
}));

const ALL_CONJUGATION_CARDS: StudyCardItem[] = [];
for (const word of GOETHE_A1_WORDS) {
  if (word.partOfSpeech !== 'verb') continue;
  const table = VERB_CONJUGATIONS[word.id];
  if (!table) continue;
  for (const p of PRONOUNS) {
    const form = table[p.key];
    if (!form) continue;
    ALL_CONJUGATION_CARDS.push({
      cardId: makeCardId(word.id, 'conjugation', p.key),
      wordId: word.id,
      skill: 'conjugation',
      word,
      pronoun: p.key,
      expectedForm: form,
    });
  }
}

export const CARDS_BY_SKILL: Record<CardSkill, StudyCardItem[]> = {
  meaning: ALL_MEANING_CARDS,
  plural: ALL_PLURAL_CARDS,
  conjugation: ALL_CONJUGATION_CARDS,
};

const SKILL_CARD_MAPS: Record<CardSkill, Map<string, StudyCardItem>> = {
  meaning: new Map(ALL_MEANING_CARDS.map((c) => [c.cardId, c])),
  plural: new Map(ALL_PLURAL_CARDS.map((c) => [c.cardId, c])),
  conjugation: new Map(ALL_CONJUGATION_CARDS.map((c) => [c.cardId, c])),
};

export function getCardItem(skill: CardSkill, cardId: string): StudyCardItem | null {
  return SKILL_CARD_MAPS[skill].get(cardId) ?? null;
}

export function getCardsForSkill(
  skill: CardSkill,
  category: string | null,
  unlockedWordIds: Set<string>,
  level?: VocabLevel
): StudyCardItem[] {
  let base = CARDS_BY_SKILL[skill];
  if (level) {
    base = base.filter((item) => item.word.level === level);
  }
  if (skill === 'plural' || skill === 'conjugation') {
    base = base.filter((item) => unlockedWordIds.has(item.wordId));
  }
  if (!category) return base;
  return base.filter((item) => item.word.category === category);
}

export function getBaseWordFromCardId(cardId: string): VocabWord | undefined {
  const baseId = cardId.split('::')[0];
  return WORD_BY_ID.get(baseId);
}

export function normalizeGermanInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[?.!,;:]+$/g, '')
    .replace(/\s+/g, ' ');
}

export interface AnswerCheckResult {
  status: 'correct' | 'almost' | 'wrong';
  message: string;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

function getTypoThreshold(target: string): number {
  if (target.length <= 1) return 0;
  if (target.length <= 4) return 1;
  return 2;
}

export function checkTypingAnswer(item: StudyCardItem, rawInput: string): AnswerCheckResult {
  const typed = normalizeGermanInput(rawInput);
  if (!typed) {
    return { status: 'wrong', message: 'Empty answer' };
  }

  if (item.skill === 'plural') {
    const bare = normalizeGermanInput(item.word.plural ?? '');
    const withDie = `die ${bare}`;
    if (typed === withDie) {
      return { status: 'correct', message: 'Exact match!' };
    }
    if (typed === bare) {
      return { status: 'correct', message: 'Correct! (Plural article is always "die")' };
    }
    return { status: 'wrong', message: `Expected: die ${item.word.plural}` };
  }

  if (item.skill === 'conjugation') {
    const expected = normalizeGermanInput(item.expectedForm ?? '');
    if (typed === expected) {
      return { status: 'correct', message: 'Exact match!' };
    }
    const p = item.pronoun ?? '';
    if (
      typed === `${p} ${expected}` ||
      (p === 'er' && (typed === `sie ${expected}` || typed === `es ${expected}`)) ||
      (p === 'sie' && typed === `sie ${expected}`)
    ) {
      return { status: 'correct', message: 'Exact match!' };
    }
    return { status: 'wrong', message: `Expected: ${item.expectedForm}` };
  }

  // Unified Study writing mode (EN -> DE)
  const bareWord = normalizeGermanInput(item.word.word);
  if (item.word.article) {
    const withArticle = `${item.word.article} ${bareWord}`;
    if (typed === withArticle) {
      return { status: 'correct', message: 'Exact match!' };
    }
    if (typed === bareWord) {
      return {
        status: 'wrong',
        message: `Missing article — expected: ${item.word.article} ${item.word.word}`,
      };
    }
    const parts = typed.split(' ');
    if (parts.length >= 2 && ['der', 'die', 'das'].includes(parts[0])) {
      const typedArticle = parts[0];
      const typedNoun = parts.slice(1).join(' ');
      if (typedArticle !== item.word.article) {
        return {
          status: 'wrong',
          message: `Wrong article — it's ${item.word.article} ${item.word.word}`,
        };
      }
      const dist = levenshteinDistance(typedNoun, bareWord);
      if (dist > 0 && dist <= getTypoThreshold(bareWord)) {
        return {
          status: 'almost',
          message: `Minor typo (${dist} letter${dist === 1 ? '' : 's'}) — ${item.word.article} ${item.word.word}`,
        };
      }
    }
    return { status: 'wrong', message: `Expected: ${item.word.article} ${item.word.word}` };
  }

  if (typed === bareWord) {
    return { status: 'correct', message: 'Exact match!' };
  }
  const variants = item.word.word
    .split('/')
    .map((v) => normalizeGermanInput(v))
    .filter(Boolean);
  if (variants.length > 1 && variants.some((v) => v === typed)) {
    return { status: 'correct', message: `Correct! (${item.word.word})` };
  }
  let bestDist = Infinity;
  for (const v of variants) {
    const d = levenshteinDistance(typed, v);
    if (d < bestDist && d <= getTypoThreshold(v)) {
      bestDist = d;
    }
  }
  if (bestDist > 0 && Number.isFinite(bestDist)) {
    return {
      status: 'almost',
      message: `Minor typo (${bestDist} letter${bestDist === 1 ? '' : 's'}) — ${item.word.word}`,
    };
  }
  return { status: 'wrong', message: `Expected: ${item.word.word}` };
}
