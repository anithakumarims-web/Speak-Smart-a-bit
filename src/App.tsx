import React from 'react';
import { AssessmentsView } from './components/AssessmentsView.tsx';
import { ExamEngine } from './components/ExamEngine.tsx';
import { HomeView } from './components/HomeView.tsx';
import { JoinCodeModal, type HydratedBankPayload } from './components/JoinCodeModal.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { ResultsAnalyticsView } from './components/ResultsAnalyticsView.tsx';
import { TeacherConsoleView } from './components/TeacherConsoleView.tsx';
import { TopBar, type AppView } from './components/TopBar.tsx';
import { ESSAY_PROMPTS, MCQ_QUESTIONS, READING_PASSAGES } from './data/questions.ts';
import type {
  AssessmentTest,
  DailyRiddle,
  EssayPrompt,
  LocalProfile,
  McqQuestion,
  ReadingPassage,
  SubmissionRecord,
} from './types.ts';
import {
  buildPortableTestBundle,
  extractJoinCodeFromSearch,
  extractShareTokenFromSearch,
  type PortableTestBundle,
} from './utils/shareLink.ts';
import {
  loadLocalProfile,
  registerDailyActivity,
  saveLocalProfile,
} from './utils/storage.ts';

export default function App() {
  const [activeView, setActiveView] = React.useState<AppView>('home');
  const [tests, setTests] = React.useState<AssessmentTest[]>([]);
  const [dailyRiddle, setDailyRiddle] = React.useState<DailyRiddle | null>(null);
  const [dailyDateKey, setDailyDateKey] = React.useState('');
  const [tomorrowTeaser, setTomorrowTeaser] = React.useState('');
  const [dailyTest, setDailyTest] = React.useState<AssessmentTest | null>(null);

  const [profile, setProfile] = React.useState<LocalProfile>(() => loadLocalProfile());

  // Join modal state
  const [joinOpen, setJoinOpen] = React.useState(false);
  const [joinInitialCode, setJoinInitialCode] = React.useState('');
  const [joinShareToken, setJoinShareToken] = React.useState('');
  const [preselectedTest, setPreselectedTest] = React.useState<AssessmentTest | null>(null);

  // Active exam & results state
  const [activeTest, setActiveTest] = React.useState<AssessmentTest | null>(null);
  const [activePortableBundle, setActivePortableBundle] = React.useState<PortableTestBundle | null>(null);
  const [activeStudentInfo, setActiveStudentInfo] = React.useState<{
    studentName: string;
    rollNumber: string;
    department: string;
    studentEmail: string;
    instantFeedback: boolean;
  } | null>(null);

  const [latestSubmission, setLatestSubmission] = React.useState<SubmissionRecord | null>(null);
  const [latestCohortAverages, setLatestCohortAverages] = React.useState<Record<string, number>>({});

  const [bankQuestions, setBankQuestions] = React.useState<McqQuestion[]>(MCQ_QUESTIONS);
  const [bankPassages, setBankPassages] = React.useState<ReadingPassage[]>(READING_PASSAGES);
  const [bankEssays, setBankEssays] = React.useState<EssayPrompt[]>(ESSAY_PROMPTS);
  const [customQuestionIds, setCustomQuestionIds] = React.useState<string[]>([]);

  const questionMap = React.useMemo(
    () => Object.fromEntries(bankQuestions.map((q) => [q.id, q])) as Record<string, McqQuestion>,
    [bankQuestions]
  );
  const passageMap = React.useMemo(
    () => Object.fromEntries(bankPassages.map((p) => [p.id, p])) as Record<string, ReadingPassage>,
    [bankPassages]
  );
  const essayMap = React.useMemo(
    () => Object.fromEntries(bankEssays.map((e) => [e.id, e])) as Record<string, EssayPrompt>,
    [bankEssays]
  );

  const loadQuestions = React.useCallback(async () => {
    try {
      const res = await fetch('/api/questions');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.questions)) setBankQuestions(data.questions);
        if (Array.isArray(data.passages)) setBankPassages(data.passages);
        if (Array.isArray(data.essays)) setBankEssays(data.essays);
        if (Array.isArray(data.customQuestionIds)) setCustomQuestionIds(data.customQuestionIds);
      }
    } catch {
      // Keep bundled defaults if offline
    }
  }, []);

  const loadTests = React.useCallback(async () => {
    try {
      const res = await fetch('/api/tests');
      if (res.ok) {
        const data = await res.json();
        setTests(data.tests || []);
      }
    } catch {
      // Keep existing state if server is briefly unavailable
    }
  }, []);

  const loadDaily = React.useCallback(async () => {
    try {
      const res = await fetch('/api/daily-challenge');
      if (res.ok) {
        const data = await res.json();
        setDailyRiddle(data.riddle || null);
        setDailyDateKey(data.dateKey || '');
        setTomorrowTeaser(data.tomorrowTeaser || '');
        setDailyTest(data.dailyTest || null);
      }
    } catch {
      // Ignore
    }
  }, []);

  React.useEffect(() => {
    loadTests();
    loadDaily();
    loadQuestions();

    // Auto-open join modal if student arrived via shared URL (?code=XXXXXX&d=...)
    const sharedCode = extractJoinCodeFromSearch(window.location.search);
    const sharedToken = extractShareTokenFromSearch(window.location.search);
    if (sharedCode) {
      setJoinInitialCode(sharedCode);
      setJoinShareToken(sharedToken);
      setPreselectedTest(null);
      setJoinOpen(true);
    }
  }, [loadTests, loadDaily, loadQuestions]);

  const handleOpenJoinWithCode = () => {
    setPreselectedTest(null);
    setJoinInitialCode('');
    setJoinShareToken('');
    setJoinOpen(true);
  };

  const handleAttendTest = (test: AssessmentTest) => {
    setPreselectedTest(test);
    setJoinInitialCode(test.code);
    setJoinShareToken('');
    setJoinOpen(true);
  };

  const mergeHydratedBank = React.useCallback((payload?: HydratedBankPayload) => {
    if (!payload) return;
    if (Array.isArray(payload.questions) && payload.questions.length > 0) {
      setBankQuestions((prev) => {
        const map = new Map(prev.map((q) => [q.id, q]));
        for (const q of payload.questions!) map.set(q.id, q);
        return Array.from(map.values());
      });
    }
    if (Array.isArray(payload.passages) && payload.passages.length > 0) {
      setBankPassages((prev) => {
        const map = new Map(prev.map((p) => [p.id, p]));
        for (const p of payload.passages!) map.set(p.id, p);
        return Array.from(map.values());
      });
    }
    if (Array.isArray(payload.essays) && payload.essays.length > 0) {
      setBankEssays((prev) => {
        const map = new Map(prev.map((e) => [e.id, e]));
        for (const e of payload.essays!) map.set(e.id, e);
        return Array.from(map.values());
      });
    }
    if (Array.isArray(payload.customQuestionIds) && payload.customQuestionIds.length > 0) {
      setCustomQuestionIds((prev) =>
        Array.from(new Set([...payload.customQuestionIds!, ...prev]))
      );
    }
  }, []);

  const handleStartExam = (
    test: AssessmentTest,
    studentInfo: {
      studentName: string;
      rollNumber: string;
      department: string;
      studentEmail: string;
      instantFeedback: boolean;
    },
    hydratedPayload?: HydratedBankPayload
  ) => {
    mergeHydratedBank(hydratedPayload);

    const mergedQuestionMap = { ...questionMap };
    for (const q of hydratedPayload?.questions || []) mergedQuestionMap[q.id] = q;
    const mergedPassageMap = { ...passageMap };
    for (const p of hydratedPayload?.passages || []) mergedPassageMap[p.id] = p;
    const mergedEssayMap = { ...essayMap };
    for (const e of hydratedPayload?.essays || []) mergedEssayMap[e.id] = e;
    const mergedCustomIds = Array.from(
      new Set([...(hydratedPayload?.customQuestionIds || []), ...customQuestionIds])
    );

    const nextProfile: LocalProfile = {
      ...profile,
      studentName: studentInfo.studentName,
      rollNumber: studentInfo.rollNumber,
      department: studentInfo.department,
      studentEmail: studentInfo.studentEmail,
    };
    setProfile(nextProfile);
    saveLocalProfile(nextProfile);

    setJoinOpen(false);
    setActiveTest(test);
    setActivePortableBundle(
      buildPortableTestBundle(test, {
        questionMap: mergedQuestionMap,
        passageMap: mergedPassageMap,
        essayMap: mergedEssayMap,
        customQuestionIds: mergedCustomIds,
      })
    );
    setActiveStudentInfo(studentInfo);
    setActiveView('exam');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitted = (
    submission: SubmissionRecord,
    cohortAverages: Record<string, number>
  ) => {
    const updatedProfile = registerDailyActivity(profile, submission.xpEarned, {
      completedTest: true,
    });
    setProfile(updatedProfile);
    setLatestSubmission(submission);
    setLatestCohortAverages(cohortAverages);
    setActiveView('results');
    loadTests();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSolveRiddle = (dateKey: string, isCorrect: boolean) => {
    if (profile.solvedRiddleDates.includes(dateKey)) return;
    const updated = registerDailyActivity(profile, isCorrect ? 15 : 8, {
      solvedRiddleDate: dateKey,
    });
    setProfile(updated);
  };

  const handleToggleSound = () => {
    const next = { ...profile, soundEnabled: !profile.soundEnabled };
    setProfile(next);
    saveLocalProfile(next);
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'teacher' || view === 'assessments' || view === 'home') {
      loadTests();
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FD] text-[#1E1138]">
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenJoinModal={handleOpenJoinWithCode}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomeView
            tests={tests}
            dailyRiddle={dailyRiddle}
            dailyDateKey={dailyDateKey}
            tomorrowTeaser={tomorrowTeaser}
            dailyTest={dailyTest}
            profile={profile}
            initialShareToken={joinShareToken}
            onStartTest={handleAttendTest}
            onStartExamDirect={handleStartExam}
            onOpenJoinModal={handleOpenJoinWithCode}
            onViewAssessments={() => handleNavigate('assessments')}
            onViewLeaderboard={() => handleNavigate('leaderboard')}
            onSolveRiddle={handleSolveRiddle}
          />
        )}

        {activeView === 'assessments' && (
          <AssessmentsView
            tests={tests}
            questionMap={questionMap}
            passageMap={passageMap}
            essayMap={essayMap}
            customQuestionIds={customQuestionIds}
            onAttendTest={handleAttendTest}
            onOpenJoinModal={handleOpenJoinWithCode}
          />
        )}

        {activeView === 'leaderboard' && (
          <LeaderboardView
            tests={tests}
            onStartDaily={() => {
              if (dailyTest) handleAttendTest(dailyTest);
              else handleOpenJoinWithCode();
            }}
          />
        )}

        {activeView === 'teacher' && (
          <TeacherConsoleView
            tests={tests}
            questions={bankQuestions}
            passages={bankPassages}
            essays={bankEssays}
            customQuestionIds={customQuestionIds}
            questionMap={questionMap}
            passageMap={passageMap}
            essayMap={essayMap}
            onTestsChanged={loadTests}
            onBankChanged={loadQuestions}
          />
        )}

        {activeView === 'exam' && activeTest && activeStudentInfo && (
          <ExamEngine
            test={activeTest}
            portableBundle={activePortableBundle}
            studentInfo={activeStudentInfo}
            soundEnabled={profile.soundEnabled}
            questionMap={questionMap}
            passageMap={passageMap}
            essayMap={essayMap}
            onToggleSound={handleToggleSound}
            onExit={() => handleNavigate('assessments')}
            onSubmitted={handleSubmitted}
          />
        )}

        {activeView === 'results' && latestSubmission && (
          <ResultsAnalyticsView
            submission={latestSubmission}
            cohortAverages={latestCohortAverages}
            soundEnabled={profile.soundEnabled}
            questionMap={questionMap}
            essayMap={essayMap}
            onViewLeaderboard={() => handleNavigate('leaderboard')}
            onBackHome={() => handleNavigate('home')}
            onRetakeSameTest={() => {
              const target =
                tests.find((t) => t.id === latestSubmission.testId) || activeTest;
              if (target) handleAttendTest(target);
              else handleNavigate('assessments');
            }}
          />
        )}
      </main>

      {activeView !== 'exam' && (
        <footer className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-10 pb-8 pt-4">
          <div className="border-t border-[#E6DCF5] pt-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#594B75]">
            <span className="font-display text-sm font-bold text-[#1E1138]">
              Verbal Ability
            </span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <button type="button" onClick={() => handleNavigate('assessments')} className="hover:text-[#5B21B6]">
                Assessments
              </button>
              <button type="button" onClick={() => handleNavigate('leaderboard')} className="hover:text-[#5B21B6]">
                Leaderboard
              </button>
              <button type="button" onClick={() => handleNavigate('teacher')} className="hover:text-[#5B21B6]">
                Teacher Console
              </button>
            </div>
          </div>
        </footer>
      )}

      <JoinCodeModal
        open={joinOpen}
        initialCode={joinInitialCode}
        initialShareToken={joinShareToken}
        preselectedTest={preselectedTest}
        availableTests={tests}
        profile={profile}
        onClose={() => setJoinOpen(false)}
        onTestHydrated={(payload) => {
          mergeHydratedBank(payload);
          loadTests();
          loadQuestions();
        }}
        onStartExam={handleStartExam}
      />
    </div>
  );
}
