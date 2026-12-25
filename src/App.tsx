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
  return view === 'meaning' || view === 'typing' || view === 'plural' || view === 'conjugation';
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

  const [view, setView] = useState<AppView>('dashboard');
  const [studyCategory, setStudyCategory] = useState<string | null>(null);
  const [browserCategory, setBrowserCategory] = useState<string>('All');

  useEffect(() => {
    setDefaultSpeechRate(settings.speechRate ?? 0.78);
  }, [settings.speechRate]);

  const startExercise = useCallback((skill: CardSkill, category: string | null = null) => {
    setStudyCategory(category);
    setView(skill);
  }, []);

  const handleNavigate = (next: AppView) => {
    if (isExerciseView(next)) {
      setStudyCategory(null);
    }
    setView(next);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f4] text-sm text-[#656159]">
        Loading your German deck…
      </div>
    );
  }

  const selectedLevel: VocabLevel = settings.selectedLevel ?? 'A1';
  const typingDueCount = stats.skillStats.find((s) => s.skill === 'typing')?.due ?? 0;
  const pluralDueCount = stats.skillStats.find((s) => s.skill === 'plural')?.due ?? 0;
  const verbDueCount = stats.skillStats.find((s) => s.skill === 'conjugation')?.due ?? 0;

  return (
    <div className="min-h-screen bg-[#faf8f4] text-[#1c1b18]">
      <Navbar
        view={view}
        onNavigate={handleNavigate}
        meaningDueCount={stats.dueNowCount}
        typingDueCount={typingDueCount}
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
              setView('words');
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
            reviewedTodayCount={stats.reviewedTodayCount}
            onSubmitReview={submitReview}
            onToggleAutoSpeak={(next) => {
              void updateSettings({ autoSpeak: next });
            }}
            onGoToExercise={(nextSkill) => startExercise(nextSkill, null)}
            onExit={() => setView('dashboard')}
          />
        )}

        {view === 'words' && (
          <WordBrowserView
            cardsMap={cardsMap}
            requestRetention={settings.requestRetention}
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
