import { GOETHE_A1_WORDS, WORD_BY_ID } from '../data/goetheA1';
import {
  PRONOUNS,
  VERB_CONJUGATIONS,
  type PronounKey,
} from '../data/verbConjugations';
import type { CardSkill, VocabLevel, VocabWord } from '../types';

export interface StudyCardItem {
  cardId: string; // StoredCard.wordId in IndexedDB — meaning & typing SHARE word.id!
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
    label: 'DE → EN',
    shortLabel: 'Flashcard',
    badgeClass: 'bg-[#f5f2eb] text-[#57534e]',
    description: 'German to English recognition flashcards',
  },
  typing: {
    label: 'EN → DE',
    shortLabel: 'Typing',
    badgeClass: 'bg-[#eff6ff] text-[#1d4ed8]',
    description: 'Write the German word (also updates DE → EN)',
  },
  plural: {
    label: 'Plurals',
    shortLabel: 'Plural',
    badgeClass: 'bg-[#fff1f2] text-[#be123c]',
    description: 'Unlocked after Good / Already Know in DE → EN or EN → DE',
  },
  conjugation: {
    label: 'Verbs',
    shortLabel: 'Präsens',
    badgeClass: 'bg-[#ecfdf5] text-[#047857]',
    description: 'Unlocked after Good / Already Know in DE → EN or EN → DE',
  },
};

export function makeCardId(wordId: string, skill: CardSkill, pronoun?: PronounKey): string {
  // meaning uses bare word.id for backward compat; typing has its own cardId so DE→EN does not mark EN→DE as known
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

const ALL_TYPING_CARDS: StudyCardItem[] = GOETHE_A1_WORDS.map((word) => ({
  cardId: makeCardId(word.id, 'typing'),
  wordId: word.id,
  skill: 'typing',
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
  typing: ALL_TYPING_CARDS,
  plural: ALL_PLURAL_CARDS,
  conjugation: ALL_CONJUGATION_CARDS,
};

const SKILL_CARD_MAPS: Record<CardSkill, Map<string, StudyCardItem>> = {
  meaning: new Map(ALL_MEANING_CARDS.map((c) => [c.cardId, c])),
  typing: new Map(ALL_TYPING_CARDS.map((c) => [c.cardId, c])),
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
  // Plurals and Verb conjugations only unlock once rated Good or Already Know in DE→EN or EN→DE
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

  // EN -> DE typing
  const bareWord = normalizeGermanInput(item.word.word);
  if (item.word.article) {
    const withArticle = `${item.word.article} ${bareWord}`;
    if (typed === withArticle) {
      return { status: 'correct', message: 'Exact match!' };
    }
    if (typed === bareWord) {
      return {
        status: 'almost',
        message: `Word is right — don't forget the article: ${item.word.article} ${item.word.word}`,
      };
    }
    const parts = typed.split(' ');
    if (parts.length === 2 && ['der', 'die', 'das'].includes(parts[0]) && parts[1] === bareWord) {
      return {
        status: 'wrong',
        message: `Wrong article — it's ${item.word.article} ${item.word.word}`,
      };
    }
    return { status: 'wrong', message: `Expected: ${item.word.article} ${item.word.word}` };
  }

  if (typed === bareWord) {
    return { status: 'correct', message: 'Exact match!' };
  }
  const variants = item.word.word.split('/').map((v) => normalizeGermanInput(v));
  if (variants.length > 1 && variants.some((v) => v && v === typed)) {
    return { status: 'correct', message: `Correct! (${item.word.word})` };
  }
  return { status: 'wrong', message: `Expected: ${item.word.word}` };
}
