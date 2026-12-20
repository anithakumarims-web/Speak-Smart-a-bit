import React from 'react';
import { ArrowRight, Flame, Trophy } from 'lucide-react';
import type { AssessmentTest, LeaderboardEntry } from '../types.ts';
import { formatDuration } from '../utils/rewards.ts';

interface LeaderboardViewProps {
  tests: AssessmentTest[];
  onStartDaily: () => void;
}

const DIFF_FILTERS = ['All', 'Basic', 'Moderate', 'Advanced', 'Mixed'] as const;
const MASTERY_SEAL_URL = '/src/assets/images/va_purple_mastery_seal_1797701370981.jpg';

export function LeaderboardView({ tests, onStartDaily }: LeaderboardViewProps) {
  const [entries, setEntries] = React.useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [selectedCode, setSelectedCode] = React.useState('');
  const [selectedDifficulty, setSelectedDifficulty] = React.useState<string>('All');

  const fetchBoard = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (selectedCode) params.set('code', selectedCode);
      if (selectedDifficulty !== 'All') params.set('difficulty', selectedDifficulty);
      const res = await fetch(`/api/leaderboard?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load leaderboard');
      const data = await res.json();
      setEntries(data.entries || []);
    } catch {
      setError('Could not load leaderboard rankings right now.');
    } finally {
      setLoading(false);
    }
  }, [selectedCode, selectedDifficulty]);

  React.useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  const topThree = entries.slice(0, 3);

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-8 space-y-7 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#5B21B6]">
            Live Rankings
          </p>
          <h1 className="font-display text-4xl sm:text-[2.75rem] font-semibold text-[#1E1138] leading-tight mt-1">
            Leaderboard
          </h1>
          <p className="mt-1.5 text-sm text-[#594B75]">
            Ranked by overall score, then MCQ accuracy, then fastest completion time.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchBoard}
          className="px-4 py-2 text-xs font-semibold text-[#1E1138] bg-white border border-[#E6DCF5] hover:bg-[#F3EEFB] rounded-lg"
        >
          Refresh rankings
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6DCF5]">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E6DCF5] rounded-lg overflow-x-auto">
          {DIFF_FILTERS.map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => setSelectedDifficulty(diff)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedDifficulty === diff
                  ? 'bg-[#5B21B6] text-white'
                  : 'text-[#594B75] hover:text-[#1E1138] hover:bg-[#F3EEFB]'
              }`}
            >
              {diff}
            </button>
          ))}
        </div>

        <select
          value={selectedCode}
          onChange={(e) => setSelectedCode(e.target.value)}
          aria-label="Filter by assessment code"
          className="px-3.5 py-2 text-sm rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
        >
          <option value="">All assessments</option>
          {tests.map((t) => (
            <option key={t.id} value={t.code}>
              {t.code} — {t.title}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-[#E6DCF5] p-12 text-center text-sm text-[#594B75]">
          Loading rankings...
        </div>
      ) : entries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E6DCF5] p-10 sm:p-12 text-center max-w-2xl mx-auto">
          <div className="w-24 h-24 rounded-2xl overflow-hidden border border-[#E6DCF5] bg-[#F3EEFB] mx-auto mb-5">
            <img
              src={MASTERY_SEAL_URL}
              alt="Sculpted brushed-brass fountain-nib and laurel honors seal"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <h2 className="font-display text-3xl font-semibold text-[#1E1138]">
            The top spot is open
          </h2>
          <p className="mt-2 text-sm text-[#594B75] max-w-md mx-auto leading-relaxed">
            No student has submitted for this filter yet. Take the Daily Sprint now to claim Rank #1 and earn the first honors seal.
          </p>
          <button
            type="button"
            onClick={onStartDaily}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors"
          >
            Claim Rank #1
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {topThree.map((entry, idx) => (
              <div
                key={entry.submissionId}
                className={`rounded-xl border p-6 flex flex-col justify-between bg-white ${
                  idx === 0
                    ? 'border-[#7E22CE] shadow-[0_6px_24px_rgba(91,33,182,0.14)]'
                    : 'border-[#E6DCF5]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-mono font-semibold inline-flex items-center gap-1.5 ${
                        idx === 0 ? 'text-[#7E22CE]' : 'text-[#594B75]'
                      }`}
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      Rank #{idx + 1}
                    </span>
                    <span className="font-mono text-[#5B21B6] font-semibold">{entry.testCode}</span>
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-[#1E1138] truncate">
                    {entry.studentName}
                  </h2>
                  <p className="text-xs text-[#594B75] mt-0.5 truncate">
                    {entry.badgeTitle}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#F3EEFB] flex items-baseline justify-between">
                  <span className="font-display text-4xl font-semibold text-[#1E1138] tabular-nums">
                    {entry.overallScore}%
                  </span>
                  <span className="text-xs text-[#594B75] font-mono tabular-nums inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#7E22CE]" />
                    {entry.peakCombo}× · {formatDuration(entry.totalTimeSeconds)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Full Ranking Table */}
          <div className="bg-white rounded-xl border border-[#E6DCF5] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E6DCF5] bg-[#FAF8FD] text-xs font-mono uppercase tracking-wider text-[#594B75]">
                    <th className="py-3.5 px-5">Rank</th>
                    <th className="py-3.5 px-5">Student</th>
                    <th className="py-3.5 px-5">Code</th>
                    <th className="py-3.5 px-5">Tier</th>
                    <th className="py-3.5 px-5 text-right">Score</th>
                    <th className="py-3.5 px-5 text-right">Accuracy</th>
                    <th className="py-3.5 px-5 text-right">Streak</th>
                    <th className="py-3.5 px-5 text-right">Time</th>
                    <th className="py-3.5 px-5 text-right">XP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EEFB] text-sm">
                  {entries.map((entry, idx) => (
                    <tr key={entry.submissionId} className="hover:bg-[#FAF8FD] transition-colors">
                      <td className="py-3.5 px-5 font-mono font-semibold text-[#5B21B6] tabular-nums">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#1E1138]">{entry.studentName}</p>
                        <p className="text-xs text-[#72648E]">
                          {[entry.badgeTitle, entry.rollNumber, entry.department]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 font-mono text-xs text-[#594B75]">
                        {entry.testCode}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#594B75]">
                        {entry.difficulty}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-semibold text-[#1E1138] tabular-nums">
                        {entry.overallScore}%
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-[#594B75] tabular-nums">
                        {entry.mcqAccuracy}%
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-[#7E22CE] tabular-nums">
                        {entry.peakCombo}×
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-[#594B75] tabular-nums">
                        {formatDuration(entry.totalTimeSeconds)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-[#059669] tabular-nums">
                        +{entry.xpEarned}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
