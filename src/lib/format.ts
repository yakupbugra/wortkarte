import type { GermanArticle, PartOfSpeech } from '../types';

export interface ArticleTheme {
  label: string;
  text: string;
  bg: string;
  border: string;
  dot: string;
  ring: string;
}

export const ARTICLE_THEMES: Record<'der' | 'die' | 'das' | 'none', ArticleTheme> = {
  der: {
    label: 'Masculine',
    text: 'text-[#1d4ed8]',
    bg: 'bg-[#eff6ff]',
    border: 'border-[#bfdbfe]',
    dot: 'bg-[#2563eb]',
    ring: 'ring-[#bfdbfe]',
  },
  die: {
    label: 'Feminine',
    text: 'text-[#be123c]',
    bg: 'bg-[#fff1f2]',
    border: 'border-[#fecdd3]',
    dot: 'bg-[#e11d48]',
    ring: 'ring-[#fecdd3]',
  },
  das: {
    label: 'Neuter',
    text: 'text-[#047857]',
    bg: 'bg-[#ecfdf5]',
    border: 'border-[#a7f3d0]',
    dot: 'bg-[#059669]',
    ring: 'ring-[#a7f3d0]',
  },
  none: {
    label: '',
    text: 'text-[#57534e]',
    bg: 'bg-[#f5f2eb]',
    border: 'border-[#e7e2d8]',
    dot: 'bg-[#a8a29e]',
    ring: 'ring-[#e7e2d8]',
  },
};

export function getArticleTheme(article: GermanArticle): ArticleTheme {
  if (article === 'der' || article === 'die' || article === 'das') {
    return ARTICLE_THEMES[article];
  }
  return ARTICLE_THEMES.none;
}

export const POS_LABELS: Record<PartOfSpeech, string> = {
  noun: 'Noun',
  verb: 'Verb',
  adjective: 'Adjective',
  adverb: 'Adverb',
  preposition: 'Preposition',
  pronoun: 'Pronoun',
  conjunction: 'Conjunction',
  number: 'Number',
  phrase: 'Phrase',
  other: 'Other',
};

export function formatIntervalShort(from: Date, to: Date): string {
  const diffMs = to.getTime() - from.getTime();
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1) return '<1m';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.round(diffMs / 86400000);
  if (diffDays < 30) return `${diffDays}d`;
  const diffMonths = Math.round(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo`;
  const years = (diffDays / 365).toFixed(1).replace(/\.0$/, '');
  return `${years}y`;
}

export function formatRemainingTime(from: Date, to: Date): string {
  const diffMs = to.getTime() - from.getTime();
  if (diffMs <= 0) return 'Due now';
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 1) return '<1m';
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  return `${minutes}m`;
}

export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfToday(): Date {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
