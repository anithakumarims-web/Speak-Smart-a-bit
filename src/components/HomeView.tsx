import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type {
  AssessmentTest,
  DailyRiddle,
  LocalProfile,
} from '../types.ts';
import type { HydratedBankPayload } from './JoinCodeModal.tsx';
import { fireCelebration, playChime } from '../utils/rewards.ts';
import { decodePortableTestBundle } from '../utils/shareLink.ts';
import { getMasteryRank } from '../utils/storage.ts';

interface HomeViewProps {
  tests: AssessmentTest[];
  dailyRiddle: DailyRiddle | null;
  dailyDateKey: string;
  tomorrowTeaser: string;
  dailyTest: AssessmentTest | null;
  profile: LocalProfile;
  initialShareToken?: string;
  onStartTest: (test: AssessmentTest) => void;
  onStartExamDirect: (
    test: AssessmentTest,
    studentInfo: {
      studentName: string;
      rollNumber: string;
      department: string;
      studentEmail: string;
      instantFeedback: boolean;
    },
    hydratedPayload?: HydratedBankPayload
  ) => void;
  onOpenJoinModal: () => void;
  onViewAssessments: () => void;
  onViewLeaderboard: () => void;
  onSolveRiddle: (dateKey: string, isCorrect: boolean) => void;
}

const DEPARTMENT_SUGGESTIONS = [
  'CSE',
  'IT',
  'ECE',
  'EEE',
  'MECH',
  'CIVIL',
  'AI & DS',
  'CSBS',
  'Bio-Tech',
  'MBA',
  'Science & Humanities',
];

const HERO_ARTIFACT_URL = '/src/assets/images/va_purple_hero_study_1797701368376.jpg';
const READING_ARTIFACT_URL = '/src/assets/images/va_purple_reading_desk_1797701370408.jpg';
const MASTERY_SEAL_URL = '/src/assets/images/va_purple_mastery_seal_1797701370981.jpg';

