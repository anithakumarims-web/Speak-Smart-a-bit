import React from 'react';
import { ArrowRight, Clock, Layers, Search, X } from 'lucide-react';
import type {
  AssessmentTest,
  EssayPrompt,
  LocalProfile,
  McqQuestion,
  ReadingPassage,
} from '../types.ts';
import { decodePortableTestBundle } from '../utils/shareLink.ts';

export interface HydratedBankPayload {
  questions?: McqQuestion[];
  passages?: ReadingPassage[];
  essays?: EssayPrompt[];
  customQuestionIds?: string[];
}

interface JoinCodeModalProps {
  open: boolean;
  initialCode?: string;
  initialShareToken?: string;
  preselectedTest?: AssessmentTest | null;
  availableTests?: AssessmentTest[];
  profile: LocalProfile;
  onClose: () => void;
  onTestHydrated?: (payload?: HydratedBankPayload) => void;
  onStartExam: (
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

export function JoinCodeModal({
  open,
  initialCode = '',
  initialShareToken = '',
  preselectedTest = null,
  availableTests = [],
  profile,
  onClose,
  onTestHydrated,
  onStartExam,
}: JoinCodeModalProps) {
  const [code, setCode] = React.useState(initialCode);
  const [foundTest, setFoundTest] = React.useState<AssessmentTest | null>(preselectedTest);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const [studentName, setStudentName] = React.useState(profile.studentName);
  const [rollNumber, setRollNumber] = React.useState(profile.rollNumber);
  const [department, setDepartment] = React.useState(profile.department || '');
  const [studentEmail, setStudentEmail] = React.useState(profile.studentEmail);
  const [instantFeedback, setInstantFeedback] = React.useState(true);

  const quickCodes = React.useMemo(() => {
    const list = availableTests.map((t) => t.code.toUpperCase());
    if (list.length === 0) return ['SPR101', 'BAS204', 'MOD510', 'ADV809'];
    return Array.from(new Set(list)).slice(0, 6);
  }, [availableTests]);

  const [hydratedPayload, setHydratedPayload] = React.useState<HydratedBankPayload | undefined>(undefined);

  const lookupCode = React.useCallback(async (targetCode?: string, shareToken?: string) => {
    const clean = (targetCode ?? code).trim().toUpperCase();
    const tokenToUse = shareToken ?? initialShareToken;
    if (!clean) {
      setError('Enter the test code shared by your instructor.');
      return;
    }
    setLoading(true);
    setError('');
    setHydratedPayload(undefined);
    const bundle = tokenToUse ? decodePortableTestBundle(tokenToUse) : null;
    try {
      const res = await fetch(`/api/tests/by-code/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (res.ok) {
        setFoundTest(data.test);
        setInstantFeedback(Boolean(data.test.isDailyChallenge || data.test.difficulty === 'Basic'));
        return;
      }

      if (res.status === 404 && bundle && bundle.test.code.trim().toUpperCase() === clean) {
        try {
          const hydrateRes = await fetch('/api/tests/hydrate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bundle),
          });
          const hydrateData = await hydrateRes.json();
          if (hydrateRes.ok && hydrateData.test) {
            const payload: HydratedBankPayload = {
              questions: hydrateData.questions,
              passages: hydrateData.passages,
              essays: hydrateData.essays,
              customQuestionIds: hydrateData.customQuestionIds,
            };
            setHydratedPayload(payload);
            setFoundTest(hydrateData.test);
            setInstantFeedback(
              Boolean(hydrateData.test.isDailyChallenge || hydrateData.test.difficulty === 'Basic')
            );
            onTestHydrated?.(payload);
            return;
          }
        } catch {
          // Fall back to direct portable bundle below.
        }
        const fallbackPayload: HydratedBankPayload = {
          questions: bundle.customQuestions,
          passages: bundle.customPassages,
          essays: bundle.customEssays,
        };
        setHydratedPayload(fallbackPayload);
        setFoundTest(bundle.test);
        setInstantFeedback(
          Boolean(bundle.test.isDailyChallenge || bundle.test.difficulty === 'Basic')
        );
        onTestHydrated?.(fallbackPayload);
        return;
      }

      setFoundTest(null);
      setError(
        data.error ||
          `No test found with code "${clean}". Double-check the code or open the full Direct Student Link shared by your instructor.`
      );
    } catch {
      if (bundle && bundle.test.code.trim().toUpperCase() === clean) {
        const fallbackPayload: HydratedBankPayload = {
          questions: bundle.customQuestions,
          passages: bundle.customPassages,
          essays: bundle.customEssays,
        };
        setHydratedPayload(fallbackPayload);
        setFoundTest(bundle.test);
        setInstantFeedback(
          Boolean(bundle.test.isDailyChallenge || bundle.test.difficulty === 'Basic')
        );
        onTestHydrated?.(fallbackPayload);
        return;
      }
      setError('Unable to reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [code, initialShareToken, onTestHydrated]);

  React.useEffect(() => {
    if (!open) return;
    setError('');
    setStudentName(profile.studentName);
    setRollNumber(profile.rollNumber);
    setDepartment(profile.department || '');
    setStudentEmail(profile.studentEmail);

    if (preselectedTest) {
      setFoundTest(preselectedTest);
      setCode(preselectedTest.code);
      setInstantFeedback(Boolean(preselectedTest.isDailyChallenge || preselectedTest.difficulty === 'Basic'));
      return;
    }

    setFoundTest(null);
    if (initialCode) {
      const upper = initialCode.toUpperCase();
      setCode(upper);
      lookupCode(upper, initialShareToken);
    } else {
      setCode('');
    }
  }, [open, initialCode, initialShareToken, preselectedTest, profile.studentName, profile.rollNumber, profile.department, profile.studentEmail]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!foundTest) {
      lookupCode();
      return;
    }
    const cleanName = studentName.trim();
    const cleanVh = rollNumber.trim().toUpperCase();
    const cleanDept = department.trim();
    const cleanEmail = studentEmail.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name so your score appears on the leaderboard.');
      return;
    }
    if (cleanVh.length < 2) {
      setError('Please enter your VH Number (e.g. VH12345).');
      return;
    }
    if (cleanDept.length < 2) {
      setError('Please enter or select your department.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid Mail ID (e.g. name@velhightech.com) or leave it blank.');
      return;
    }
    onStartExam(
      foundTest,
      {
        studentName: cleanName,
        rollNumber: cleanVh,
        department: cleanDept,
        studentEmail: cleanEmail,
        instantFeedback,
      },
      hydratedPayload
    );
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1138]/45 backdrop-blur-[3px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-modal-title"
    >
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col bg-white rounded-2xl border border-[#E6DCF5] shadow-2xl animate-pop-in overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-[#F3EEFB] shrink-0">
          <div className="min-w-0">
            <h2 id="join-modal-title" className="font-display text-[1.55rem] sm:text-[1.7rem] font-semibold text-[#1E1138] leading-tight">
              {foundTest ? foundTest.title : 'Enter assessment code'}
            </h2>
            <p className="mt-1 text-sm text-[#594B75]">
              {foundTest
                ? `${foundTest.difficulty} · ${foundTest.totalQuestions} items · ${foundTest.totalMinutes} min total`
                : 'Paste the code from your teacher or try SPR101.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#594B75] hover:bg-[#F3EEFB] hover:text-[#1E1138] shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {!preselectedTest && (
              <div>
                <label htmlFor="join-code-input" className="block text-sm font-semibold text-[#1E1138] mb-1.5">
                  Test Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="join-code-input"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12))}
                    placeholder="e.g. SPR101"
                    className="flex-1 px-4 py-2.5 font-mono text-base tracking-wider uppercase rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                  />
                  <button
                    type="button"
                    onClick={() => lookupCode()}
                    disabled={loading}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] hover:bg-[#F3EEFB] disabled:opacity-60 whitespace-nowrap"
                  >
                    <Search className="w-4 h-4 text-[#5B21B6]" />
                    {loading ? 'Checking' : 'Find'}
                  </button>
                </div>
                {!foundTest && (
                  <p className="mt-2 text-xs text-[#72648E]">
                    Available now:{' '}
                    {quickCodes.map((sample, idx) => (
                      <React.Fragment key={sample}>
                        {idx > 0 && ' · '}
                        <button
                          type="button"
                          onClick={() => {
                            setCode(sample);
                            lookupCode(sample);
                          }}
                          className="font-mono font-semibold text-[#5B21B6] hover:underline"
                        >
                          {sample}
                        </button>
                      </React.Fragment>
                    ))}
                  </p>
                )}
              </div>
            )}

            {foundTest && (
              <>
                <div className="rounded-xl bg-[#FAF8FD] border border-[#E6DCF5] p-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#594B75]">
                    <span className="font-mono font-semibold text-[#5B21B6]">
                      Code: {foundTest.code}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#72648E]" />
                      {foundTest.sections.length} timed {foundTest.sections.length === 1 ? 'section' : 'sections'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#72648E]" />
                      {foundTest.totalMinutes} min
                    </span>
                  </div>
                  <p className="text-xs text-[#594B75] leading-relaxed">
                    {foundTest.sections.map((s) => `${s.label} (${Math.max(1, Math.round(s.durationSeconds / 60))}m)`).join(' · ')}
                  </p>
                  {foundTest.teacherNote && (
                    <p className="text-xs text-[#7E22CE] font-medium pt-1.5 border-t border-[#E6DCF5]">
                      Instructor note: {foundTest.teacherNote}
                    </p>
                  )}
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label htmlFor="student-name" className="block text-sm font-semibold text-[#1E1138] mb-1">
                      Full Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="student-name"
                      type="text"
                      required
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="e.g. Kavya Nair"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="student-vh" className="block text-xs font-semibold text-[#1E1138] mb-1">
                        VH Number <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="student-vh"
                        type="text"
                        required
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                        placeholder="e.g. VH12345"
                        className="w-full px-3.5 py-2 font-mono text-sm uppercase rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:font-sans placeholder:normal-case placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                      />
                    </div>
                    <div>
                      <label htmlFor="student-dept" className="block text-xs font-semibold text-[#1E1138] mb-1">
                        Department <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="student-dept"
                        type="text"
                        list="dept-options"
                        required
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. CSE, ECE, IT"
                        className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                      />
                      <datalist id="dept-options">
                        {DEPARTMENT_SUGGESTIONS.map((dept) => (
                          <option key={dept} value={dept} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="student-email" className="block text-xs font-semibold text-[#1E1138] mb-1">
                      Mail ID <span className="text-[#72648E] font-normal">(optional)</span>
                    </label>
                    <input
                      id="student-email"
                      type="email"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      placeholder="name@velhightech.com"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
                    />
                  </div>

                  <label className="flex items-start gap-3 pt-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={instantFeedback}
                      onChange={(e) => setInstantFeedback(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-[#D0C2EA] accent-[#5B21B6]"
                    />
                    <span className="text-xs text-[#594B75] leading-relaxed">
                      <span className="font-semibold text-[#1E1138]">Instant appreciation feedback</span> — show praise, streaks, and explanations right after each answer (turn off for strict exam mode).
                    </span>
                  </label>
                </div>
              </>
            )}

            {error && (
              <p className="text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FCA5A5] rounded-lg px-3.5 py-2.5" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#F3EEFB] bg-white shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-[#594B75] hover:bg-[#F3EEFB] rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || (!foundTest && !code.trim())}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors disabled:opacity-50"
            >
              {foundTest ? (
                <>
                  Start Assessment
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                'Find Assessment'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
