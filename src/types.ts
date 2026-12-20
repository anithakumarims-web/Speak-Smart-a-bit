export type Difficulty = 'Basic' | 'Moderate' | 'Advanced';

export type DifficultyFilter = Difficulty | 'Mixed';

export type SectionKey =
  | 'parts_of_speech'
  | 'tenses'
  | 'verbs'
  | 'voices'
  | 'sentence_correction'
  | 'speeches'
  | 'reading_comprehension'
  | 'essay_writing';

export interface SectionMeta {
  key: SectionKey;
  label: string;
  shortLabel: string;
  description: string;
  defaultMinutes: number;
  pointsPerItem: number;
}

export interface ReadingPassage {
  id: string;
  title: string;
  difficulty: Difficulty;
  sourceNote: string;
  body: string[];
}

export interface McqQuestion {
  id: string;
  section: Exclude<SectionKey, 'essay_writing'>;
  difficulty: Difficulty;
  prompt: string;
  passageId?: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  microPraise: string;
}

export interface EssayPrompt {
  id: string;
  difficulty: Difficulty;
  title: string;
  prompt: string;
  minWords: number;
  recommendedWords: number;
  rubricFocus: string[];
  sampleKeywords: string[];
}

export interface DailyRiddle {
  id: string;
  category: string;
  teaser: string;
  sentence: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  revealNote: string;
  curiosityFact: string;
}

export interface TestSectionConfig {
  key: SectionKey;
  label: string;
  durationSeconds: number;
  questionIds: string[];
  essayPromptId?: string;
}

export interface AssessmentTest {
  id: string;
  code: string;
  title: string;
  description: string;
  difficulty: DifficultyFilter;
  createdBy: string;
  teacherNote?: string;
  createdAt: string;
  isDailyChallenge?: boolean;
  sections: TestSectionConfig[];
  totalQuestions: number;
  totalMinutes: number;
  submissionCount?: number;
  avgScore?: number;
}

export interface QuestionResponse {
  questionId: string;
  section: Exclude<SectionKey, 'essay_writing'>;
  difficulty: Difficulty;
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  flagged: boolean;
  timeSpentSeconds: number;
}

export interface EssayCriterionScore {
  name: string;
  score: number;
  maxScore: number;
  note: string;
}

export interface EssayEvaluation {
  promptId: string;
  text: string;
  wordCount: number;
  sentenceCount: number;
  paragraphCount: number;
  uniqueWordRatio: number;
  transitionCount: number;
  transitionsFound: string[];
  autoScore: number;
  finalScore: number;
  criteria: EssayCriterionScore[];
  appreciationNote: string;
  improvementTip: string;
}

export interface SectionResult {
  key: SectionKey;
  label: string;
  correct: number;
  total: number;
  accuracy: number;
  timeSpentSeconds: number;
  allocatedSeconds: number;
}

export interface DifficultyResult {
  difficulty: Difficulty;
  correct: number;
  total: number;
  accuracy: number;
}

export interface SubmissionRecord {
  id: string;
  testId: string;
  testCode: string;
  testTitle: string;
  studentName: string;
  studentEmail?: string;
  rollNumber?: string;
  department?: string;
  difficulty: DifficultyFilter;
  submittedAt: string;
  mcqCorrect: number;
  mcqTotal: number;
  mcqAccuracy: number;
  essayScore: number | null;
  overallScore: number;
  xpEarned: number;
  peakCombo: number;
  totalTimeSeconds: number;
  avgSecondsPerQuestion: number;
  badgeTitle: string;
  appreciationHeadline: string;
  appreciationMessage: string;
  sectionResults: SectionResult[];
  difficultyResults: DifficultyResult[];
  responses: QuestionResponse[];
  essay: EssayEvaluation | null;
  teacherFeedback?: string;
  teacherEssayOverride?: number | null;
  rank?: number;
  totalParticipants?: number;
}

export interface LeaderboardEntry {
  submissionId: string;
  studentName: string;
  rollNumber?: string;
  department?: string;
  testCode: string;
  testTitle: string;
  difficulty: DifficultyFilter;
  overallScore: number;
  mcqAccuracy: number;
  xpEarned: number;
  peakCombo: number;
  totalTimeSeconds: number;
  badgeTitle: string;
  submittedAt: string;
}

export interface LocalProfile {
  studentName: string;
  rollNumber: string;
  department: string;
  studentEmail: string;
  streakDays: number;
  lastActiveDate: string;
  totalXp: number;
  testsCompleted: number;
  solvedRiddleDates: string[];
  soundEnabled: boolean;
}
