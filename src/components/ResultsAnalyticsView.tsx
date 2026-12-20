import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import { ESSAY_PROMPT_MAP, QUESTION_MAP, SECTION_MAP } from '../data/questions.ts';
import type { EssayPrompt, McqQuestion, SubmissionRecord } from '../types.ts';
import { fireCelebration, formatDuration, playChime } from '../utils/rewards.ts';
import { copyToClipboard } from '../utils/storage.ts';

interface ResultsAnalyticsViewProps {
  submission: SubmissionRecord;
  cohortAverages: Record<string, number>;
  soundEnabled: boolean;
  questionMap?: Record<string, McqQuestion>;
  essayMap?: Record<string, EssayPrompt>;
  onViewLeaderboard: () => void;
  onBackHome: () => void;
  onRetakeSameTest: () => void;
}

export function ResultsAnalyticsView({
  submission,
  cohortAverages,
  soundEnabled,
  questionMap = QUESTION_MAP,
  essayMap = ESSAY_PROMPT_MAP,
  onViewLeaderboard,
  onBackHome,
  onRetakeSameTest,
}: ResultsAnalyticsViewProps) {
  const [displayScore, setDisplayScore] = React.useState(0);
  const [reviewFilter, setReviewFilter] = React.useState<'all' | 'correct' | 'incorrect' | 'flagged'>('all');
  const [copiedSummary, setCopiedSummary] = React.useState(false);

  React.useEffect(() => {
    const target = submission.overallScore;
    if (target >= 78) {
      fireCelebration('high');
      playChime('victory', soundEnabled);
    } else if (target >= 55) {
      fireCelebration('medium');
      playChime('sectionComplete', soundEnabled);
    } else {
      playChime('gentle', soundEnabled);
    }

    const start = performance.now();
    const duration = 850;
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(eased * target));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [submission.id, submission.overallScore, soundEnabled]);

  const hasCohortComparison = (submission.totalParticipants || 0) >= 2;
  const barData = submission.sectionResults.map((s) => ({
    name: SECTION_MAP[s.key]?.shortLabel || s.label,
    you: s.accuracy,
    benchmark: hasCohortComparison
      ? cohortAverages[s.key] ?? 75
      : 75,
  }));

  const radarData = submission.sectionResults.map((s) => ({
    subject: SECTION_MAP[s.key]?.shortLabel || s.label,
    score: s.accuracy,
    fullMark: 100,
  }));

  const filteredResponses = submission.responses.filter((r) => {
    if (reviewFilter === 'correct') return r.isCorrect;
    if (reviewFilter === 'incorrect') return !r.isCorrect;
    if (reviewFilter === 'flagged') return r.flagged;
    return true;
  });

  const handleCopySummary = async () => {
    const identityLine = [
      submission.studentName,
      submission.rollNumber,
      submission.department,
    ]
      .filter(Boolean)
      .join(' · ');
    const summary = `Verbal Ability — ${submission.testTitle} (${submission.testCode})\nStudent: ${identityLine}\nScore: ${submission.overallScore}% · Badge: ${submission.badgeTitle}\nMCQ Accuracy: ${submission.mcqCorrect}/${submission.mcqTotal} (${submission.mcqAccuracy}%)${submission.essayScore !== null ? ` · Essay: ${submission.essayScore}/100` : ''}\nPeak Streak: ${submission.peakCombo}× · XP Earned: +${submission.xpEarned}`;
    await copyToClipboard(summary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2200);
  };

  const essayPrompt = submission.essay
    ? essayMap[submission.essay.promptId]
    : null;

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-8 space-y-8 pb-20">
      {/* Appreciation Celebration Hero */}
      <section className="bg-white rounded-[18px] border border-[#E6DCF5] shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center p-6 sm:p-10">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[#594B75]">
              <span className="font-bold text-[#5B21B6] uppercase tracking-wider">{submission.badgeTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{submission.testCode}</span>
              {(submission.rollNumber || submission.department) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {[submission.rollNumber, submission.department].filter(Boolean).join(' · ')}
                  </span>
                </>
              )}
              {submission.rank && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#1E1138] tabular-nums">
                    Rank #{submission.rank} of {submission.totalParticipants}
                  </span>
                </>
              )}
            </div>

            <h1
              className="font-display text-4xl sm:text-[2.9rem] font-bold text-[#1E1138] leading-[1.06]"
              style={{ textWrap: 'balance' }}
            >
              {submission.appreciationHeadline}, {submission.studentName}.
            </h1>
            <p className="text-[0.95rem] text-[#594B75] leading-relaxed max-w-2xl">
              {submission.appreciationMessage}
            </p>

            <div className="pt-2 flex flex-wrap items-baseline gap-x-8 gap-y-3">
              <div>
                <p className="text-xs text-[#72648E]">Overall Score</p>
                <p className="font-display text-5xl font-bold text-[#1E1138] tabular-nums">
                  {displayScore}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#72648E]">XP Earned</p>
                <p className="font-mono text-2xl font-bold text-[#5B21B6] tabular-nums">
                  +{submission.xpEarned}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#72648E]">Peak Combo</p>
                <p className="font-mono text-2xl font-bold text-[#7E22CE] tabular-nums inline-flex items-center gap-1">
                  <Flame className="w-5 h-5" />
                  {submission.peakCombo}×
                </p>
              </div>
            </div>

            <div className="pt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onViewLeaderboard}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors"
              >
                <Trophy className="w-4 h-4" />
                View Leaderboard
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#1E1138] bg-[#F3EEFB] border border-[#E6DCF5] hover:bg-[#E1D6F2] rounded-lg transition-colors"
              >
                {copiedSummary ? (
                  <>
                    <Check className="w-4 h-4 text-[#047857]" />
                    Score card copied
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy score card
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onRetakeSameTest}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#332255] hover:bg-[#F3EEFB] rounded-lg transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Retake
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="text-sm font-semibold text-[#72648E] hover:text-[#1E1138] px-2 py-2"
              >
                Home
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="w-56 sm:w-64 aspect-square rounded-2xl overflow-hidden border border-[#E6DCF5] bg-[#FAF8FD] shrink-0">
              <img
                src="/src/assets/images/va_purple_mastery_seal_1797701370981.jpg"
                alt="Sculpted brushed-silver fountain-nib and laurel honors seal with deep royal purple enamel inlay"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4-column Analytics KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E6DCF5] p-5">
          <p className="text-xs text-[#594B75]">MCQ Accuracy</p>
          <p className="mt-1.5 font-display text-3xl font-bold text-[#1E1138] tabular-nums">
            {submission.mcqAccuracy}%
          </p>
          <p className="mt-1 text-xs text-[#72648E] tabular-nums">
            {submission.mcqCorrect} of {submission.mcqTotal} correct
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E6DCF5] p-5">
          <p className="text-xs text-[#594B75]">Time Completed</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#1E1138] tabular-nums">
            {formatDuration(submission.totalTimeSeconds)}
          </p>
          <p className="mt-1 text-xs text-[#72648E]">
            Across {submission.sectionResults.length} timed sections
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E6DCF5] p-5">
          <p className="text-xs text-[#594B75]">Average Pace</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#1E1138] tabular-nums">
            {submission.avgSecondsPerQuestion}s
          </p>
          <p className="mt-1 text-xs text-[#72648E]">Per objective question</p>
        </div>

        <div className="bg-white rounded-xl border border-[#E6DCF5] p-5">
          <p className="text-xs text-[#594B75]">
            {submission.essayScore !== null ? 'Essay Rubric Score' : 'Mastery Tier'}
          </p>
          <p className="mt-1.5 font-display text-3xl font-bold text-[#1E1138] tabular-nums">
            {submission.essayScore !== null ? `${submission.essayScore}/100` : submission.difficulty}
          </p>
          <p className="mt-1 text-xs text-[#72648E] inline-flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-[#5B21B6]" />
            {submission.essayScore !== null ? 'Weighted 25% of overall' : 'Objective sprint track'}
          </p>
        </div>
      </section>

      {/* Visual Analytics Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#E6DCF5] p-6">
          <div className="mb-4">
            <h2 className="font-display text-2xl font-bold text-[#1E1138]">
              Section accuracy profile
            </h2>
            <p className="text-xs text-[#594B75] mt-0.5">
              {hasCohortComparison
                ? 'Your accuracy compared against the average of students on this test code.'
                : 'Your accuracy compared against the 75% mastery benchmark.'}
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 10, right: 12, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3EEFB" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#594B75', fontSize: 11 }}
                  axisLine={{ stroke: '#D0C2EA' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#72648E', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 10,
                    border: '1px solid #E6DCF5',
                    color: '#1E1138',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: '#1E1138' }} />
                <Bar dataKey="you" name="Your Score (%)" fill="#5B21B6" radius={[6, 6, 0, 0]} maxBarSize={38} />
                <Bar
                  dataKey="benchmark"
                  name={hasCohortComparison ? 'Cohort Avg (%)' : 'Benchmark (75%)'}
                  fill="#D0C2EA"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-[#E6DCF5] p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1E1138]">
              Skill balance &amp; tiers
            </h2>
            <p className="text-xs text-[#594B75] mt-0.5">
              Strength distribution across verbal domains.
            </p>
          </div>

          {radarData.length >= 3 ? (
            <div className="h-56 w-full my-2">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="#E6DCF5" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#594B75', fontSize: 10 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar
                    name="Accuracy"
                    dataKey="score"
                    stroke="#5B21B6"
                    fill="#5B21B6"
                    fillOpacity={0.3}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="my-6 space-y-3">
              {submission.sectionResults.map((sec) => (
                <div key={sec.key}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#332255]">{sec.label}</span>
                    <span className="font-mono text-[#5B21B6] tabular-nums">{sec.accuracy}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#FAF8FD] overflow-hidden">
                    <div
                      className="h-full bg-[#5B21B6] rounded-full"
                      style={{ width: `${sec.accuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {submission.difficultyResults.length > 0 && (
            <div className="pt-4 border-t border-[#E6DCF5] space-y-2.5">
              <p className="text-xs font-semibold text-[#1E1138]">Accuracy by Difficulty</p>
              {submission.difficultyResults.map((d) => (
                <div key={d.difficulty} className="flex items-center gap-3 text-xs">
                  <span className="w-20 font-medium text-[#594B75]">{d.difficulty}</span>
                  <div className="flex-1 h-2 bg-[#FAF8FD] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        d.accuracy >= 75
                          ? 'bg-[#059669]'
                          : d.accuracy >= 50
                            ? 'bg-[#7E22CE]'
                            : 'bg-[#5B21B6]'
                      }`}
                      style={{ width: `${d.accuracy}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono text-[#332255] tabular-nums">
                    {d.correct}/{d.total} ({d.accuracy}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Essay Rubric Breakdown */}
      {submission.essay && (
        <section className="bg-white rounded-xl border border-[#E6DCF5] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.1em] text-[#5B21B6] font-bold">
                Essay Rubric Report
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#1E1138]">
                {essayPrompt?.title || 'Essay Evaluation'}
              </h2>
              <p className="mt-1 text-sm text-[#594B75]">
                {submission.essay.appreciationNote}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#72648E]">Score</p>
              <p className="font-display text-4xl font-bold text-[#1E1138] tabular-nums">
                {submission.essay.finalScore}
                <span className="text-lg font-normal text-[#72648E]">/100</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {submission.essay.criteria.map((c) => (
              <div key={c.name} className="rounded-xl bg-[#FAF8FD] border border-[#E6DCF5] p-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-[#1E1138]">{c.name}</span>
                  <span className="font-mono font-bold text-[#5B21B6] tabular-nums">
                    {c.score}/{c.maxScore}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#F3EEFB] overflow-hidden mb-2.5">
                  <div
                    className="h-full bg-[#5B21B6] rounded-full"
                    style={{ width: `${(c.score / c.maxScore) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-[#594B75] leading-relaxed">{c.note}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E6DCF5] flex flex-wrap items-center justify-between gap-4 text-xs text-[#594B75]">
            <span className="tabular-nums">
              {submission.essay.wordCount} words · {submission.essay.paragraphCount} paragraphs ·{' '}
              {Math.round(submission.essay.uniqueWordRatio * 100)}% unique vocab ·{' '}
              {submission.essay.transitionCount} logical connectors
            </span>
            <span className="text-[#5B21B6] font-semibold">
              Next boost: {submission.essay.improvementTip}
            </span>
          </div>
        </section>
      )}

      {/* Question-by-Question Review */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-bold text-[#1E1138]">
            Answer review &amp; takeaways
          </h2>
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E6DCF5] rounded-lg overflow-x-auto">
            {(
              [
                { id: 'all', label: `All (${submission.responses.length})` },
                { id: 'correct', label: `Correct (${submission.mcqCorrect})` },
                { id: 'incorrect', label: `To Review (${submission.mcqTotal - submission.mcqCorrect})` },
                { id: 'flagged', label: `Flagged (${submission.responses.filter((r) => r.flagged).length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setReviewFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  reviewFilter === tab.id
                    ? 'bg-[#5B21B6] text-white'
                    : 'text-[#594B75] hover:text-[#1E1138]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filteredResponses.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E6DCF5] p-8 text-center text-sm text-[#594B75]">
              No questions match this filter.
            </div>
          ) : (
            filteredResponses.map((resp, idx) => {
              const q = questionMap[resp.questionId];
              if (!q) return null;
              return (
                <article
                  key={resp.questionId}
                  className="bg-white rounded-xl border border-[#E6DCF5] p-5 sm:p-6 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#594B75]">
                      <span className="font-mono text-[#5B21B6] font-bold">#{idx + 1}</span>
                      <span>{SECTION_MAP[resp.section]?.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{resp.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{resp.timeSpentSeconds}s</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        resp.isCorrect ? 'text-[#047857]' : 'text-[#5B21B6]'
                      }`}
                    >
                      {resp.isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          {resp.selectedIndex === null ? 'Unanswered' : 'Needs review'}
                        </>
                      )}
                    </span>
                  </div>

                  <p className="text-[15px] font-medium text-[#1E1138] leading-snug">
                    {q.prompt}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    {q.options.map((opt, optIdx) => {
                      const isRight = optIdx === q.correctIndex;
                      const isPicked = optIdx === resp.selectedIndex;
                      return (
                        <div
                          key={opt}
                          className={`px-3.5 py-2 rounded-lg border text-xs sm:text-sm ${
                            isRight
                              ? 'border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46] font-medium'
                              : isPicked && !isRight
                                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                                : 'border-[#F3EEFB] bg-[#FAF8FD] text-[#594B75]'
                          }`}
                        >
                          <span className="font-mono mr-1.5 text-[#5B21B6]">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          {opt}
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-xs sm:text-sm text-[#594B75] pt-1">
                    <span className="font-semibold text-[#1E1138]">Why: </span>
                    {q.explanation}
                  </p>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
