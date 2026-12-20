import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  Flame,
  Send,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { ESSAY_PROMPT_MAP, PASSAGE_MAP, QUESTION_MAP } from '../data/questions.ts';
import type {
  AssessmentTest,
  EssayPrompt,
  McqQuestion,
  ReadingPassage,
  SubmissionRecord,
} from '../types.ts';
import { analyzeEssayStats } from '../utils/essayEvaluator.ts';
import { fireCelebration, formatDuration, playChime } from '../utils/rewards.ts';
import type { PortableTestBundle } from '../utils/shareLink.ts';

interface ExamEngineProps {
  test: AssessmentTest;
  portableBundle?: PortableTestBundle | null;
  studentInfo: {
    studentName: string;
    rollNumber: string;
    department: string;
    studentEmail: string;
    instantFeedback: boolean;
  };
  soundEnabled: boolean;
  questionMap?: Record<string, McqQuestion>;
  passageMap?: Record<string, ReadingPassage>;
  essayMap?: Record<string, EssayPrompt>;
  onToggleSound: () => void;
  onExit: () => void;
  onSubmitted: (submission: SubmissionRecord, cohortAverages: Record<string, number>) => void;
}

export function ExamEngine({
  test,
  portableBundle = null,
  studentInfo,
  soundEnabled,
  questionMap = QUESTION_MAP,
  passageMap = PASSAGE_MAP,
  essayMap = ESSAY_PROMPT_MAP,
  onToggleSound,
  onExit,
  onSubmitted,
}: ExamEngineProps) {
  const [sectionIdx, setSectionIdx] = React.useState(0);
  const [questionIdx, setQuestionIdx] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [lockedQuestions, setLockedQuestions] = React.useState<Record<string, boolean>>({});
  const [flags, setFlags] = React.useState<Record<string, boolean>>({});
  const [essayText, setEssayText] = React.useState('');

  const [sectionRemaining, setSectionRemaining] = React.useState(
    test.sections[0]?.durationSeconds || 180
  );
  const [sectionTimings, setSectionTimings] = React.useState<Record<string, number>>({});
  const [questionTimings, setQuestionTimings] = React.useState<Record<string, number>>({});

  const [combo, setCombo] = React.useState(0);
  const [peakCombo, setPeakCombo] = React.useState(0);
  const [toast, setToast] = React.useState<{
    id: number;
    tone: 'emerald' | 'amber' | 'rose' | 'blue';
    title: string;
    subtitle?: string;
  } | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState('');
  const [confirmExit, setConfirmExit] = React.useState(false);

  const submittedRef = React.useRef(false);
  const currentSection = test.sections[sectionIdx];
  const isLastSection = sectionIdx === test.sections.length - 1;

  const isEssaySection = currentSection?.key === 'essay_writing';
  const essayPrompt = currentSection?.essayPromptId
    ? essayMap[currentSection.essayPromptId]
    : null;
  const currentQuestionId = !isEssaySection
    ? currentSection?.questionIds[questionIdx]
    : undefined;
  const currentQuestion = currentQuestionId ? questionMap[currentQuestionId] : null;
  const currentPassage = currentQuestion?.passageId
    ? passageMap[currentQuestion.passageId]
    : null;

  const liveEssayStats = React.useMemo(
    () => analyzeEssayStats(essayText),
    [essayText]
  );

  const showToast = React.useCallback(
    (
      tone: 'emerald' | 'amber' | 'rose' | 'blue',
      title: string,
      subtitle?: string
    ) => {
      const id = Date.now();
      setToast({ id, tone, title, subtitle });
      window.setTimeout(() => {
        setToast((prev) => (prev && prev.id === id ? null : prev));
      }, 2400);
    },
    []
  );

  const submitExam = React.useCallback(
    async (finalSecTimings?: Record<string, number>) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setSubmitError('');

      const mergedSecTimings = finalSecTimings || sectionTimings;
      const totalElapsed = Object.values(mergedSecTimings).reduce(
        (sum, val) => sum + val,
        0
      );

      try {
        const res = await fetch('/api/submissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            testId: test.id,
            studentName: studentInfo.studentName,
            studentEmail: studentInfo.studentEmail,
            rollNumber: studentInfo.rollNumber,
            vhNumber: studentInfo.rollNumber,
            department: studentInfo.department,
            answers,
            flags,
            questionTimings,
            sectionTimings: mergedSecTimings,
            totalTimeSeconds: Math.max(1, totalElapsed),
            essayText,
            peakCombo,
            portableBundle: portableBundle || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          submittedRef.current = false;
          setSubmitError(data.error || 'Could not submit your test. Please retry.');
          setSubmitting(false);
          return;
        }
        onSubmitted(data.submission, data.cohortAverages || {});
      } catch {
        submittedRef.current = false;
        setSubmitError('Network error while saving your score. Please try again.');
        setSubmitting(false);
      }
    },
    [
      test.id,
      portableBundle,
      studentInfo,
      answers,
      flags,
      questionTimings,
      sectionTimings,
      essayText,
      peakCombo,
      onSubmitted,
    ]
  );

  const advanceSection = React.useCallback(
    (autoExpired = false) => {
      if (!currentSection) return;
      const elapsedForCurrent =
        currentSection.durationSeconds - Math.max(0, sectionRemaining);
      const nextTimings = {
        ...sectionTimings,
        [currentSection.key]: Math.max(
          sectionTimings[currentSection.key] || 0,
          elapsedForCurrent
        ),
      };
      setSectionTimings(nextTimings);

      if (isLastSection) {
        submitExam(nextTimings);
        return;
      }

      const nextIdx = sectionIdx + 1;
      const nextSection = test.sections[nextIdx];
      setSectionIdx(nextIdx);
      setQuestionIdx(0);
      setSectionRemaining(nextSection.durationSeconds);

      if (autoExpired) {
        playChime('gentle', soundEnabled);
        showToast(
          'amber',
          `Time up for ${currentSection.label}`,
          `Moved cleanly into ${nextSection.label}.`
        );
      } else {
        playChime('sectionComplete', soundEnabled);
        showToast(
          'blue',
          `${currentSection.label} locked in`,
          `Next up: ${nextSection.label}`
        );
      }
    },
    [
      currentSection,
      sectionRemaining,
      sectionTimings,
      isLastSection,
      sectionIdx,
      test.sections,
      soundEnabled,
      showToast,
      submitExam,
    ]
  );

  React.useEffect(() => {
    if (submitting || submittedRef.current) return;
    const timer = window.setInterval(() => {
      setSectionRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          window.setTimeout(() => advanceSection(true), 0);
          return 0;
        }
        return prev - 1;
      });
      if (currentSection) {
        setSectionTimings((prev) => ({
          ...prev,
          [currentSection.key]: (prev[currentSection.key] || 0) + 1,
        }));
      }
      if (currentQuestionId && !lockedQuestions[currentQuestionId]) {
        setQuestionTimings((prev) => ({
          ...prev,
          [currentQuestionId]: (prev[currentQuestionId] || 0) + 1,
        }));
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    submitting,
    currentSection,
    currentQuestionId,
    lockedQuestions,
    advanceSection,
  ]);

  const handleSelectOption = (optIdx: number) => {
    if (!currentQuestion) return;
    if (studentInfo.instantFeedback && lockedQuestions[currentQuestion.id]) {
      return;
    }

    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optIdx }));

    if (studentInfo.instantFeedback) {
      setLockedQuestions((prev) => ({ ...prev, [currentQuestion.id]: true }));
      const isCorrect = optIdx === currentQuestion.correctIndex;
      if (isCorrect) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setPeakCombo((p) => Math.max(p, nextCombo));
        if (nextCombo >= 3) {
          playChime('combo', soundEnabled);
          fireCelebration('combo');
          showToast(
            'emerald',
            `${nextCombo}× Streak! ${currentQuestion.microPraise}`,
            `+${10 + nextCombo * 2} momentum XP`
          );
        } else {
          playChime('correct', soundEnabled);
          showToast('emerald', currentQuestion.microPraise, 'Keep that rhythm going.');
        }
      } else {
        setCombo(0);
        playChime('gentle', soundEnabled);
        showToast('rose', 'Good catch to learn now', 'Read the quick takeaway below.');
      }
    }
  };

  const toggleFlag = () => {
    if (!currentQuestion) return;
    setFlags((prev) => ({ ...prev, [currentQuestion.id]: !prev[currentQuestion.id] }));
  };

  const isLowTime = sectionRemaining <= 60;
  const isCriticalTime = sectionRemaining <= 20;
  const progressPct = currentSection
    ? Math.round(
        ((currentSection.durationSeconds - sectionRemaining) /
          Math.max(1, currentSection.durationSeconds)) *
          100
      )
    : 0;

  const isCurrentLocked = Boolean(
    currentQuestion && studentInfo.instantFeedback && lockedQuestions[currentQuestion.id]
  );

  const sectionAnsweredCount = currentSection
    ? currentSection.questionIds.filter((id) => typeof answers[id] === 'number').length
    : 0;

  return (
    <div className="min-h-[calc(100vh-76px)] bg-[#FAF8FD] pb-16">
      {/* Sticky Exam Sub-Header */}
      <div className="sticky top-[76px] z-30 bg-white border-b border-[#E6DCF5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#594B75]">
              <span className="font-mono text-[#5B21B6] font-bold">{test.code}</span>
              <span aria-hidden="true">·</span>
              <span>
                Section {sectionIdx + 1} of {test.sections.length}
              </span>
              {studentInfo.instantFeedback && combo >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#7E22CE]">
                    <Flame className="w-3.5 h-3.5" />
                    {combo}× streak
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#1E1138] truncate leading-tight">
              {currentSection?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg border font-mono text-sm font-bold tabular-nums transition-colors ${
                isCriticalTime
                  ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                  : isLowTime
                    ? 'border-[#D97706] bg-[#FEF7E6] text-[#B45309]'
                    : 'border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138]'
              }`}
              aria-live="polite"
            >
              {isLowTime ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <Clock className="w-4 h-4 text-[#5B21B6] shrink-0" />
              )}
              <span>{formatDuration(sectionRemaining)}</span>
              {isLowTime && (
                <span className="font-sans text-xs font-semibold ml-0.5">
                  Low time
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              className="w-10 h-10 rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] flex items-center justify-center text-[#332255] hover:bg-[#F3EEFB]"
              aria-label={soundEnabled ? 'Mute sound feedback' : 'Enable sound feedback'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setConfirmExit(true)}
              className="px-3 py-2 text-xs font-semibold text-[#594B75] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg transition-colors whitespace-nowrap"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Section Timer Progress Line */}
        <div className="h-1 w-full bg-[#FAF8FD] overflow-hidden">
          <div
            className={`h-full transition-all duration-700 ${
              isCriticalTime
                ? 'bg-[#5B21B6]'
                : isLowTime
                  ? 'bg-[#D97706]'
                  : 'bg-[#5B21B6]'
            }`}
            style={{ width: `${Math.min(100, progressPct)}%` }}
          />
        </div>
      </div>

      {/* Floating Appreciation Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm animate-pop-in">
          <div
            className={`rounded-xl border px-4 py-3 shadow-2xl bg-white flex items-start gap-3 ${
              toast.tone === 'emerald'
                ? 'border-[#6EE7B7]'
                : toast.tone === 'amber'
                  ? 'border-[#FCD34D]'
                  : toast.tone === 'rose'
                    ? 'border-[#FCA5A5]'
                    : 'border-[#D0C2EA]'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {toast.tone === 'emerald' && (
                <CheckCircle2 className="w-5 h-5 text-[#047857]" />
              )}
              {toast.tone === 'amber' && (
                <AlertTriangle className="w-5 h-5 text-[#B45309]" />
              )}
              {toast.tone === 'rose' && (
                <XCircle className="w-5 h-5 text-[#DC2626]" />
              )}
              {toast.tone === 'blue' && (
                <Clock className="w-5 h-5 text-[#1E1138]" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1E1138]">{toast.title}</p>
              {toast.subtitle && (
                <p className="text-xs text-[#594B75] mt-0.5">{toast.subtitle}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Stage */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 pt-7">
        {/* Section Switcher Rail */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-5 border-b border-[#E6DCF5]">
          {test.sections.map((sec, idx) => {
            const state =
              idx < sectionIdx
                ? 'done'
                : idx === sectionIdx
                  ? 'active'
                  : 'upcoming';
            return (
              <div
                key={sec.key}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 border ${
                  state === 'active'
                    ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                    : state === 'done'
                      ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7]'
                      : 'bg-white text-[#72648E] border-[#F3EEFB]'
                }`}
              >
                {state === 'done' && <CheckCircle2 className="w-3.5 h-3.5 text-[#047857]" />}
                <span>
                  {idx + 1}. {sec.label}
                </span>
              </div>
            );
          })}
        </div>

        {submitError && (
          <div className="mb-6 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]" role="alert">
            {submitError}
          </div>
        )}

        {/* ESSAY WRITING STUDIO */}
        {isEssaySection && essayPrompt ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white rounded-xl border border-[#E6DCF5] p-6 space-y-5">
              <div>
                <p className="font-mono text-[0.7rem] uppercase tracking-[0.1em] text-[#5B21B6] font-bold">
                  Essay Prompt · {essayPrompt.difficulty}
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-bold text-[#1E1138]">
                  {essayPrompt.title}
                </h2>
                <p className="mt-3 text-sm text-[#332255] leading-relaxed">
                  {essayPrompt.prompt}
                </p>
              </div>

              <div className="pt-4 border-t border-[#E6DCF5] space-y-2.5">
                <p className="text-xs font-semibold text-[#1E1138]">
                  Scoring Focus
                </p>
                <ul className="space-y-1.5 text-sm text-[#594B75]">
                  {essayPrompt.rubricFocus.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#5B21B6] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[#E6DCF5] grid grid-cols-2 gap-3 text-xs">
                <div className="bg-[#FAF8FD] rounded-lg p-3 border border-[#E6DCF5]">
                  <p className="text-[#72648E]">Target Words</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#1E1138] tabular-nums">
                    {essayPrompt.minWords}–{essayPrompt.recommendedWords}
                  </p>
                </div>
                <div className="bg-[#FAF8FD] rounded-lg p-3 border border-[#E6DCF5]">
                  <p className="text-[#72648E]">Connectors Found</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#047857] tabular-nums">
                    {liveEssayStats.transitionCount}
                  </p>
                </div>
              </div>
              {liveEssayStats.transitionsFound.length > 0 && (
                <p className="text-xs text-[#594B75] leading-relaxed">
                  Detected flow words:{' '}
                  <span className="text-[#1E1138] font-medium">
                    {liveEssayStats.transitionsFound.slice(0, 6).join(', ')}
                  </span>
                </p>
              )}
            </div>

            <div className="lg:col-span-7 bg-white rounded-xl border border-[#E6DCF5] p-6 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#E6DCF5] text-xs text-[#594B75] tabular-nums">
                <span>
                  {liveEssayStats.wordCount} words · {liveEssayStats.paragraphCount}{' '}
                  {liveEssayStats.paragraphCount === 1 ? 'paragraph' : 'paragraphs'} ·{' '}
                  {Math.round(liveEssayStats.uniqueWordRatio * 100)}% unique vocab
                </span>
                <span
                  className={
                    liveEssayStats.wordCount >= essayPrompt.minWords
                      ? 'font-semibold text-[#047857]'
                      : 'text-[#72648E]'
                  }
                >
                  {liveEssayStats.wordCount >= essayPrompt.recommendedWords
                    ? 'Ideal length reached'
                    : liveEssayStats.wordCount >= essayPrompt.minWords
                      ? 'Minimum target met'
                      : `${essayPrompt.minWords - liveEssayStats.wordCount} words to minimum`}
                </span>
              </div>

              <textarea
                value={essayText}
                onChange={(e) => setEssayText(e.target.value)}
                rows={13}
                placeholder="Begin with a crisp opening thesis sentence. Leave a blank line between paragraphs for clearer structure and flow..."
                className="w-full flex-1 resize-y rounded-xl border border-[#E6DCF5] bg-[#FAF8FD] p-4 text-[15px] leading-relaxed text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
              />

              <div className="mt-3 h-1.5 w-full rounded-full bg-[#FAF8FD] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    liveEssayStats.wordCount >= essayPrompt.minWords
                      ? 'bg-[#059669]'
                      : 'bg-[#5B21B6]'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (liveEssayStats.wordCount / essayPrompt.recommendedWords) * 100
                      )
                    )}%`,
                  }}
                />
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#72648E]">
                  Evaluated instantly on structure, coherence, vocabulary, and relevance.
                </p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => advanceSection(false)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Grading & Saving...' : isLastSection ? 'Submit Assessment' : 'Finish Section'}
                  {isLastSection ? <Send className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        ) : currentQuestion ? (
          /* MCQ & READING COMPREHENSION STAGE */
          <div
            className={`grid grid-cols-1 gap-6 items-start ${
              currentPassage ? 'lg:grid-cols-12' : 'max-w-3xl mx-auto'
            }`}
          >
            {currentPassage && (
              <div className="lg:col-span-5 bg-white rounded-xl border border-[#E6DCF5] p-6 lg:sticky lg:top-44">
                <p className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-[#5B21B6] font-bold">
                  Reading Passage · {currentPassage.sourceNote}
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-bold text-[#1E1138]">
                  {currentPassage.title}
                </h2>
                <div className="mt-4 space-y-3.5 text-[15px] leading-[1.7] text-[#332255]">
                  {currentPassage.body.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </div>
            )}

            <div className={`${currentPassage ? 'lg:col-span-7' : ''} space-y-5`}>
              {/* Question Palette */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {currentSection.questionIds.map((qId, idx) => {
                    const answered = typeof answers[qId] === 'number';
                    const flagged = Boolean(flags[qId]);
                    const active = idx === questionIdx;
                    return (
                      <button
                        key={qId}
                        type="button"
                        onClick={() => setQuestionIdx(idx)}
                        className={`w-9 h-9 rounded-lg text-xs font-mono font-bold border transition-colors relative ${
                          active
                            ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                            : answered
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7]'
                              : 'bg-white text-[#594B75] border-[#E6DCF5] hover:border-[#5B21B6]'
                        }`}
                        aria-label={`Go to question ${idx + 1}${flagged ? ' (flagged)' : ''}`}
                      >
                        {idx + 1}
                        {flagged && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#7E22CE] absolute top-1 right-1" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-xs text-[#594B75] tabular-nums">
                  {sectionAnsweredCount}/{currentSection.questionIds.length} answered
                </span>
              </div>

              {/* Question Card */}
              <div className="bg-white rounded-xl border border-[#E6DCF5] p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <p className="font-mono text-[0.7rem] uppercase tracking-[0.08em] text-[#5B21B6] font-bold">
                    Question {questionIdx + 1} of {currentSection.questionIds.length} ·{' '}
                    {currentQuestion.difficulty}
                  </p>
                  <button
                    type="button"
                    onClick={toggleFlag}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${
                      flags[currentQuestion.id]
                        ? 'bg-[#FEF7E6] text-[#B45309] border border-[#FCD34D]'
                        : 'text-[#594B75] hover:bg-[#F3EEFB]'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    {flags[currentQuestion.id] ? 'Flagged' : 'Flag'}
                  </button>
                </div>

                <h2 className="mt-3 font-display text-2xl sm:text-[1.75rem] font-bold text-[#1E1138] leading-snug">
                  {currentQuestion.prompt}
                </h2>

                <div className="mt-6 space-y-3">
                  {currentQuestion.options.map((opt, idx) => {
                    const selected = answers[currentQuestion.id] === idx;
                    const isCorrect = idx === currentQuestion.correctIndex;

                    let style =
                      'border-[#E6DCF5] bg-[#F3EEFB] text-[#1E1138] hover:border-[#5B21B6] hover:bg-[#E1D6F2]';
                    if (isCurrentLocked) {
                      if (isCorrect) {
                        style = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                      } else if (selected && !isCorrect) {
                        style = 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]';
                      } else {
                        style = 'border-[#F3EEFB] bg-[#FAF8FD] text-[#72648E]';
                      }
                    } else if (selected) {
                      style = 'border-[#5B21B6] bg-[#EFE8FA] text-[#1E1138] ring-1 ring-[#5B21B6]';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectOption(idx)}
                        disabled={isCurrentLocked}
                        className={`w-full flex items-center justify-between gap-4 px-4 py-3.5 text-left rounded-xl border text-[15px] leading-snug transition-all ${style}`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
                              isCurrentLocked && isCorrect
                                ? 'bg-[#059669] text-white border-[#059669]'
                                : isCurrentLocked && selected && !isCorrect
                                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                                  : selected
                                    ? 'bg-[#5B21B6] text-white border-[#5B21B6]'
                                    : 'bg-[#FAF8FD] text-[#5B21B6] border-[#E6DCF5]'
                            }`}
                          >
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{opt}</span>
                        </div>
                        {isCurrentLocked && isCorrect && (
                          <CheckCircle2 className="w-5 h-5 text-[#047857] shrink-0" />
                        )}
                        {isCurrentLocked && selected && !isCorrect && (
                          <XCircle className="w-5 h-5 text-[#DC2626] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Instant Explanation Reveal */}
                {isCurrentLocked && (
                  <div className="mt-6 pt-5 border-t border-[#E6DCF5] animate-pop-in">
                    <p
                      className={`text-sm font-semibold ${
                        answers[currentQuestion.id] === currentQuestion.correctIndex
                          ? 'text-[#047857]'
                          : 'text-[#DC2626]'
                      }`}
                    >
                      {answers[currentQuestion.id] === currentQuestion.correctIndex
                        ? currentQuestion.microPraise
                        : `Correct answer: ${String.fromCharCode(65 + currentQuestion.correctIndex)}`}
                    </p>
                    <p className="mt-1 text-sm text-[#594B75] leading-relaxed">
                      {currentQuestion.explanation}
                    </p>
                  </div>
                )}

                {/* Navigation Controls */}
                <div className="mt-8 pt-5 border-t border-[#E6DCF5] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={questionIdx === 0}
                    onClick={() => setQuestionIdx((prev) => Math.max(0, prev - 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#1E1138] hover:bg-[#F3EEFB] rounded-lg border border-[#E6DCF5] disabled:opacity-40"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Previous
                  </button>

                  {questionIdx < currentSection.questionIds.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setQuestionIdx((prev) => prev + 1)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors"
                    >
                      Next Question
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => advanceSection(false)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors disabled:opacity-60"
                    >
                      {submitting
                        ? 'Submitting...'
                        : isLastSection
                          ? 'Submit Assessment'
                          : 'Next Section'}
                      {isLastSection ? <Send className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-xl mx-auto bg-white rounded-xl border border-[#E6DCF5] p-8 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#1E1138]">
              This question could not be loaded
            </h2>
            <p className="text-sm text-[#594B75] leading-relaxed">
              Skip ahead to continue the assessment, or reopen the full Direct Student Link shared by your instructor.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 text-sm font-semibold text-[#1E1138] bg-[#FAF8FD] border border-[#E6DCF5] rounded-lg hover:bg-[#F3EEFB]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => advanceSection(false)}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg"
              >
                {isLastSection ? 'Submit Assessment' : 'Next Section'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirm Exit Modal */}
      {confirmExit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1138]/45 backdrop-blur-[3px] p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-[#E6DCF5] p-6 shadow-2xl animate-pop-in">
            <h3 className="font-display text-2xl font-bold text-[#1E1138]">
              Leave this assessment?
            </h3>
            <p className="mt-2 text-sm text-[#594B75] leading-relaxed">
              Your current progress won’t be recorded on the leaderboard unless you submit.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-4 py-2 text-sm font-semibold text-[#332255] hover:bg-[#F3EEFB] rounded-lg"
              >
                Keep Going
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExit(false);
                  onExit();
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg"
              >
                Exit Test
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
