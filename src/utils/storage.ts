import type { LocalProfile } from '../types.ts';
import { getTodayDateKey } from './rewards.ts';

const PROFILE_KEY = 'verbal_ability_profile_v1';
const LEGACY_PROFILE_KEYS = [
  'verbal_game_profile_v1',
  'articraft_profile_v1',
  'verbify_profile_v1',
  'wordpulse_profile_v1',
  'lexicon_arena_profile_v1',
];

const DEFAULT_PROFILE: LocalProfile = {
  studentName: '',
  rollNumber: '',
  department: '',
  studentEmail: '',
  streakDays: 0,
  lastActiveDate: '',
  totalXp: 0,
  testsCompleted: 0,
  solvedRiddleDates: [],
  soundEnabled: true,
};

export function loadLocalProfile(): LocalProfile {
  try {
    const raw =
      localStorage.getItem(PROFILE_KEY) ||
      LEGACY_PROFILE_KEYS.map((k) => localStorage.getItem(k)).find(Boolean) ||
      null;
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<LocalProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      solvedRiddleDates: Array.isArray(parsed.solvedRiddleDates)
        ? parsed.solvedRiddleDates
        : [],
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveLocalProfile(profile: LocalProfile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function registerDailyActivity(
  profile: LocalProfile,
  xpDelta: number,
  options?: { completedTest?: boolean; solvedRiddleDate?: string }
): LocalProfile {
  const today = getTodayDateKey();
  let streakDays = profile.streakDays;

  if (profile.lastActiveDate !== today) {
    if (!profile.lastActiveDate) {
      streakDays = 1;
    } else {
      const prev = new Date(`${profile.lastActiveDate}T00:00:00`);
      const curr = new Date(`${today}T00:00:00`);
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      streakDays = diffDays === 1 ? Math.max(1, streakDays + 1) : 1;
    }
  }

  const solvedDates = new Set(profile.solvedRiddleDates);
  if (options?.solvedRiddleDate) {
    solvedDates.add(options.solvedRiddleDate);
  }

  const next: LocalProfile = {
    ...profile,
    streakDays,
    lastActiveDate: today,
    totalXp: profile.totalXp + xpDelta,
    testsCompleted: profile.testsCompleted + (options?.completedTest ? 1 : 0),
    solvedRiddleDates: Array.from(solvedDates).slice(-60),
  };

  saveLocalProfile(next);
  return next;
}

export function getMasteryRank(xp: number): { label: string; nextXp: number; progress: number } {
  const tiers = [
    { label: 'Explorer', min: 0, max: 200 },
    { label: 'Wordsmith', min: 200, max: 550 },
    { label: 'Grammarian', min: 550, max: 1100 },
    { label: 'Rhetorician', min: 1100, max: 1900 },
    { label: 'Lexicographer', min: 1900, max: 3000 },
  ];
  const current = tiers.find((t) => xp < t.max) || tiers[tiers.length - 1];
  const span = Math.max(1, current.max - current.min);
  const progress = Math.min(100, Math.round(((xp - current.min) / span) * 100));
  return { label: current.label, nextXp: current.max, progress };
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  }
}
