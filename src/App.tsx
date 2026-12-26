import { useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { StudyView } from './components/StudyView';
import { WordBrowserView } from './components/WordBrowserView';
import { SettingsView } from './components/SettingsView';
import { useStudyStore } from './hooks/useStudyStore';
import { setDefaultSpeechRate } from './lib/speech';
import type { AppView, CardSkill, VocabLevel } from './types';

function isExerciseView(view: AppView): view is CardSkill {
  return view === 'meaning' || view === 'plural' || view === 'conjugation';
}

const VIEW_TO_HASH: Record<AppView, string> = {
  dashboard: 'today',
  meaning: 'study',
  plural: 'plurals',
  conjugation: 'verbs',
  words: 'words',
  settings: 'settings',
};

const HASH_TO_VIEW: Record<string, AppView> = {
  today: 'dashboard',
  dashboard: 'dashboard',
  study: 'meaning',
  plurals: 'plural',
  verbs: 'conjugation',
  words: 'words',
  settings: 'settings',
};

function readViewFromHash(): AppView {
  const key = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return HASH_TO_VIEW[key] ?? 'dashboard';
}

export function App() {
  const {
    cardsMap,
    settings,
    stats,
    unlockedWordIds,
    loading,
    submitReview,
    resetCard,
    updateSettings,
    reload,
  } = useStudyStore();

  const [view, setView] = useState<AppView>(() => readViewFromHash());
  const [studyCategory, setStudyCategory] = useState<string | null>(null);
  const [browserCategory, setBrowserCategory] = useState<string>('All');

  useEffect(() => {
    setDefaultSpeechRate(settings.speechRate ?? 0.78);
  }, [settings.speechRate]);

  useEffect(() => {
    const onHashChange = () => {
      setView(readViewFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = useCallback((next: AppView) => {
    const targetHash = `#${VIEW_TO_HASH[next]}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setView(next);
  }, []);

  const startExercise = useCallback(
    (skill: CardSkill, category: string | null = null) => {
      setStudyCategory(category);
      navigateTo(skill);
    },
    [navigateTo]
  );

  const handleNavigate = (next: AppView) => {
    if (isExerciseView(next)) {
      setStudyCategory(null);
    }
    navigateTo(next);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6fb] text-sm font-medium text-[#64748b]">
        Loading your German deck…
      </div>
    );
  }

  const selectedLevel: VocabLevel = settings.selectedLevel ?? 'A1';
  const pluralDueCount = stats.skillStats.find((s) => s.skill === 'plural')?.due ?? 0;
  const verbDueCount = stats.skillStats.find((s) => s.skill === 'conjugation')?.due ?? 0;

  return (
    <div className="min-h-screen bg-[#f4f6fb] text-[#0f172a]">
      <Navbar
        view={view}
        selectedLevel={selectedLevel}
        onSelectLevel={(lvl) => {
          void updateSettings({ selectedLevel: lvl });
        }}
        onNavigate={handleNavigate}
        studyDueCount={stats.dueNowCount}
        pluralDueCount={pluralDueCount}
        verbDueCount={verbDueCount}
        streakDays={stats.streakDays}
      />

      <main className="pb-24 md:pb-12">
        {view === 'dashboard' && (
          <DashboardView
            stats={stats}
            cardsMap={cardsMap}
            selectedLevel={selectedLevel}
            onSelectLevel={(lvl) => {
              void updateSettings({ selectedLevel: lvl });
            }}
            onStartExercise={(skill, cat) => startExercise(skill, cat ?? null)}
            onBrowseWords={(cat) => {
              setBrowserCategory(cat ?? 'All');
              navigateTo('words');
            }}
          />
        )}

        {isExerciseView(view) && (
          <StudyView
            skill={view}
            level={selectedLevel}
            category={studyCategory}
            cardsMap={cardsMap}
            unlockedWordIds={unlockedWordIds}
            settings={settings}
            reviewedTodayCount={stats.reviewedTodayBySkill[view]}
            onSubmitReview={submitReview}
            onToggleAutoSpeak={(next) => {
              void updateSettings({ autoSpeak: next });
            }}
            onGoToExercise={(nextSkill) => startExercise(nextSkill, null)}
            onExit={() => navigateTo('dashboard')}
          />
        )}

        {view === 'words' && (
          <WordBrowserView
            selectedLevel={selectedLevel}
            cardsMap={cardsMap}
            initialCategory={browserCategory}
            onResetCard={resetCard}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={updateSettings}
            onReloadStore={reload}
          />
        )}
      </main>
    </div>
  );
}

export default App;
