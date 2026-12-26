let cachedGermanVoice: SpeechSynthesisVoice | null = null;
let cachedEnglishVoice: SpeechSynthesisVoice | null = null;
let defaultSpeechRate = 0.78;

export function setDefaultSpeechRate(rate: number): void {
  if (Number.isFinite(rate) && rate >= 0.5 && rate <= 1.25) {
    defaultSpeechRate = rate;
  }
}

export function getDefaultSpeechRate(): number {
  return defaultSpeechRate;
}

function pickGermanVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // Prefer natural/local de-DE voices
  const preferred =
    voices.find((v) => v.lang === 'de-DE' && /anna|petra|markus|google|siri|helena/i.test(v.name)) ||
    voices.find((v) => v.lang === 'de-DE') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('de')) ||
    null;

  cachedGermanVoice = preferred;
  return preferred;
}

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferred =
    voices.find((v) => v.lang === 'en-US' && /samantha|alex|daniel|google|siri|karen/i.test(v.name)) ||
    voices.find((v) => v.lang === 'en-US') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    null;

  cachedEnglishVoice = preferred;
  return preferred;
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakGerman(text: string, rate?: number): void {
  if (!isSpeechSupported() || !text.trim()) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'de-DE';
    utterance.rate = rate ?? defaultSpeechRate;
    utterance.pitch = 1;

    const voice = cachedGermanVoice || pickGermanVoice();
    if (voice) {
      utterance.voice = voice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors in restricted environments
  }
}

export function speakEnglish(text: string, rate?: number): void {
  const cleaned = text.replace(/\s*\/\s*/g, ', ').trim();
  if (!isSpeechSupported() || !cleaned) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'en-US';
    utterance.rate = rate ?? Math.max(0.9, defaultSpeechRate);
    utterance.pitch = 1;

    const voice = cachedEnglishVoice || pickEnglishVoice();
    if (voice) {
      utterance.voice = voice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors in restricted environments
  }
}

export function formatWordForSpeech(article: string | null, word: string): string {
  return article ? `${article} ${word}` : word;
}

export function stopGermanSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore errors in restricted environments
  }
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedGermanVoice = null;
    cachedEnglishVoice = null;
    pickGermanVoice();
    pickEnglishVoice();
  };
}