export function HomeView({
  tests,
  dailyRiddle,
  dailyDateKey,
  tomorrowTeaser,
  dailyTest,
  profile,
  initialShareToken = '',
  onStartTest,
  onStartExamDirect,
  onOpenJoinModal,
  onViewAssessments,
  onViewLeaderboard,
  onSolveRiddle,
}: HomeViewProps) {
  const [selectedRiddleOpt, setSelectedRiddleOpt] = React.useState<number | null>(null);
  const alreadySolved = profile.solvedRiddleDates.includes(dailyDateKey);
  const [revealed, setRevealed] = React.useState(alreadySolved);

  // Front-page quick-start form state
  const [studentName, setStudentName] = React.useState(profile.studentName);
  const [vhNumber, setVhNumber] = React.useState(profile.rollNumber);
  const [department, setDepartment] = React.useState(profile.department || '');
  const [testCode, setTestCode] = React.useState('');
  const [startingTest, setStartingTest] = React.useState(false);
  const [startError, setStartError] = React.useState('');

  React.useEffect(() => {
    setRevealed(alreadySolved);
  }, [alreadySolved, dailyDateKey]);

  React.useEffect(() => {
    setStudentName(profile.studentName);
    setVhNumber(profile.rollNumber);
    setDepartment(profile.department || '');
  }, [profile.studentName, profile.rollNumber, profile.department]);

  const quickCodes = React.useMemo(() => {
    const list = tests.map((t) => t.code.toUpperCase());
    if (list.length === 0) return ['SPR101', 'BAS204', 'MOD510', 'ADV809'];
    return Array.from(new Set(list)).slice(0, 5);
  }, [tests]);

  const handleQuickStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setStartError('');

    const cleanName = studentName.trim();
    const cleanVh = vhNumber.trim().toUpperCase();
    const cleanDept = department.trim();
    const cleanCode = testCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');

    if (cleanName.length < 2) {
      setStartError('Please enter your full name.');
      return;
    }
    if (cleanVh.length < 2) {
      setStartError('Please enter your VH Number (e.g. VH12345).');
      return;
    }
    if (cleanDept.length < 2) {
      setStartError('Please enter or select your department.');
      return;
    }
    if (cleanCode.length < 3) {
      setStartError('Please enter the test code (e.g. SPR101).');
      return;
    }

    setStartingTest(true);
    const localMatch = tests.find((t) => t.code.toUpperCase() === cleanCode);
    const studentInfoBase = {
      studentName: cleanName,
      rollNumber: cleanVh,
      department: cleanDept,
      studentEmail: profile.studentEmail || '',
    };

    const launch = (target: AssessmentTest, payload?: HydratedBankPayload) => {
      onStartExamDirect(
        target,
        {
          ...studentInfoBase,
          instantFeedback: Boolean(target.isDailyChallenge || target.difficulty === 'Basic'),
        },
        payload
      );
    };

    const bundle = initialShareToken ? decodePortableTestBundle(initialShareToken) : null;

    try {
      const res = await fetch(`/api/tests/by-code/${encodeURIComponent(cleanCode)}`);
      const data = await res.json();
      if (res.ok && data.test) {
        launch(data.test);
        return;
      }

      if (res.status === 404 && bundle && bundle.test.code.trim().toUpperCase() === cleanCode) {
        try {
          const hydrateRes = await fetch('/api/tests/hydrate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bundle),
          });
          const hydrateData = await hydrateRes.json();
          if (hydrateRes.ok && hydrateData.test) {
            launch(hydrateData.test, {
              questions: hydrateData.questions,
              passages: hydrateData.passages,
              essays: hydrateData.essays,
              customQuestionIds: hydrateData.customQuestionIds,
            });
            return;
          }
        } catch {
          // Fall through to local bundle launch
        }
        launch(bundle.test, {
          questions: bundle.customQuestions,
          passages: bundle.customPassages,
          essays: bundle.customEssays,
        });
        return;
      }

      if (localMatch) {
        launch(localMatch);
        return;
      }

      setStartError(
        data.error ||
          `No test found with code "${cleanCode}". Double-check the code or open the Direct Student Link from your instructor.`
      );
    } catch {
      if (bundle && bundle.test.code.trim().toUpperCase() === cleanCode) {
        launch(bundle.test, {
          questions: bundle.customQuestions,
          passages: bundle.customPassages,
          essays: bundle.customEssays,
        });
        return;
      }
      if (localMatch) {
        launch(localMatch);
        return;
      }
      setStartError('Unable to reach the server. Please try again.');
    } finally {
      setStartingTest(false);
    }
  };

  const rank = getMasteryRank(profile.totalXp);

  const handleRiddlePick = (idx: number) => {
    if (!dailyRiddle || revealed) return;
    setSelectedRiddleOpt(idx);
    setRevealed(true);
    const correct = idx === dailyRiddle.correctIndex;
    onSolveRiddle(dailyDateKey, correct);
    if (correct) {
      playChime('combo', profile.soundEnabled);
      fireCelebration('combo');
    } else {
      playChime('gentle', profile.soundEnabled);
    }
  };

  const trackTests = [
    tests.find((t) => t.difficulty === 'Basic'),
    tests.find((t) => t.difficulty === 'Moderate'),
    tests.find((t) => t.difficulty === 'Advanced'),
  ].filter(Boolean) as AssessmentTest[];

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-8 space-y-10 pb-14">
      {/* Split Editorial Hero with Student Quick-Start Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center py-1">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#5B21B6] mb-3">
            Verbal Ability Studio
          </p>
          <h1
            className="font-display text-4xl sm:text-[3.35rem] leading-[1.06] font-semibold tracking-[-0.025em] text-[#1E1138] mb-5"
            style={{ textWrap: 'balance' }}
          >
            Speak with clarity, write with conviction.
          </h1>
          <p className="text-[1rem] text-[#594B75] leading-[1.68] max-w-[58ch] mb-6">
            Enter your details and test code on the right to begin immediately, or explore timed assessments across parts of speech, tenses, verbs, voices, sentence correction, speech, reading comprehension, and essay writing.
          </p>

          <div className="flex flex-wrap items-center gap-3 mb-5">
            <button
              type="button"
              onClick={() => (dailyTest ? onStartTest(dailyTest) : onViewAssessments())}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#1E1138] bg-white border border-[#E6DCF5] hover:bg-[#F3EEFB] rounded-lg transition-colors whitespace-nowrap"
            >
              Start Daily Sprint
              <ArrowRight className="w-4 h-4 text-[#5B21B6]" />
            </button>
            <button
              type="button"
              onClick={onViewAssessments}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#5B21B6] hover:underline whitespace-nowrap"
            >
              Browse all assessments →
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#594B75] mb-6">
            <span>Basic, Moderate &amp; Advanced</span>
            <span aria-hidden="true">·</span>
            <span>Per-section timers</span>
            <span aria-hidden="true">·</span>
            <span>Instant appreciation &amp; analytics</span>
          </div>

          <div className="hidden sm:block rounded-xl overflow-hidden border border-[#E6DCF5] bg-[#ECE5F7] h-[148px] max-w-[560px]">
            <img
              src={HERO_ARTIFACT_URL}
              alt="Matte deep royal purple fountain pen with brushed silver nib resting on a crisp white linen notebook beside white cotton cue cards and a lavender glass seal on alabaster marble"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="lg:col-span-5 flex">
          <form
            onSubmit={handleQuickStart}
            className="w-full bg-white border border-[#E6DCF5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-sm"
            aria-labelledby="quick-start-heading"
          >
            <div className="space-y-4">
              <div>
                <p className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[#5B21B6] font-bold">
                  Student Check-In
                </p>
                <h2
                  id="quick-start-heading"
                  className="font-display text-2xl sm:text-[1.7rem] font-semibold text-[#1E1138] leading-tight mt-1"
                >
                  Enter details to start test
                </h2>
              </div>

              <div>
                <label htmlFor="home-student-name" className="block text-xs font-semibold text-[#1E1138] mb-1.5">
                  Student Name <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="home-student-name"
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Kavya Nair"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="home-vh-number" className="block text-xs font-semibold text-[#1E1138] mb-1.5">
                    VH Number <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="home-vh-number"
                    type="text"
                    required
                    value={vhNumber}
                    onChange={(e) => setVhNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. VH12345"
                    className="w-full px-3.5 py-2.5 font-mono text-sm uppercase rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:font-sans placeholder:normal-case placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                  />
                </div>
                <div>
                  <label htmlFor="home-department" className="block text-xs font-semibold text-[#1E1138] mb-1.5">
                    Department <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    id="home-department"
                    type="text"
                    list="home-dept-options"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. CSE, ECE, IT"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                  />
                  <datalist id="home-dept-options">
                    {DEPARTMENT_SUGGESTIONS.map((dept) => (
                      <option key={dept} value={dept} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label htmlFor="home-test-code" className="block text-xs font-semibold text-[#1E1138] mb-1.5">
                  Test Code <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="home-test-code"
                  type="text"
                  required
                  value={testCode}
                  onChange={(e) =>
                    setTestCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12))
                  }
                  placeholder="e.g. SPR101"
                  className="w-full px-3.5 py-2.5 font-mono text-base font-semibold tracking-wider uppercase rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#5B21B6] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                />
                <p className="mt-2 text-xs text-[#72648E]">
                  Quick codes:{' '}
                  {quickCodes.map((sample, idx) => (
                    <React.Fragment key={sample}>
                      {idx > 0 && ' · '}
                      <button
                        type="button"
                        onClick={() => {
                          setTestCode(sample);
                          setStartError('');
                        }}
                        className="font-mono font-semibold text-[#5B21B6] hover:underline"
                      >
                        {sample}
                      </button>
                    </React.Fragment>
                  ))}
                </p>
              </div>

              {startError && (
                <p
                  className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FCA5A5] rounded-lg px-3.5 py-2.5"
                  role="alert"
                >
                  {startError}
                </p>
              )}
            </div>

            <div className="pt-5 space-y-2.5">
              <button
                type="submit"
                disabled={startingTest}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors disabled:opacity-60"
              >
                {startingTest ? 'Finding test...' : 'Start Test'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenJoinModal}
                className="w-full text-center text-xs font-medium text-[#594B75] hover:text-[#5B21B6] transition-colors"
              >
                Need exam mode toggle or optional Mail ID? Open full check-in
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Hairline-Separated 4-Column Progress Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6DCF5] rounded-xl px-5 py-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-[#594B75] mb-1.5">
            <span>Daily Streak</span>
            <Flame className="w-4 h-4 text-[#7E22CE]" />
          </div>
          <p className="font-display text-[2rem] font-semibold text-[#1E1138] leading-tight tabular-nums">
            {profile.streakDays} {profile.streakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="text-xs text-[#594B75] mt-1">
            {profile.streakDays > 0 ? 'Momentum active' : 'Solve today’s spark to begin'}
          </p>
        </div>

        <div className="bg-white border border-[#E6DCF5] rounded-xl px-5 py-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-[#594B75] mb-1.5">
            <span>Mastery XP</span>
            <Sparkles className="w-4 h-4 text-[#5B21B6]" />
          </div>
          <p className="font-display text-[2rem] font-semibold text-[#1E1138] leading-tight tabular-nums">
            {profile.totalXp}
          </p>
          <div className="h-1.5 bg-[#F3EEFB] rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-[#5B21B6] rounded-full transition-all duration-300"
              style={{ width: `${Math.max(5, rank.progress)}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-[#E6DCF5] rounded-xl px-5 py-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-[#594B75] mb-1.5">
            <span>Current Title</span>
            <Award className="w-4 h-4 text-[#7E22CE]" />
          </div>
          <p className="font-display text-[1.75rem] font-semibold text-[#1E1138] leading-tight truncate">
            {rank.label}
          </p>
          <p className="text-xs text-[#594B75] mt-1 tabular-nums">
            Next tier at {rank.nextXp} XP
          </p>
        </div>

        <button
          type="button"
          onClick={onViewLeaderboard}
          className="text-left bg-white border border-[#E6DCF5] hover:border-[#5B21B6] rounded-xl px-5 py-4 flex flex-col justify-between transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#594B75] mb-1.5">
            <span>Tests Completed</span>
            <Trophy className="w-4 h-4 text-[#5B21B6]" />
          </div>
          <p className="font-display text-[2rem] font-semibold text-[#1E1138] leading-tight tabular-nums">
            {profile.testsCompleted}
          </p>
          <p className="text-xs text-[#5B21B6] font-semibold mt-1">
            Open leaderboard →
          </p>
        </button>
      </section>

      {/* Main Study Studio: Daily Spark + Difficulty Tracks */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {dailyRiddle && (
          <div className="lg:col-span-5 bg-white border border-[#E6DCF5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#5B21B6]">
                  Daily Spark · {dailyRiddle.category}
                </span>
                <span className="font-mono font-semibold text-[#7E22CE]">
                  {revealed ? 'Solved' : '+15 XP'}
                </span>
              </div>
              <h2 className="font-display text-[1.5rem] font-semibold leading-snug mt-2 mb-4 text-[#1E1138]">
                {dailyRiddle.teaser}
              </h2>

              <div className="bg-[#F3EEFB] border border-[#E6DCF5] px-4 py-3.5 rounded-xl text-[0.95rem] font-medium text-[#1E1138] mb-4 leading-relaxed">
                {dailyRiddle.sentence}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
                {dailyRiddle.options.map((opt, idx) => {
                  const isCorrect = idx === dailyRiddle.correctIndex;
                  const isPicked = idx === selectedRiddleOpt;
                  let cls =
                    'bg-[#FAF8FD] border-[#E6DCF5] text-[#1E1138] hover:border-[#5B21B6] hover:bg-[#EFE8FA]';
                  if (revealed) {
                    if (isCorrect) {
                      cls = 'bg-[#ECFDF5] border-[#059669] text-[#065F46]';
                    } else if (isPicked && !isCorrect) {
                      cls = 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]';
                    } else {
                      cls = 'bg-[#FAF8FD] border-[#E4DAF4] text-[#72648E]';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={revealed}
                      onClick={() => handleRiddlePick(idx)}
                      className={`rounded-lg border px-3.5 py-2.5 text-sm font-medium text-left flex items-center justify-between gap-2 transition-colors ${cls}`}
                    >
                      <span className="flex items-center min-w-0">
                        <span className="font-mono text-xs text-[#5B21B6] mr-2 font-semibold shrink-0">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="truncate">{opt}</span>
                      </span>
                      {revealed && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                      )}
                      {revealed && isPicked && !isCorrect && (
                        <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {revealed ? (
              <div className="pt-4 border-t border-[#E6DCF5] animate-pop-in space-y-1">
                <p className="text-xs font-semibold text-[#1E1138]">
                  {selectedRiddleOpt === dailyRiddle.correctIndex
                    ? 'Sharp instinct — you caught the rule immediately.'
                    : alreadySolved && selectedRiddleOpt === null
                      ? 'You already completed today’s spark.'
                      : 'Good catch — now this rule will stick.'}
                </p>
                <p className="text-xs text-[#594B75] leading-relaxed">
                  {dailyRiddle.revealNote}
                </p>
                <p className="text-xs text-[#72648E]">
                  Tomorrow: <span className="text-[#5B21B6] font-medium">{tomorrowTeaser}</span>
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#594B75]">
                Choose an option above to reveal the rule and earn your daily XP.
              </p>
            )}
          </div>
        )}

        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-[#E6DCF5] rounded-2xl p-6 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-[1.65rem] font-semibold text-[#1E1138] leading-tight">
                Choose your difficulty track
              </h2>
              <p className="text-sm text-[#594B75] mt-0.5">
                Start grounded in Basic, test stamina in Moderate, or master syntax in Advanced.
              </p>
            </div>
            <button
              type="button"
              onClick={onViewAssessments}
              className="text-xs font-semibold text-[#5B21B6] hover:underline whitespace-nowrap"
            >
              View all tests →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
            {trackTests.map((test, index) => (
              <div
                key={test.id}
                className="bg-[#FAF8FD] border border-[#E6DCF5] rounded-xl p-5 flex flex-col justify-between hover:border-[#5B21B6]/55 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-[#594B75]">
                      0{index + 1}. {test.difficulty}
                    </span>
                    <span className="font-mono font-semibold text-[#5B21B6]">
                      {test.code}
                    </span>
                  </div>
                  <h3 className="font-display text-[1.2rem] font-semibold text-[#1E1138] leading-snug mb-2">
                    {test.title}
                  </h3>
                  <p className="text-xs text-[#594B75] leading-relaxed mb-4">
                    {test.description}
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[0.66rem] tracking-[-0.02em] text-[#72648E] mb-3 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                    {test.sections.length} sec · {test.totalQuestions} items · {test.totalMinutes} min
                  </p>
                  <button
                    type="button"
                    onClick={() => onStartTest(test)}
                    className="w-full bg-white hover:bg-[#5B21B6] text-[#1E1138] hover:text-white border border-[#E6DCF5] hover:border-[#5B21B6] px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    Attend Assessment
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Artifacts Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-[#E6DCF5] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-6 bg-[#ECE5F7]">
            <img
              src={READING_ARTIFACT_URL}
              alt="Sunlit white limestone reading table with an open book, royal purple silk ribbon bookmark, silver loupe, and matte plum ceramic inkwell"
              referrerPolicy="no-referrer"
              className="w-full h-full min-h-[200px] object-cover"
            />
          </div>
          <div className="md:col-span-6 p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#5B21B6] mb-2">
                Complete Syllabus Artifact
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#1E1138] leading-tight">
                Eight core pillars of verbal ability
              </h2>
              <p className="mt-2.5 text-sm text-[#594B75] leading-relaxed">
                Parts of Speech · Tenses · Verbs · Active &amp; Passive Voice · Sentence Correction · Direct &amp; Indirect Speech · Reading Comprehension · Essay Writing.
              </p>
            </div>
            <button
              type="button"
              onClick={onViewAssessments}
              className="mt-5 self-start inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1E1138] bg-[#FAF8FD] border border-[#E6DCF5] hover:bg-[#F3EEFB] rounded-lg transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#5B21B6]" />
              Browse assessment library
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewLeaderboard}
          className="lg:col-span-4 text-left bg-white border border-[#E6DCF5] hover:border-[#7E22CE]/70 rounded-2xl p-6 flex items-center gap-5 transition-colors"
        >
          <div className="w-24 h-24 rounded-xl overflow-hidden border border-[#E6DCF5] bg-[#F3EEFB] shrink-0">
            <img
              src={MASTERY_SEAL_URL}
              alt="Sculpted brushed-silver fountain-nib and laurel honors seal with deep royal purple enamel inlay"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#7E22CE] mb-1">
              Honors Artifact
            </p>
            <h3 className="font-display text-xl font-semibold text-[#1E1138] leading-snug">
              Earn mastery seals
            </h3>
            <p className="mt-1 text-xs text-[#594B75] leading-relaxed">
              Build accuracy streaks, submit rubric-graded essays, and climb the live cohort board.
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
