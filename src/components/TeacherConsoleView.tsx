import React from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  SECTION_META,
} from '../data/questions.ts';
import type {
  AssessmentTest,
  DifficultyFilter,
  EssayPrompt,
  McqQuestion,
  ReadingPassage,
  SectionKey,
  SubmissionRecord,
} from '../types.ts';
import { formatDuration } from '../utils/rewards.ts';
import { buildShareUrl } from '../utils/shareLink.ts';
import { copyToClipboard } from '../utils/storage.ts';
import { QuestionBankTab } from './QuestionBankTab.tsx';

interface TeacherConsoleViewProps {
  tests: AssessmentTest[];
  questions: McqQuestion[];
  passages: ReadingPassage[];
  essays: EssayPrompt[];
  customQuestionIds: string[];
  questionMap: Record<string, McqQuestion>;
  passageMap: Record<string, ReadingPassage>;
  essayMap: Record<string, EssayPrompt>;
  onTestsChanged: () => void;
  onBankChanged: () => void;
}

type TeacherTab = 'tests' | 'questions' | 'create' | 'responses';

export function TeacherConsoleView({
  tests,
  questions,
  passages,
  essays,
  customQuestionIds,
  questionMap,
  passageMap,
  essayMap,
  onTestsChanged,
  onBankChanged,
}: TeacherConsoleViewProps) {
  const [tab, setTab] = React.useState<TeacherTab>('tests');
  const [submissions, setSubmissions] = React.useState<SubmissionRecord[]>([]);
  const [loadingSubs, setLoadingSubs] = React.useState(false);

  const [filterCode, setFilterCode] = React.useState('');
  const [searchStudent, setSearchStudent] = React.useState('');
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [shareModalTest, setShareModalTest] = React.useState<AssessmentTest | null>(null);
  const [selectedSubmission, setSelectedSubmission] = React.useState<SubmissionRecord | null>(null);

  const [feedbackDraft, setFeedbackDraft] = React.useState('');
  const [essayOverrideDraft, setEssayOverrideDraft] = React.useState('');
  const [savingFeedback, setSavingFeedback] = React.useState(false);
  const [feedbackSavedMsg, setFeedbackSavedMsg] = React.useState('');

  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [difficulty, setDifficulty] = React.useState<DifficultyFilter>('Mixed');
  const [autoCode, setAutoCode] = React.useState(true);
  const [generatedCode, setGeneratedCode] = React.useState('');
  const [generatingCode, setGeneratingCode] = React.useState(false);
  const [customCode, setCustomCode] = React.useState('');
  const [questionLimit, setQuestionLimit] = React.useState('');
  const [createdBy, setCreatedBy] = React.useState('');
  const [teacherNote, setTeacherNote] = React.useState('');
  const [essayPromptId, setEssayPromptId] = React.useState(essays[1]?.id || essays[0]?.id || 'ess_moderate');
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState('');
  const [createdSuccessTest, setCreatedSuccessTest] = React.useState<AssessmentTest | null>(null);

  const [selectedSections, setSelectedSections] = React.useState<
    Record<SectionKey, { enabled: boolean; minutes: number; questionCount: number }>
  >(() => {
    const initial = {} as Record<
      SectionKey,
      { enabled: boolean; minutes: number; questionCount: number }
    >;
    for (const s of SECTION_META) {
      initial[s.key] = {
        enabled:
          s.key === 'parts_of_speech' ||
          s.key === 'tenses' ||
          s.key === 'verbs' ||
          s.key === 'sentence_correction',
        minutes: s.defaultMinutes,
        questionCount: s.key === 'reading_comprehension' ? 3 : 2,
      };
    }
    return initial;
  });

  const loadSubmissions = React.useCallback(async () => {
    setLoadingSubs(true);
    try {
      const params = new URLSearchParams();
      if (filterCode) params.set('code', filterCode);
      const res = await fetch(`/api/submissions?${params.toString()}`);
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setSubmissions(data.submissions || []);
    } catch {
      setSubmissions([]);
    } finally {
      setLoadingSubs(false);
    }
  }, [filterCode]);

  const fetchGeneratedCode = React.useCallback(async () => {
    setGeneratingCode(true);
    try {
      const res = await fetch('/api/tests/generate-code');
      if (res.ok) {
        const data = await res.json();
        if (typeof data.code === 'string' && data.code.trim()) {
          setGeneratedCode(data.code.toUpperCase());
        }
      }
    } catch {
      // Fallback safely: server will still assign a unique code on publish.
    } finally {
      setGeneratingCode(false);
    }
  }, []);

  React.useEffect(() => {
    if (tab === 'responses') {
      loadSubmissions();
    } else if (tab === 'create' && !generatedCode) {
      fetchGeneratedCode();
    }
  }, [tab, loadSubmissions, generatedCode, fetchGeneratedCode]);

  const existingCodesSet = React.useMemo(
    () => new Set(tests.map((t) => t.code.toUpperCase())),
    [tests]
  );

  const availableBySection = React.useMemo(() => {
    const counts = {} as Record<SectionKey, number>;
    for (const sec of SECTION_META) {
      if (sec.key === 'essay_writing') {
        counts[sec.key] = essays.length;
      } else {
        counts[sec.key] = questions.filter(
          (q) =>
            q.section === sec.key &&
            (difficulty === 'Mixed' || q.difficulty === difficulty)
        ).length;
      }
    }
    return counts;
  }, [questions, essays.length, difficulty]);

  const previewSummary = React.useMemo(() => {
    const rawLimit = questionLimit.trim() !== '' ? Number(questionLimit) : NaN;
    const parsedLimit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(200, Math.round(rawLimit))
        : null;

    const mcqEntries = SECTION_META.filter(
      (s) => s.key !== 'essay_writing' && selectedSections[s.key].enabled
    ).map((s) => {
      const avail = availableBySection[s.key] || 0;
      const requested = Math.max(1, selectedSections[s.key].questionCount || 1);
      const pooled = Math.min(requested, avail);
      return {
        key: s.key,
        minutes: Math.min(120, Math.max(1, selectedSections[s.key].minutes || s.defaultMinutes)),
        requested,
        pooled,
        effective: pooled,
      };
    });

    const totalAvailableForEnabled = mcqEntries.reduce(
      (sum, item) => sum + (availableBySection[item.key] || 0),
      0
    );
    const preCapTotal = mcqEntries.reduce((sum, item) => sum + item.pooled, 0);

    if (parsedLimit !== null) {
      let running = preCapTotal;
      while (running > parsedLimit) {
        const largest = mcqEntries
          .filter((entry) => entry.effective > 0)
          .sort((a, b) => b.effective - a.effective)[0];
        if (!largest) break;
        largest.effective -= 1;
        running -= 1;
      }
    }

    const effectiveBySection = {} as Record<SectionKey, number>;
    for (const entry of mcqEntries) {
      effectiveBySection[entry.key] = entry.effective;
    }

    const activeMcqEntries = mcqEntries.filter((entry) => entry.effective > 0);
    const effectiveMcqCount = activeMcqEntries.reduce(
      (sum, entry) => sum + entry.effective,
      0
    );
    const essayEnabled = Boolean(selectedSections.essay_writing?.enabled);
    const essayMinutes = essayEnabled
      ? Math.min(120, Math.max(1, selectedSections.essay_writing.minutes || 12))
      : 0;
    const totalMinutes =
      activeMcqEntries.reduce((sum, entry) => sum + entry.minutes, 0) + essayMinutes;
    const activeSectionCount = activeMcqEntries.length + (essayEnabled ? 1 : 0);

    return {
      parsedLimit,
      totalAvailableForEnabled,
      preCapTotal,
      effectiveMcqCount,
      effectiveBySection,
      essayEnabled,
      totalMinutes,
      activeSectionCount,
    };
  }, [questionLimit, selectedSections, availableBySection]);

  const openInspector = (sub: SubmissionRecord) => {
    setSelectedSubmission(sub);
    setFeedbackDraft(sub.teacherFeedback || '');
    setEssayOverrideDraft(
      sub.essay ? String(sub.teacherEssayOverride ?? sub.essay.finalScore) : ''
    );
    setFeedbackSavedMsg('');
  };

  const handleSaveFeedback = async () => {
    if (!selectedSubmission) return;
    setSavingFeedback(true);
    setFeedbackSavedMsg('');
    try {
      const payload: {
        teacherFeedback: string;
        teacherEssayOverride?: number;
      } = {
        teacherFeedback: feedbackDraft,
      };
      if (selectedSubmission.essay && essayOverrideDraft.trim() !== '') {
        const parsed = Number(essayOverrideDraft);
        if (!Number.isNaN(parsed)) {
          payload.teacherEssayOverride = Math.max(0, Math.min(100, Math.round(parsed)));
        }
      }
      const res = await fetch(
        `/api/submissions/${encodeURIComponent(selectedSubmission.id)}/feedback`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      if (res.ok) {
        const data = await res.json();
        setSelectedSubmission(data.submission);
        setSubmissions((prev) =>
          prev.map((item) => (item.id === data.submission.id ? data.submission : item))
        );
        setFeedbackSavedMsg('Feedback saved to student record.');
      }
    } finally {
      setSavingFeedback(false);
    }
  };

  const handleCopy = async (id: string, value: string) => {
    await copyToClipboard(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  };

  const handleDeleteTest = async (test: AssessmentTest) => {
    const res = await fetch(`/api/tests/${encodeURIComponent(test.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      onTestsChanged();
    }
  };

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreatedSuccessTest(null);

    const activeSections = SECTION_META.filter((s) => selectedSections[s.key].enabled).map(
      (s) => ({
        key: s.key,
        minutes: selectedSections[s.key].minutes,
        questionCount: selectedSections[s.key].questionCount,
        essayPromptId: s.key === 'essay_writing' ? essayPromptId : undefined,
      })
    );

    if (activeSections.length === 0) {
      setCreateError('Enable at least one verbal section for this assessment.');
      return;
    }

    if (!autoCode) {
      const cleaned = customCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleaned.length < 4) {
        setCreateError('Custom join code must be at least 4 letters or numbers, or turn on Auto-generate.');
        return;
      }
      if (existingCodesSet.has(cleaned)) {
        setCreateError(`Join code "${cleaned}" is already in use. Choose another or turn on Auto-generate.`);
        return;
      }
    }

    setCreating(true);
    try {
      const res = await fetch('/api/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          difficulty,
          autoCode: autoCode && !generatedCode,
          customCode: autoCode ? generatedCode : customCode,
          questionLimit: previewSummary.parsedLimit ?? undefined,
          createdBy: createdBy || 'Instructor',
          teacherNote,
          sections: activeSections,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || 'Could not create assessment.');
      } else {
        setCreatedSuccessTest(data.test);
        setShareModalTest(data.test);
        setTitle('');
        setDescription('');
        setCustomCode('');
        setQuestionLimit('');
        setTeacherNote('');
        onTestsChanged();
        fetchGeneratedCode();
      }
    } catch {
      setCreateError('Network error while publishing assessment.');
    } finally {
      setCreating(false);
    }
  };

  const filteredSubmissions = submissions.filter((s) => {
    if (!searchStudent.trim()) return true;
    const q = searchStudent.trim().toLowerCase();
    return (
      s.studentName.toLowerCase().includes(q) ||
      (s.rollNumber || '').toLowerCase().includes(q) ||
      (s.department || '').toLowerCase().includes(q) ||
      (s.studentEmail || '').toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    const header = [
      'Student Name',
      'VH Number',
      'Department',
      'Mail ID',
      'Test Code',
      'Test Title',
      'Overall Score (%)',
      'MCQ Accuracy (%)',
      'Essay Score',
      'Peak Combo',
      'Time (sec)',
      'Badge',
      'Submitted At',
    ];
    const rows = filteredSubmissions.map((s) => [
      s.studentName,
      s.rollNumber || '',
      s.department || '',
      s.studentEmail || '',
      s.testCode,
      s.testTitle,
      String(s.overallScore),
      String(s.mcqAccuracy),
      s.essayScore !== null ? String(s.essayScore) : '',
      String(s.peakCombo),
      String(s.totalTimeSeconds),
      s.badgeTitle,
      s.submittedAt,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `verbal-ability-responses${filterCode ? `-${filterCode}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-8 space-y-7 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-[#5B21B6] font-bold">
            Faculty Desk
          </span>
          <h1 className="font-display text-4xl sm:text-[2.75rem] font-bold text-[#1E1138] leading-tight mt-1">
            Teacher Console
          </h1>
          <p className="mt-1.5 text-sm text-[#594B75]">
            Create shareable verbal tests with unique join codes, share direct links with students, and inspect every response and essay.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[#E6DCF5] rounded-lg overflow-x-auto">
          {(
            [
              { id: 'tests', label: 'Published Tests' },
              { id: 'questions', label: 'Upload Questions' },
              { id: 'create', label: 'Create Test' },
              { id: 'responses', label: 'Student Responses' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#5B21B6] text-white'
                  : 'text-[#594B75] hover:text-[#1E1138]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PUBLISHED TESTS */}
      {tab === 'tests' && (
        <div className="space-y-4">
          {tests.map((test) => {
            const shareUrl = buildShareUrl(window.location.origin, test.code, {
              test,
              questionMap,
              passageMap,
              essayMap,
              customQuestionIds,
            });
            return (
              <div
                key={test.id}
                className="bg-white rounded-xl border border-[#E6DCF5] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#594B75]">
                    <span className="font-mono font-bold text-[#5B21B6] text-sm">
                      {test.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{test.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {test.sections.length} sections · {test.totalQuestions} items · {test.totalMinutes} min
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {test.submissionCount || 0} responses
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#1E1138]">
                    {test.title}
                  </h2>
                  <p className="text-sm text-[#594B75] max-w-2xl">
                    {test.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(`link_${test.id}`, shareUrl)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {copiedId === `link_${test.id}` ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Link copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy link
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShareModalTest(test)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E1138] bg-[#F3EEFB] border border-[#E6DCF5] hover:bg-[#E1D6F2] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share card
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFilterCode(test.code);
                      setTab('responses');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E1138] bg-[#FAF8FD] border border-[#E6DCF5] hover:border-[#5B21B6] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Responses ({test.submissionCount || 0})
                  </button>

                  {!test.isDailyChallenge && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTest(test)}
                      aria-label={`Delete ${test.title}`}
                      className="w-9 h-9 rounded-lg border border-[#E6DCF5] text-[#72648E] hover:text-[#991B1B] hover:bg-[#FEF2F2] flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: UPLOAD QUESTIONS & BANK */}
      {tab === 'questions' && (
        <QuestionBankTab
          questions={questions}
          passages={passages}
          essays={essays}
          customQuestionIds={customQuestionIds}
          onBankChanged={onBankChanged}
        />
      )}

      {/* TAB 3: CREATE ASSESSMENT */}
      {tab === 'create' && (
        <form onSubmit={handleCreateTest} className="bg-white rounded-xl border border-[#E6DCF5] p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#1E1138]">
              Build a shareable assessment
            </h2>
            <p className="mt-1 text-sm text-[#594B75]">
              Choose the difficulty tier and customize per-section timers. Students join instantly with the generated code or link.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label htmlFor="t-title" className="block text-sm font-semibold text-[#1E1138] mb-1.5">
                Assessment Title
              </label>
              <input
                id="t-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 4 Placement Grammar Drill"
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
              />
            </div>

            <div>
              <label htmlFor="t-diff" className="block text-sm font-semibold text-[#1E1138] mb-1.5">
                Difficulty Level
              </label>
              <select
                id="t-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyFilter)}
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
              >
                <option value="Mixed">Mixed (Basic + Moderate + Advanced)</option>
                <option value="Basic">Basic Foundations</option>
                <option value="Moderate">Moderate Placement</option>
                <option value="Advanced">Advanced Mastery</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="t-code" className="block text-sm font-semibold text-[#1E1138]">
                  Join Code
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#594B75] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoCode}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAutoCode(next);
                      setCreateError('');
                      if (next && !generatedCode) {
                        fetchGeneratedCode();
                      }
                    }}
                    className="h-3.5 w-3.5 rounded accent-[#5B21B6]"
                  />
                  Auto-generate
                </label>
              </div>
              {autoCode ? (
                <div className="flex items-center gap-2">
                  <div className="flex-1 px-4 py-2.5 font-mono text-sm font-bold uppercase tracking-[0.18em] rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#5B21B6] select-all">
                    {generatedCode || '------'}
                  </div>
                  <button
                    type="button"
                    onClick={fetchGeneratedCode}
                    disabled={generatingCode}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#1E1138] bg-[#F3EEFB] border border-[#E6DCF5] hover:bg-[#E1D6F2] rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                    title="Generate a new unique code"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${generatingCode ? 'animate-spin' : ''}`} />
                    Regenerate
                  </button>
                </div>
              ) : (
                <>
                  <input
                    id="t-code"
                    value={customCode}
                    onChange={(e) =>
                      setCustomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))
                    }
                    placeholder="e.g. ENG2026 (4–10 chars)"
                    className="w-full px-4 py-2.5 font-mono text-sm uppercase tracking-wider rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                  />
                  {customCode.length > 0 && customCode.length < 4 && (
                    <p className="mt-1 text-xs text-[#7E22CE]">Enter at least 4 letters or numbers.</p>
                  )}
                  {customCode.length >= 4 && existingCodesSet.has(customCode) && (
                    <p className="mt-1 text-xs text-[#DC2626]">This code is already taken by another test.</p>
                  )}
                </>
              )}
            </div>

            <div>
              <label htmlFor="t-limit" className="block text-sm font-semibold text-[#1E1138] mb-1.5">
                Overall Question Limit (optional)
              </label>
              <input
                id="t-limit"
                type="number"
                min={1}
                max={200}
                value={questionLimit}
                onChange={(e) => setQuestionLimit(e.target.value)}
                placeholder={`Blank = use per-section counts (${previewSummary.preCapTotal} selected)`}
                className="w-full px-4 py-2.5 font-mono text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:font-sans placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
              />
              <p className="mt-1 text-xs text-[#72648E]">
                Caps total MCQs across enabled sections using fair distribution ({previewSummary.totalAvailableForEnabled} matching available).
              </p>
            </div>

            <div>
              <label htmlFor="t-author" className="block text-sm font-semibold text-[#1E1138] mb-1.5">
                Instructor Name
              </label>
              <input
                id="t-author"
                value={createdBy}
                onChange={(e) => setCreatedBy(e.target.value)}
                placeholder="e.g. Prof. Anitha"
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="t-note" className="block text-sm font-semibold text-[#1E1138] mb-1.5">
                Student Note (shown before starting)
              </label>
              <input
                id="t-note"
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                placeholder="e.g. Submit before 5:00 PM today."
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="t-desc" className="block text-sm font-semibold text-[#1E1138] mb-1.5">
                Short Description (optional)
              </label>
              <textarea
                id="t-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe what skills this test checks..."
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6DCF5] space-y-4">
            <h3 className="font-display text-2xl font-bold text-[#1E1138]">
              Sections &amp; Per-Section Timers
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {SECTION_META.map((sec) => {
                const state = selectedSections[sec.key];
                const isEssay = sec.key === 'essay_writing';
                return (
                  <div
                    key={sec.key}
                    className={`rounded-xl border p-4 transition-colors ${
                      state.enabled
                        ? 'border-[#5B21B6]/55 bg-[#F3EEFB]'
                        : 'border-[#E6DCF5] bg-[#FAF8FD]'
                    }`}
                  >
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={state.enabled}
                        onChange={(e) =>
                          setSelectedSections((prev) => ({
                            ...prev,
                            [sec.key]: { ...prev[sec.key], enabled: e.target.checked },
                          }))
                        }
                        className="mt-0.5 h-4 w-4 rounded accent-[#5B21B6]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#1E1138]">{sec.label}</p>
                        <p className="text-xs text-[#594B75] mt-0.5">{sec.description}</p>
                      </div>
                    </label>

                    {state.enabled && (
                      <div className="mt-3 pl-7 flex flex-wrap items-center gap-3 text-xs">
                        <label className="flex items-center gap-1.5 text-[#332255]">
                          <span>Timer (min)</span>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            value={state.minutes}
                            onChange={(e) =>
                              setSelectedSections((prev) => ({
                                ...prev,
                                [sec.key]: {
                                  ...prev[sec.key],
                                  minutes: Math.min(120, Math.max(1, Number(e.target.value) || 1)),
                                },
                              }))
                            }
                            className="w-16 px-2 py-1 font-mono rounded border border-[#D9CCF0] bg-[#FAF8FD] text-[#1E1138]"
                          />
                        </label>
                        {!isEssay ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="flex items-center gap-1.5 text-[#332255]">
                              <span>Questions</span>
                              <input
                                type="number"
                                min={1}
                                max={200}
                                value={state.questionCount}
                                onChange={(e) =>
                                  setSelectedSections((prev) => ({
                                    ...prev,
                                    [sec.key]: {
                                      ...prev[sec.key],
                                      questionCount: Math.min(200, Math.max(1, Number(e.target.value) || 1)),
                                    },
                                  }))
                                }
                                className="w-16 px-2 py-1 font-mono rounded border border-[#D9CCF0] bg-[#FAF8FD] text-[#1E1138]"
                              />
                            </label>
                            <span
                              className={`font-mono text-[0.7rem] tabular-nums ${
                                state.questionCount > (availableBySection[sec.key] || 0)
                                  ? 'text-[#7E22CE]'
                                  : 'text-[#72648E]'
                              }`}
                            >
                              of {availableBySection[sec.key] || 0} available
                            </span>
                            {previewSummary.parsedLimit !== null &&
                              (previewSummary.effectiveBySection[sec.key] ?? 0) <
                                Math.min(state.questionCount, availableBySection[sec.key] || 0) && (
                                <span className="font-mono text-[0.7rem] text-[#5B21B6] tabular-nums">
                                  → {previewSummary.effectiveBySection[sec.key]} after cap
                                </span>
                              )}
                          </div>
                        ) : (
                          <select
                            value={essayPromptId}
                            onChange={(e) => setEssayPromptId(e.target.value)}
                            className="px-2 py-1 rounded border border-[#D9CCF0] bg-[#FAF8FD] text-[#1E1138] text-xs"
                          >
                            {essays.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.difficulty}: {p.title}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {createError && (
            <p className="text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FCA5A5] rounded-lg px-4 py-2.5" role="alert">
              {createError}
            </p>
          )}
          {createdSuccessTest && (
            <div className="rounded-xl bg-[#ECFDF5] border border-[#6EE7B7] px-4 py-3 text-sm text-[#065F46]">
              Published <span className="font-semibold">{createdSuccessTest.title}</span> with share code{' '}
              <span className="font-mono font-bold text-[#065F46]">{createdSuccessTest.code}</span>.
            </div>
          )}

          <div className="rounded-xl border border-[#E6DCF5] bg-[#FAF8FD] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
              <div>
                <span className="block text-[#72648E] uppercase font-mono tracking-wider text-[0.65rem]">
                  Join Code
                </span>
                <span className="font-mono text-sm font-bold text-[#5B21B6] tracking-wider">
                  {autoCode ? generatedCode || 'AUTO' : customCode || 'CUSTOM'}
                </span>
              </div>
              <div>
                <span className="block text-[#72648E] uppercase font-mono tracking-wider text-[0.65rem]">
                  Questions
                </span>
                <span className="font-mono text-sm font-bold text-[#1E1138] tabular-nums">
                  {previewSummary.effectiveMcqCount} MCQ
                  {previewSummary.essayEnabled ? ' + 1 Essay' : ''}
                </span>
              </div>
              <div>
                <span className="block text-[#72648E] uppercase font-mono tracking-wider text-[0.65rem]">
                  Sections
                </span>
                <span className="font-mono text-sm font-bold text-[#1E1138] tabular-nums">
                  {previewSummary.activeSectionCount}
                </span>
              </div>
              <div>
                <span className="block text-[#72648E] uppercase font-mono tracking-wider text-[0.65rem]">
                  Duration
                </span>
                <span className="font-mono text-sm font-bold text-[#1E1138] tabular-nums">
                  {previewSummary.totalMinutes} min
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                onClick={() => setTab('tests')}
                className="px-4 py-2.5 text-sm font-semibold text-[#332255] hover:bg-[#F3EEFB] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {creating ? 'Publishing...' : 'Publish Assessment'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: STUDENT RESPONSES */}
      {tab === 'responses' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={filterCode}
                onChange={(e) => setFilterCode(e.target.value)}
                aria-label="Filter responses by test"
                className="px-3.5 py-2 text-sm rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138]"
              >
                <option value="">All assessments</option>
                {tests.map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.code} — {t.title}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-4 h-4 text-[#72648E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchStudent}
                  onChange={(e) => setSearchStudent(e.target.value)}
                  placeholder="Search name, VH no, dept, or mail..."
                  className="pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138] placeholder:text-[#72648E]"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={filteredSubmissions.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1E1138] bg-white border border-[#E6DCF5] hover:bg-[#F3EEFB] rounded-lg disabled:opacity-40 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>

          <div className="bg-white rounded-xl border border-[#E6DCF5] overflow-hidden">
            {loadingSubs ? (
              <div className="p-10 text-center text-sm text-[#594B75]">
                Loading student submissions...
              </div>
            ) : filteredSubmissions.length === 0 ? (
              <div className="p-12 text-center">
                <p className="font-display text-2xl font-bold text-[#1E1138]">
                  No student responses yet
                </p>
                <p className="mt-1 text-sm text-[#594B75]">
                  Share a test code link from the Published Tests tab to collect student attempts here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E6DCF5] bg-[#FAF8FD] text-xs font-mono uppercase tracking-wider text-[#594B75]">
                      <th className="py-3.5 px-5">Student</th>
                      <th className="py-3.5 px-5">Code</th>
                      <th className="py-3.5 px-5 text-right">Overall</th>
                      <th className="py-3.5 px-5 text-right">MCQ</th>
                      <th className="py-3.5 px-5 text-right">Essay</th>
                      <th className="py-3.5 px-5 text-right">Time</th>
                      <th className="py-3.5 px-5">Submitted</th>
                      <th className="py-3.5 px-5 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EEFB] text-sm">
                    {filteredSubmissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[#FAF8FD]">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-[#1E1138]">{sub.studentName}</p>
                          <p className="text-xs text-[#72648E]">
                            {[sub.rollNumber, sub.department, sub.studentEmail].filter(Boolean).join(' · ') || 'No details provided'}
                          </p>
                        </td>
                        <td className="py-3.5 px-5 font-mono text-xs text-[#5B21B6] font-bold">
                          {sub.testCode}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono font-bold text-[#1E1138] tabular-nums">
                          {sub.overallScore}%
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono text-[#594B75] tabular-nums">
                          {sub.mcqCorrect}/{sub.mcqTotal}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono text-[#594B75] tabular-nums">
                          {sub.essayScore !== null ? `${sub.essayScore}/100` : '—'}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono text-[#594B75] tabular-nums">
                          {formatDuration(sub.totalTimeSeconds)}
                        </td>
                        <td className="py-3.5 px-5 text-xs text-[#594B75] tabular-nums">
                          {new Date(sub.submittedAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => openInspector(sub)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#5B21B6] hover:bg-[#EFE8FA] rounded-md"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Share Link Card Modal */}
      {shareModalTest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1138]/45 backdrop-blur-[3px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-2xl border border-[#E6DCF5] shadow-2xl p-6 space-y-5 animate-pop-in">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[0.68rem] uppercase tracking-wider text-[#5B21B6] font-bold">
                  Share with students
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-[#1E1138]">
                  {shareModalTest.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareModalTest(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#594B75] hover:bg-[#F3EEFB]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#FAF8FD] border border-[#E6DCF5] p-5 text-center">
              <p className="text-xs text-[#72648E]">Assessment Join Code</p>
              <p className="mt-1 font-mono text-4xl font-bold tracking-widest text-[#5B21B6]">
                {shareModalTest.code}
              </p>
              <p className="mt-2 text-xs text-[#594B75]">
                {shareModalTest.difficulty} · {shareModalTest.totalQuestions} items · {shareModalTest.totalMinutes} min
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#1E1138] mb-1">Direct Student Link</p>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={buildShareUrl(window.location.origin, shareModalTest.code, {
                    test: shareModalTest,
                    questionMap,
                    passageMap,
                    essayMap,
                    customQuestionIds,
                  })}
                  className="flex-1 px-3 py-2 font-mono text-xs rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#332255]"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'modal_link',
                      buildShareUrl(window.location.origin, shareModalTest.code, {
                        test: shareModalTest,
                        questionMap,
                        passageMap,
                        essayMap,
                        customQuestionIds,
                      })
                    )
                  }
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg whitespace-nowrap"
                >
                  {copiedId === 'modal_link' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="mt-2 text-[11px] text-[#72648E] leading-relaxed">
                Always share this full Direct Student Link so students on any device automatically load custom questions.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                handleCopy(
                  'modal_msg',
                  `Attend "${shareModalTest.title}" on Verbal Ability!\nJoin Code: ${shareModalTest.code}\nDirect Link: ${buildShareUrl(window.location.origin, shareModalTest.code, {
                    test: shareModalTest,
                    questionMap,
                    passageMap,
                    essayMap,
                    customQuestionIds,
                  })}\nEnter your Name, VH Number, and Department to start.`
                )
              }
              className="w-full py-2.5 text-sm font-semibold text-[#1E1138] bg-[#F3EEFB] border border-[#E6DCF5] hover:bg-[#E1D6F2] rounded-lg"
            >
              {copiedId === 'modal_msg' ? 'Invite message copied!' : 'Copy WhatsApp / Classroom Invite Message'}
            </button>
          </div>
        </div>
      )}

      {/* Response Inspector Drawer */}
      {selectedSubmission && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#1E1138]/45 backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl h-full bg-white shadow-2xl border-l border-[#E6DCF5] flex flex-col">
            <div className="px-6 py-5 border-b border-[#E6DCF5] flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#5B21B6] font-mono font-bold">
                  {selectedSubmission.testCode} · {selectedSubmission.testTitle}
                </p>
                <h3 className="mt-1 font-display text-3xl font-bold text-[#1E1138]">
                  {selectedSubmission.studentName}
                </h3>
                <p className="text-xs text-[#594B75] mt-0.5">
                  {[
                    selectedSubmission.rollNumber && `VH: ${selectedSubmission.rollNumber}`,
                    selectedSubmission.department,
                    selectedSubmission.studentEmail,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Student record'}
                </p>
                <p className="text-xs text-[#72648E] mt-0.5 tabular-nums">
                  Overall {selectedSubmission.overallScore}% · MCQ {selectedSubmission.mcqCorrect}/{selectedSubmission.mcqTotal} · Time {formatDuration(selectedSubmission.totalTimeSeconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#594B75] hover:bg-[#F3EEFB]"
                aria-label="Close response inspector"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="rounded-xl bg-[#FAF8FD] border border-[#E6DCF5] p-4 space-y-3">
                <p className="text-sm font-semibold text-[#1E1138]">
                  Instructor Appreciation &amp; Essay Grading
                </p>
                <textarea
                  rows={2}
                  value={feedbackDraft}
                  onChange={(e) => setFeedbackDraft(e.target.value)}
                  placeholder="Write a brief encouraging note or coaching tip for this student..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {selectedSubmission.essay ? (
                    <label className="flex items-center gap-2 text-xs text-[#332255]">
                      <span>Essay Score Override (0–100):</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={essayOverrideDraft}
                        onChange={(e) => setEssayOverrideDraft(e.target.value)}
                        className="w-20 px-2 py-1 font-mono rounded border border-[#D9CCF0] bg-white text-[#1E1138]"
                      />
                    </label>
                  ) : (
                    <span className="text-xs text-[#72648E]">Objective test (no essay)</span>
                  )}
                  <button
                    type="button"
                    disabled={savingFeedback}
                    onClick={handleSaveFeedback}
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg disabled:opacity-60"
                  >
                    {savingFeedback ? 'Saving...' : 'Save feedback'}
                  </button>
                </div>
                {feedbackSavedMsg && (
                  <p className="text-xs text-[#047857] font-semibold">{feedbackSavedMsg}</p>
                )}
              </div>

              {selectedSubmission.essay && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#594B75]">
                    <span className="font-semibold text-[#1E1138]">
                      Essay Response ({essayMap[selectedSubmission.essay.promptId]?.title || 'Prompt'})
                    </span>
                    <span className="font-mono tabular-nums">
                      {selectedSubmission.essay.wordCount} words · Score {selectedSubmission.essay.finalScore}/100
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#E6DCF5] bg-[#FAF8FD] p-4 text-sm text-[#1E1138] whitespace-pre-wrap leading-relaxed">
                    {selectedSubmission.essay.text || 'No essay text entered.'}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-sm font-semibold text-[#1E1138]">
                  Question-by-question responses
                </p>
                {selectedSubmission.responses.map((resp, idx) => {
                  const q = questionMap[resp.questionId];
                  if (!q) return null;
                  return (
                    <div
                      key={resp.questionId}
                      className="rounded-xl border border-[#E6DCF5] bg-[#FAF8FD] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#72648E]">
                          #{idx + 1} · {resp.difficulty} · {resp.timeSpentSeconds}s
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            resp.isCorrect ? 'text-[#047857]' : 'text-[#DC2626]'
                          }`}
                        >
                          {resp.isCorrect ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" /> Incorrect
                            </>
                          )}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#1E1138]">{q.prompt}</p>
                      <p className="text-xs text-[#594B75]">
                        Student picked:{' '}
                        <span className="font-semibold text-[#1E1138]">
                          {resp.selectedIndex !== null
                            ? `${String.fromCharCode(65 + resp.selectedIndex)}. ${q.options[resp.selectedIndex]}`
                            : 'Skipped'}
                        </span>
                      </p>
                      {!resp.isCorrect && (
                        <p className="text-xs text-[#047857]">
                          Answer: {String.fromCharCode(65 + q.correctIndex)}. {q.options[q.correctIndex]}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
