import React from 'react';
import { ArrowRight, Check, Copy, Search } from 'lucide-react';
import type {
  AssessmentTest,
  DifficultyFilter,
  EssayPrompt,
  McqQuestion,
  ReadingPassage,
} from '../types.ts';
import { buildShareUrl } from '../utils/shareLink.ts';
import { copyToClipboard } from '../utils/storage.ts';

interface AssessmentsViewProps {
  tests: AssessmentTest[];
  questionMap: Record<string, McqQuestion>;
  passageMap: Record<string, ReadingPassage>;
  essayMap: Record<string, EssayPrompt>;
  customQuestionIds: string[];
  onAttendTest: (test: AssessmentTest) => void;
  onOpenJoinModal: () => void;
}

const FILTER_OPTIONS: Array<'All' | DifficultyFilter> = [
  'All',
  'Basic',
  'Moderate',
  'Advanced',
  'Mixed',
];

const READING_BANNER_URL = '/src/assets/images/va_purple_reading_desk_1797701370408.jpg';

export function AssessmentsView({
  tests,
  questionMap,
  passageMap,
  essayMap,
  customQuestionIds,
  onAttendTest,
  onOpenJoinModal,
}: AssessmentsViewProps) {
  const [difficulty, setDifficulty] = React.useState<'All' | DifficultyFilter>('All');
  const [query, setQuery] = React.useState('');
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  const filtered = tests.filter((t) => {
    if (difficulty !== 'All' && t.difficulty !== difficulty) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCopyLink = async (test: AssessmentTest) => {
    const shareUrl = buildShareUrl(window.location.origin, test.code, {
      test,
      questionMap,
      passageMap,
      essayMap,
      customQuestionIds,
    });
    await copyToClipboard(shareUrl);
    setCopiedCode(test.code);
    setTimeout(() => setCopiedCode((curr) => (curr === test.code ? null : curr)), 2000);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-8 space-y-7 pb-16">
      {/* Header with subtle reading desk artifact */}
      <div className="bg-white border border-[#E6DCF5] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#5B21B6]">
              Assessment Library
            </p>
            <h1 className="font-display text-4xl sm:text-[2.65rem] font-semibold text-[#1E1138] leading-tight mt-1">
              Verbal Ability Assessments
            </h1>
            <p className="mt-2 text-sm text-[#594B75] max-w-2xl leading-relaxed">
              Select a difficulty tier below or open an assessment using your instructor’s join code. Every section tracks its own countdown timer.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={onOpenJoinModal}
              className="px-4 py-2.5 text-sm font-semibold text-[#1E1138] bg-[#FAF8FD] border border-[#E6DCF5] hover:bg-[#F3EEFB] rounded-lg transition-colors whitespace-nowrap"
            >
              Have a join code?
            </button>
          </div>
        </div>
        <div className="hidden lg:block lg:col-span-4 bg-[#ECE5F7]">
          <img
            src={READING_BANNER_URL}
            alt="Sunlit white reading table with an open book, royal purple silk bookmark, silver loupe, and plum ceramic inkwell"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6DCF5]">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E6DCF5] rounded-lg overflow-x-auto">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setDifficulty(opt)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                difficulty === opt
                  ? 'bg-[#5B21B6] text-white'
                  : 'text-[#594B75] hover:text-[#1E1138] hover:bg-[#F3EEFB]'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#72648E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title or code..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E6DCF5] p-12 text-center">
          <p className="font-display text-2xl font-semibold text-[#1E1138]">
            No matching assessments
          </p>
          <p className="mt-1 text-sm text-[#594B75]">
            Try switching the difficulty filter or clearing your search query.
          </p>
          <button
            type="button"
            onClick={() => {
              setDifficulty('All');
              setQuery('');
            }}
            className="mt-4 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((test) => (
            <article
              key={test.id}
              className="bg-white rounded-xl border border-[#E6DCF5] p-6 flex flex-col justify-between hover:border-[#5B21B6]/55 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-3 text-xs text-[#594B75]">
                  <span>
                    {test.difficulty} · {test.totalQuestions} items · {test.totalMinutes} min
                  </span>
                  <span className="font-mono font-semibold text-[#5B21B6]">{test.code}</span>
                </div>

                <h2 className="mt-2 font-display text-2xl font-semibold text-[#1E1138] leading-tight">
                  {test.title}
                </h2>
                <p className="mt-2 text-sm text-[#594B75] leading-relaxed">
                  {test.description}
                </p>

                <p className="mt-4 text-xs text-[#72648E] leading-relaxed">
                  Sections: {test.sections.map((s) => `${s.label} (${Math.max(1, Math.round(s.durationSeconds / 60))}m)`).join(' · ')}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#F3EEFB] flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[0.72rem] text-[#72648E] tabular-nums">
                  {test.submissionCount ? `${test.submissionCount} attempts · avg ${test.avgScore}%` : 'Open board — claim #1'}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(test)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1E1138] bg-[#FAF8FD] hover:bg-[#F3EEFB] border border-[#E6DCF5] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {copiedCode === test.code ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#5B21B6]" />
                        Copy link
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAttendTest(test)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Attend
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
