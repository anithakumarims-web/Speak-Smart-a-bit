import express from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import {
  DAILY_RIDDLES,
  ESSAY_PROMPTS,
  MCQ_QUESTIONS,
  READING_PASSAGES,
  SECTION_MAP,
} from './src/data/questions.ts';
import { evaluateEssay } from './src/utils/essayEvaluator.ts';
import { computeBadgeAndPraise } from './src/utils/rewards.ts';
import type {
  AssessmentTest,
  Difficulty,
  DifficultyFilter,
  DifficultyResult,
  EssayPrompt,
  LeaderboardEntry,
  McqQuestion,
  QuestionResponse,
  ReadingPassage,
  SectionKey,
  SectionResult,
  SubmissionRecord,
  TestSectionConfig,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'portal-db.json');

interface PortalDatabase {
  tests: AssessmentTest[];
  submissions: SubmissionRecord[];
  customQuestions: McqQuestion[];
  customPassages: ReadingPassage[];
  customEssays: EssayPrompt[];
}

function getAllQuestions(db: PortalDatabase): McqQuestion[] {
  return [...db.customQuestions, ...MCQ_QUESTIONS];
}

function getAllPassages(db: PortalDatabase): ReadingPassage[] {
  return [...db.customPassages, ...READING_PASSAGES];
}

function getAllEssays(db: PortalDatabase): EssayPrompt[] {
  return [...db.customEssays, ...ESSAY_PROMPTS];
}

function buildSectionQuestionIds(
  sectionKey: Exclude<SectionKey, 'essay_writing'>,
  difficulty: DifficultyFilter,
  maxPerSection?: number,
  allQuestions: McqQuestion[] = MCQ_QUESTIONS
): string[] {
  const pool = allQuestions.filter((q) => q.section === sectionKey);
  if (difficulty === 'Mixed') {
    const selected = maxPerSection ? pool.slice(0, maxPerSection) : pool;
    return selected.map((q) => q.id);
  }
  const exact = pool.filter((q) => q.difficulty === difficulty);
  if (maxPerSection && exact.length > maxPerSection) {
    return exact.slice(0, maxPerSection).map((q) => q.id);
  }
  return exact.map((q) => q.id);
}

function buildStarterTests(): AssessmentTest[] {
  const now = new Date().toISOString();

  const dailySections: TestSectionConfig[] = [
    {
      key: 'parts_of_speech',
      label: 'Parts of Speech',
      durationSeconds: 150,
      questionIds: ['pos_b1', 'pos_m1'],
    },
    {
      key: 'tenses',
      label: 'Tenses & Aspect',
      durationSeconds: 150,
      questionIds: ['ten_b1', 'ten_m1'],
    },
    {
      key: 'verbs',
      label: 'Verbs & Agreement',
      durationSeconds: 150,
      questionIds: ['vrb_b1', 'vrb_m1'],
    },
    {
      key: 'sentence_correction',
      label: 'Sentence Correction',
      durationSeconds: 180,
      questionIds: ['cor_b2', 'cor_m1'],
    },
  ];

  const basicSections: TestSectionConfig[] = [
    {
      key: 'parts_of_speech',
      label: 'Parts of Speech',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('parts_of_speech', 'Basic'),
    },
    {
      key: 'tenses',
      label: 'Tenses & Aspect',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('tenses', 'Basic'),
    },
    {
      key: 'verbs',
      label: 'Verbs & Agreement',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('verbs', 'Basic'),
    },
    {
      key: 'voices',
      label: 'Active & Passive Voice',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('voices', 'Basic'),
    },
    {
      key: 'speeches',
      label: 'Direct & Indirect Speech',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('speeches', 'Basic'),
    },
    {
      key: 'reading_comprehension',
      label: 'Reading Comprehension',
      durationSeconds: 300,
      questionIds: buildSectionQuestionIds('reading_comprehension', 'Basic'),
    },
    {
      key: 'essay_writing',
      label: 'Essay Writing',
      durationSeconds: 420,
      questionIds: [],
      essayPromptId: 'ess_basic',
    },
  ];

  const moderateSections: TestSectionConfig[] = [
    {
      key: 'parts_of_speech',
      label: 'Parts of Speech',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('parts_of_speech', 'Moderate'),
    },
    {
      key: 'tenses',
      label: 'Tenses & Aspect',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('tenses', 'Moderate'),
    },
    {
      key: 'verbs',
      label: 'Verbs & Agreement',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('verbs', 'Moderate'),
    },
    {
      key: 'voices',
      label: 'Active & Passive Voice',
      durationSeconds: 210,
      questionIds: buildSectionQuestionIds('voices', 'Moderate'),
    },
    {
      key: 'sentence_correction',
      label: 'Sentence Correction',
      durationSeconds: 240,
      questionIds: buildSectionQuestionIds('sentence_correction', 'Moderate'),
    },
    {
      key: 'speeches',
      label: 'Direct & Indirect Speech',
      durationSeconds: 210,
      questionIds: buildSectionQuestionIds('speeches', 'Moderate'),
    },
    {
      key: 'reading_comprehension',
      label: 'Reading Comprehension',
      durationSeconds: 360,
      questionIds: buildSectionQuestionIds('reading_comprehension', 'Moderate'),
    },
    {
      key: 'essay_writing',
      label: 'Essay Writing',
      durationSeconds: 540,
      questionIds: [],
      essayPromptId: 'ess_moderate',
    },
  ];

  const advancedSections: TestSectionConfig[] = [
    {
      key: 'parts_of_speech',
      label: 'Parts of Speech',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('parts_of_speech', 'Advanced'),
    },
    {
      key: 'tenses',
      label: 'Tenses & Aspect',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('tenses', 'Advanced'),
    },
    {
      key: 'verbs',
      label: 'Verbs & Agreement',
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds('verbs', 'Advanced'),
    },
    {
      key: 'voices',
      label: 'Active & Passive Voice',
      durationSeconds: 210,
      questionIds: buildSectionQuestionIds('voices', 'Advanced'),
    },
    {
      key: 'sentence_correction',
      label: 'Sentence Correction',
      durationSeconds: 240,
      questionIds: buildSectionQuestionIds('sentence_correction', 'Advanced'),
    },
    {
      key: 'speeches',
      label: 'Direct & Indirect Speech',
      durationSeconds: 210,
      questionIds: buildSectionQuestionIds('speeches', 'Advanced'),
    },
    {
      key: 'reading_comprehension',
      label: 'Reading Comprehension',
      durationSeconds: 420,
      questionIds: buildSectionQuestionIds('reading_comprehension', 'Advanced'),
    },
    {
      key: 'essay_writing',
      label: 'Essay Writing',
      durationSeconds: 600,
      questionIds: [],
      essayPromptId: 'ess_advanced',
    },
  ];

  const summarize = (sections: TestSectionConfig[]) => ({
    totalQuestions: sections.reduce(
      (sum, s) => sum + s.questionIds.length + (s.essayPromptId ? 1 : 0),
      0
    ),
    totalMinutes: Math.max(
      1,
      Math.round(sections.reduce((sum, s) => sum + s.durationSeconds, 0) / 60)
    ),
  });

  return [
    {
      id: 'test_daily_sprint',
      code: 'SPR101',
      title: 'Daily Verbal Warm-Up Sprint',
      description:
        'A crisp 10-minute timed sprint mixing Basic and Moderate grammar essentials to spark your daily streak.',
      difficulty: 'Mixed',
      createdBy: 'Faculty Desk',
      teacherNote: 'Complete in one sitting to unlock your daily combo multiplier.',
      createdAt: now,
      isDailyChallenge: true,
      sections: dailySections,
      ...summarize(dailySections),
    },
    {
      id: 'test_basic_track',
      code: 'BAS204',
      title: 'Foundations of Verbal Ability',
      description:
        'Full Basic-level assessment across parts of speech, tenses, verbs, voices, speech, reading comprehension, and essay writing.',
      difficulty: 'Basic',
      createdBy: 'Faculty Desk',
      teacherNote: 'Focus on accuracy over speed — read every option before confirming.',
      createdAt: now,
      sections: basicSections,
      ...summarize(basicSections),
    },
    {
      id: 'test_moderate_track',
      code: 'MOD510',
      title: 'Placement Readiness Mock',
      description:
        'Moderate-tier diagnostic featuring conditionals, parallel structure, passive transformations, analytical reading, and persuasive writing.',
      difficulty: 'Moderate',
      createdBy: 'Faculty Desk',
      teacherNote: 'Section timers auto-advance when time expires.',
      createdAt: now,
      sections: moderateSections,
      ...summarize(moderateSections),
    },
    {
      id: 'test_advanced_track',
      code: 'ADV809',
      title: 'Mastery Rhetoric & Syntax Challenge',
      description:
        'Advanced track testing cleft syntax, mandative subjunctives, inversion, nuanced inference, and argumentative essay craft.',
      difficulty: 'Advanced',
      createdBy: 'Faculty Desk',
      teacherNote: 'Designed to stretch top performers and sharpen exam poise.',
      createdAt: now,
      sections: advancedSections,
      ...summarize(advancedSections),
    },
  ];
}

function ensureDb(): PortalDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seeded: PortalDatabase = {
      tests: buildStarterTests(),
      submissions: [],
      customQuestions: [],
      customPassages: [],
      customEssays: [],
    };
    writeDb(seeded);
    return seeded;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PortalDatabase>;
    if (!Array.isArray(parsed.tests) || !Array.isArray(parsed.submissions)) {
      throw new Error('Malformed db');
    }
    return {
      tests: parsed.tests,
      submissions: parsed.submissions,
      customQuestions: Array.isArray(parsed.customQuestions) ? parsed.customQuestions : [],
      customPassages: Array.isArray(parsed.customPassages) ? parsed.customPassages : [],
      customEssays: Array.isArray(parsed.customEssays) ? parsed.customEssays : [],
    };
  } catch {
    const seeded: PortalDatabase = {
      tests: buildStarterTests(),
      submissions: [],
      customQuestions: [],
      customPassages: [],
      customEssays: [],
    };
    writeDb(seeded);
    return seeded;
  }
}

function writeDb(db: PortalDatabase) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function generateJoinCode(existingCodes: Set<string>): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 3; i++) {
      code += letters[Math.floor(Math.random() * letters.length)];
    }
    for (let i = 0; i < 3; i++) {
      code += digits[Math.floor(Math.random() * digits.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `VX${Math.floor(1000 + Math.random() * 8999)}`;
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function computeTestStats(test: AssessmentTest, submissions: SubmissionRecord[]) {
  const matches = submissions.filter((s) => s.testId === test.id);
  const avgScore =
    matches.length > 0
      ? Math.round(matches.reduce((sum, s) => sum + s.overallScore, 0) / matches.length)
      : undefined;
  return {
    ...test,
    submissionCount: matches.length,
    avgScore,
  };
}

function buildLeaderboard(
  submissions: SubmissionRecord[],
  filters: { code?: string; difficulty?: string; limit?: number }
): LeaderboardEntry[] {
  let list = [...submissions];
  if (filters.code) {
    const codeUpper = filters.code.trim().toUpperCase();
    list = list.filter((s) => s.testCode.toUpperCase() === codeUpper);
  }
  if (filters.difficulty && filters.difficulty !== 'All') {
    list = list.filter((s) => s.difficulty === filters.difficulty);
  }

  list.sort((a, b) => {
    if (b.overallScore !== a.overallScore) return b.overallScore - a.overallScore;
    if (b.mcqAccuracy !== a.mcqAccuracy) return b.mcqAccuracy - a.mcqAccuracy;
    return a.totalTimeSeconds - b.totalTimeSeconds;
  });

  const cap = Math.min(100, Math.max(1, filters.limit || 25));
  return list.slice(0, cap).map((s) => ({
    submissionId: s.id,
    studentName: s.studentName,
    rollNumber: s.rollNumber,
    department: s.department,
    testCode: s.testCode,
    testTitle: s.testTitle,
    difficulty: s.difficulty,
    overallScore: s.overallScore,
    mcqAccuracy: s.mcqAccuracy,
    xpEarned: s.xpEarned,
    peakCombo: s.peakCombo,
    totalTimeSeconds: s.totalTimeSeconds,
    badgeTitle: s.badgeTitle,
    submittedAt: s.submittedAt,
  }));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Ensure initial DB exists
  ensureDb();

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/daily-challenge', (_req, res) => {
    const db = ensureDb();
    const today = new Date();
    const dayIndex =
      Math.floor(
        Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) /
          (1000 * 60 * 60 * 24)
      ) % DAILY_RIDDLES.length;
    const riddle = DAILY_RIDDLES[Math.abs(dayIndex)];
    const dailyTest =
      db.tests.find((t) => t.isDailyChallenge) || db.tests[0];
    res.json({
      dateKey: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
      riddle,
      dailyTest: dailyTest ? computeTestStats(dailyTest, db.submissions) : null,
      tomorrowTeaser: DAILY_RIDDLES[(Math.abs(dayIndex) + 1) % DAILY_RIDDLES.length].category,
    });
  });

  app.get('/api/tests', (_req, res) => {
    const db = ensureDb();
    const tests = db.tests.map((t) => computeTestStats(t, db.submissions));
    res.json({ tests });
  });

  app.get('/api/questions', (_req, res) => {
    const db = ensureDb();
    res.json({
      questions: getAllQuestions(db),
      passages: getAllPassages(db),
      essays: getAllEssays(db),
      customQuestionIds: db.customQuestions.map((q) => q.id),
      customEssayIds: db.customEssays.map((e) => e.id),
    });
  });

  const validMcqSections: Exclude<SectionKey, 'essay_writing'>[] = [
    'parts_of_speech',
    'tenses',
    'verbs',
    'voices',
    'sentence_correction',
    'speeches',
    'reading_comprehension',
  ];
  const validDifficultiesStrict: Difficulty[] = ['Basic', 'Moderate', 'Advanced'];

  app.post('/api/questions', (req, res) => {
    const body = req.body || {};
    const section = sanitizeText(body.section, 40) as Exclude<SectionKey, 'essay_writing'>;
    const difficulty = sanitizeText(body.difficulty, 20) as Difficulty;
    const prompt = sanitizeText(body.prompt, 600);
    const explanation = sanitizeText(body.explanation, 500) || 'Review the highlighted rule for this question.';
    const microPraise = sanitizeText(body.microPraise, 120) || 'Sharp grammatical instinct!';
    const rawOptions = Array.isArray(body.options) ? body.options : [];
    const options = rawOptions.map((o: unknown) => sanitizeText(o, 260));
    const correctIndex = Number(body.correctIndex);

    if (!validMcqSections.includes(section)) {
      res.status(400).json({ error: 'Choose a valid verbal ability section.' });
      return;
    }
    if (!validDifficultiesStrict.includes(difficulty)) {
      res.status(400).json({ error: 'Difficulty must be Basic, Moderate, or Advanced.' });
      return;
    }
    if (!prompt || prompt.length < 6) {
      res.status(400).json({ error: 'Question prompt must be at least 6 characters.' });
      return;
    }
    if (options.length !== 4 || options.some((o: string) => o.length === 0)) {
      res.status(400).json({ error: 'Provide all 4 answer options (A, B, C, and D).' });
      return;
    }
    if (![0, 1, 2, 3].includes(correctIndex)) {
      res.status(400).json({ error: 'Select the correct option (A, B, C, or D).' });
      return;
    }

    const db = ensureDb();
    let passageId: string | undefined;

    if (section === 'reading_comprehension') {
      const existingPid = sanitizeText(body.passageId, 64);
      const newPassageTitle = sanitizeText(body.newPassageTitle, 120);
      const newPassageBody = sanitizeText(body.newPassageBody, 3500);
      if (newPassageTitle && newPassageBody) {
        const createdPassage: ReadingPassage = {
          id: `rc_p_${crypto.randomBytes(4).toString('hex')}`,
          title: newPassageTitle,
          difficulty,
          sourceNote: 'Instructor passage',
          body: newPassageBody
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean),
        };
        db.customPassages.unshift(createdPassage);
        passageId = createdPassage.id;
      } else if (existingPid) {
        passageId = existingPid;
      }
    }

    const created: McqQuestion = {
      id: `cq_${crypto.randomBytes(4).toString('hex')}`,
      section,
      difficulty,
      prompt,
      passageId,
      options: [options[0], options[1], options[2], options[3]],
      correctIndex: correctIndex as 0 | 1 | 2 | 3,
      explanation,
      microPraise,
    };

    db.customQuestions.unshift(created);
    writeDb(db);
    res.status(201).json({
      question: created,
      passages: getAllPassages(db),
    });
  });

  app.post('/api/questions/bulk', (req, res) => {
    const list = Array.isArray(req.body?.questions) ? req.body.questions : [];
    if (list.length === 0) {
      res.status(400).json({ error: 'No questions supplied in upload batch.' });
      return;
    }
    if (list.length > 200) {
      res.status(400).json({ error: 'Upload up to 200 questions per batch.' });
      return;
    }

    const db = ensureDb();
    const added: McqQuestion[] = [];
    const errors: string[] = [];

    list.forEach((item: Record<string, unknown>, idx: number) => {
      const section = sanitizeText(item?.section, 40) as Exclude<SectionKey, 'essay_writing'>;
      const difficulty = sanitizeText(item?.difficulty, 20) as Difficulty;
      const prompt = sanitizeText(item?.prompt, 600);
      const explanation =
        sanitizeText(item?.explanation, 500) || 'Review the highlighted rule for this question.';
      const microPraise =
        sanitizeText(item?.microPraise, 120) || 'Strong catch!';
      const rawOptions = Array.isArray(item?.options) ? item.options : [];
      const options = rawOptions.map((o: unknown) => sanitizeText(o, 260));
      const correctIndex = Number(item?.correctIndex);

      if (
        !validMcqSections.includes(section) ||
        !validDifficultiesStrict.includes(difficulty) ||
        prompt.length < 5 ||
        options.length !== 4 ||
        options.some((o: string) => o.length === 0) ||
        ![0, 1, 2, 3].includes(correctIndex)
      ) {
        errors.push(`Item ${idx + 1} skipped due to invalid fields.`);
        return;
      }

      const q: McqQuestion = {
        id: `cq_${crypto.randomBytes(4).toString('hex')}`,
        section,
        difficulty,
        prompt,
        options: [options[0], options[1], options[2], options[3]],
        correctIndex: correctIndex as 0 | 1 | 2 | 3,
        explanation,
        microPraise,
      };
      added.push(q);
    });

    if (added.length === 0) {
      res.status(400).json({ error: 'None of the uploaded questions passed validation.', errors });
      return;
    }

    db.customQuestions = [...added, ...db.customQuestions];
    writeDb(db);
    res.status(201).json({
      addedCount: added.length,
      skippedCount: errors.length,
      errors,
      questions: added,
    });
  });

  app.delete('/api/questions/:id', (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const db = ensureDb();
    const idx = db.customQuestions.findIndex((q) => q.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Custom question not found (built-in questions cannot be deleted).' });
      return;
    }
    db.customQuestions.splice(idx, 1);
    writeDb(db);
    res.json({ deleted: true });
  });

  app.post('/api/essays', (req, res) => {
    const body = req.body || {};
    const title = sanitizeText(body.title, 120);
    const prompt = sanitizeText(body.prompt, 1200);
    const difficulty = sanitizeText(body.difficulty, 20) as Difficulty;
    const minWords = Math.min(400, Math.max(30, Number(body.minWords) || 80));
    const recommendedWords = Math.max(minWords + 20, Math.min(600, Number(body.recommendedWords) || 140));
    const keywordsRaw = sanitizeText(body.sampleKeywords, 400);
    const sampleKeywords = keywordsRaw
      ? keywordsRaw.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean).slice(0, 20)
      : ['thesis', 'example', 'however', 'clarity', 'therefore', 'reason'];

    if (!validDifficultiesStrict.includes(difficulty) || title.length < 4 || prompt.length < 15) {
      res.status(400).json({ error: 'Provide a valid difficulty, title, and essay prompt.' });
      return;
    }

    const db = ensureDb();
    const created: EssayPrompt = {
      id: `ess_c_${crypto.randomBytes(4).toString('hex')}`,
      difficulty,
      title,
      prompt,
      minWords,
      recommendedWords,
      rubricFocus: [
        'Clear opening thesis answering the prompt',
        'Smooth paragraph transitions and supporting evidence',
        'Precise diction and varied sentence structure',
      ],
      sampleKeywords,
    };
    db.customEssays.unshift(created);
    writeDb(db);
    res.status(201).json({ essay: created });
  });

  app.get('/api/tests/generate-code', (_req, res) => {
    const db = ensureDb();
    const existingCodes = new Set(db.tests.map((t) => t.code.toUpperCase()));
    res.json({ code: generateJoinCode(existingCodes) });
  });

  app.get('/api/tests/by-code/:code', (req, res) => {
    const code = sanitizeText(req.params.code, 16).toUpperCase();
    if (!code || !/^[A-Z0-9-]{3,16}$/.test(code)) {
      res.status(400).json({ error: 'Enter a valid test code (letters and numbers).' });
      return;
    }
    const db = ensureDb();
    const test = db.tests.find((t) => t.code.toUpperCase() === code);
    if (!test) {
      res.status(404).json({
        error: `No test found with code "${code}". If your instructor just created this test, ask them to share the full Direct Student Link.`,
      });
      return;
    }
    res.json({ test: computeTestStats(test, db.submissions) });
  });

  function hydratePortableBundleIntoDb(
    db: PortalDatabase,
    bundle: Record<string, any> | null | undefined
  ): { test: AssessmentTest | null; hydrated: boolean; error?: string } {
    if (!bundle || typeof bundle !== 'object') {
      return { test: null, hydrated: false, error: 'Invalid shared assessment link data.' };
    }
    const rawTest = bundle.test || {};
    const code = sanitizeText(rawTest.code, 16).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const title = sanitizeText(rawTest.title, 90);
    if (!code || code.length < 3 || !title || title.length < 3) {
      return { test: null, hydrated: false, error: 'Invalid shared assessment link data.' };
    }

    const existing = db.tests.find((t) => t.code.toUpperCase() === code);
    if (existing) {
      return { test: existing, hydrated: false };
    }

    if (Array.isArray(bundle.customPassages)) {
      const existingPassages = new Set(getAllPassages(db).map((p) => p.id));
      for (const item of bundle.customPassages.slice(0, 10)) {
        const id = sanitizeText(item?.id, 64);
        const pTitle = sanitizeText(item?.title, 120);
        const difficulty = sanitizeText(item?.difficulty, 20) as Difficulty;
        const bodyArr = Array.isArray(item?.body)
          ? item.body.map((b: unknown) => sanitizeText(b, 2000)).filter(Boolean).slice(0, 12)
          : [];
        if (
          id &&
          id.startsWith('rc_p_') &&
          !existingPassages.has(id) &&
          pTitle &&
          bodyArr.length > 0 &&
          validDifficultiesStrict.includes(difficulty)
        ) {
          db.customPassages.unshift({
            id,
            title: pTitle,
            difficulty,
            sourceNote: sanitizeText(item?.sourceNote, 80) || 'Instructor passage',
            body: bodyArr,
          });
          existingPassages.add(id);
        }
      }
    }

    if (Array.isArray(bundle.customQuestions)) {
      const existingQIds = new Set(getAllQuestions(db).map((q) => q.id));
      for (const item of bundle.customQuestions.slice(0, 50)) {
        const id = sanitizeText(item?.id, 64);
        const section = sanitizeText(item?.section, 40) as Exclude<SectionKey, 'essay_writing'>;
        const difficulty = sanitizeText(item?.difficulty, 20) as Difficulty;
        const prompt = sanitizeText(item?.prompt, 600);
        const options = Array.isArray(item?.options)
          ? item.options.map((o: unknown) => sanitizeText(o, 260))
          : [];
        const correctIndex = Number(item?.correctIndex);
        if (
          id &&
          id.startsWith('cq_') &&
          !existingQIds.has(id) &&
          validMcqSections.includes(section) &&
          validDifficultiesStrict.includes(difficulty) &&
          prompt.length >= 4 &&
          options.length === 4 &&
          options.every((o: string) => o.length > 0) &&
          [0, 1, 2, 3].includes(correctIndex)
        ) {
          db.customQuestions.unshift({
            id,
            section,
            difficulty,
            prompt,
            passageId: sanitizeText(item?.passageId, 64) || undefined,
            options: [options[0], options[1], options[2], options[3]],
            correctIndex: correctIndex as 0 | 1 | 2 | 3,
            explanation:
              sanitizeText(item?.explanation, 500) || 'Review the highlighted rule for this question.',
            microPraise: sanitizeText(item?.microPraise, 120) || 'Sharp grammatical instinct!',
          });
          existingQIds.add(id);
        }
      }
    }

    if (Array.isArray(bundle.customEssays)) {
      const existingEssayIds = new Set(getAllEssays(db).map((e) => e.id));
      for (const item of bundle.customEssays.slice(0, 5)) {
        const id = sanitizeText(item?.id, 64);
        const eTitle = sanitizeText(item?.title, 120);
        const prompt = sanitizeText(item?.prompt, 1200);
        const difficulty = sanitizeText(item?.difficulty, 20) as Difficulty;
        if (
          id &&
          id.startsWith('ess_c_') &&
          !existingEssayIds.has(id) &&
          eTitle &&
          prompt &&
          validDifficultiesStrict.includes(difficulty)
        ) {
          const minWords = Math.min(400, Math.max(30, Number(item?.minWords) || 80));
          db.customEssays.unshift({
            id,
            difficulty,
            title: eTitle,
            prompt,
            minWords,
            recommendedWords: Math.max(minWords + 20, Math.min(600, Number(item?.recommendedWords) || 140)),
            rubricFocus: Array.isArray(item?.rubricFocus)
              ? item.rubricFocus.map((r: unknown) => sanitizeText(r, 160)).filter(Boolean).slice(0, 5)
              : ['Clear opening thesis answering the prompt'],
            sampleKeywords: Array.isArray(item?.sampleKeywords)
              ? item.sampleKeywords.map((k: unknown) => sanitizeText(k, 40)).filter(Boolean).slice(0, 20)
              : ['thesis', 'example', 'therefore'],
          });
          existingEssayIds.add(id);
        }
      }
    }

    const questionIdsSet = new Set(getAllQuestions(db).map((q) => q.id));
    const essayIdsSet = new Set(getAllEssays(db).map((e) => e.id));
    const rawSections = Array.isArray(rawTest.sections) ? rawTest.sections : [];
    const sections: TestSectionConfig[] = [];

    for (const sec of rawSections.slice(0, 10)) {
      const key = sec?.key as SectionKey;
      const meta = SECTION_MAP[key];
      if (!meta) continue;
      const durationSeconds = Math.min(
        7200,
        Math.max(60, Math.round(Number(sec?.durationSeconds) || meta.defaultMinutes * 60))
      );

      if (key === 'essay_writing') {
        const epId = sanitizeText(sec?.essayPromptId, 64);
        const validEpId = essayIdsSet.has(epId) ? epId : ESSAY_PROMPTS[0].id;
        sections.push({
          key: 'essay_writing',
          label: meta.label,
          durationSeconds,
          questionIds: [],
          essayPromptId: validEpId,
        });
      } else {
        const qIds = Array.isArray(sec?.questionIds)
          ? sec.questionIds
              .map((qId: unknown) => sanitizeText(qId, 64))
              .filter((qId: string) => questionIdsSet.has(qId))
              .slice(0, 200)
          : [];
        if (qIds.length > 0) {
          sections.push({
            key,
            label: meta.label,
            durationSeconds,
            questionIds: qIds,
          });
        }
      }
    }

    if (sections.length === 0) {
      return {
        test: null,
        hydrated: false,
        error: 'Shared assessment link does not contain valid questions.',
      };
    }

    const validDifficulties: DifficultyFilter[] = ['Basic', 'Moderate', 'Advanced', 'Mixed'];
    const diffRaw = sanitizeText(rawTest.difficulty, 20);
    const difficulty: DifficultyFilter = validDifficulties.includes(diffRaw as DifficultyFilter)
      ? (diffRaw as DifficultyFilter)
      : 'Mixed';

    const hydratedTest: AssessmentTest = {
      id: sanitizeText(rawTest.id, 64) || `test_${crypto.randomBytes(4).toString('hex')}`,
      code,
      title,
      description:
        sanitizeText(rawTest.description, 320) ||
        `${difficulty} verbal ability assessment covering ${sections.map((s) => s.label).join(', ')}.`,
      difficulty,
      createdBy: sanitizeText(rawTest.createdBy, 60) || 'Instructor',
      teacherNote: sanitizeText(rawTest.teacherNote, 240) || undefined,
      createdAt: sanitizeText(rawTest.createdAt, 40) || new Date().toISOString(),
      isDailyChallenge: false,
      sections,
      totalQuestions: sections.reduce(
        (sum, s) => sum + s.questionIds.length + (s.essayPromptId ? 1 : 0),
        0
      ),
      totalMinutes: Math.max(
        1,
        Math.round(sections.reduce((sum, s) => sum + s.durationSeconds, 0) / 60)
      ),
    };

    db.tests.unshift(hydratedTest);
    writeDb(db);
    return { test: hydratedTest, hydrated: true };
  }

  app.post('/api/tests/hydrate', (req, res) => {
    const db = ensureDb();
    const result = hydratePortableBundleIntoDb(db, req.body);
    if (!result.test) {
      res.status(400).json({ error: result.error || 'Invalid shared assessment link data.' });
      return;
    }
    res.status(result.hydrated ? 201 : 200).json({
      test: computeTestStats(result.test, db.submissions),
      hydrated: result.hydrated,
      questions: getAllQuestions(db),
      passages: getAllPassages(db),
      essays: getAllEssays(db),
      customQuestionIds: db.customQuestions.map((q) => q.id),
    });
  });

  app.post('/api/tests', (req, res) => {
    const body = req.body || {};
    const title = sanitizeText(body.title, 90);
    const description = sanitizeText(body.description, 320);
    const createdBy = sanitizeText(body.createdBy, 60) || 'Instructor';
    const teacherNote = sanitizeText(body.teacherNote, 240);
    const difficultyRaw = sanitizeText(body.difficulty, 20);
    const validDifficulties: DifficultyFilter[] = ['Basic', 'Moderate', 'Advanced', 'Mixed'];
    const difficulty: DifficultyFilter = validDifficulties.includes(
      difficultyRaw as DifficultyFilter
    )
      ? (difficultyRaw as DifficultyFilter)
      : 'Mixed';

    if (!title || title.length < 3) {
      res.status(400).json({ error: 'Test title must be at least 3 characters.' });
      return;
    }

    const sectionConfigsInput = Array.isArray(body.sections) ? body.sections : [];
    if (sectionConfigsInput.length === 0) {
      res.status(400).json({ error: 'Select at least one verbal ability section.' });
      return;
    }

    const db = ensureDb();
    const allQuestions = getAllQuestions(db);
    const allEssays = getAllEssays(db);

    const rawOverallLimit = Number(body.questionLimit);
    const overallQuestionLimit =
      Number.isFinite(rawOverallLimit) && rawOverallLimit >= 1
        ? Math.min(200, Math.round(rawOverallLimit))
        : null;

    const sections: TestSectionConfig[] = [];
    for (const item of sectionConfigsInput) {
      const key = item?.key as SectionKey;
      const meta = SECTION_MAP[key];
      if (!meta) continue;
      const minutes = Math.min(120, Math.max(1, Number(item.minutes) || meta.defaultMinutes));

      if (key === 'essay_writing') {
        const promptDifficulty: Difficulty =
          difficulty === 'Mixed' ? 'Moderate' : difficulty;
        const requestedPrompt =
          allEssays.find((e) => e.id === item.essayPromptId) ||
          allEssays.find((p) => p.difficulty === promptDifficulty) ||
          allEssays[0];
        sections.push({
          key: 'essay_writing',
          label: meta.label,
          durationSeconds: Math.round(minutes * 60),
          questionIds: [],
          essayPromptId: requestedPrompt.id,
        });
      } else {
        const desiredCount = Math.min(200, Math.max(1, Number(item.questionCount) || 2));
        const qIds = buildSectionQuestionIds(key, difficulty, desiredCount, allQuestions);
        if (qIds.length > 0) {
          sections.push({
            key,
            label: meta.label,
            durationSeconds: Math.round(minutes * 60),
            questionIds: qIds,
          });
        }
      }
    }

    // Apply optional teacher-configured overall MCQ question limit cleanly (fair round-robin trim)
    if (overallQuestionLimit !== null) {
      const mcqSections = sections.filter((s) => s.key !== 'essay_writing');
      let totalMcq = mcqSections.reduce((sum, s) => sum + s.questionIds.length, 0);
      while (totalMcq > overallQuestionLimit) {
        const largest = mcqSections
          .filter((s) => s.questionIds.length > 0)
          .sort((a, b) => b.questionIds.length - a.questionIds.length)[0];
        if (!largest) break;
        largest.questionIds.pop();
        totalMcq -= 1;
      }
      // Drop sections that ended up with 0 questions after capping
      for (let i = sections.length - 1; i >= 0; i--) {
        if (sections[i].key !== 'essay_writing' && sections[i].questionIds.length === 0) {
          sections.splice(i, 1);
        }
      }
    }

    if (sections.length === 0) {
      res.status(400).json({ error: 'No valid questions matched your selected sections.' });
      return;
    }

    const existingCodes = new Set(db.tests.map((t) => t.code.toUpperCase()));
    const useAutoCode = Boolean(body.autoCode);
    const customCodeRaw = sanitizeText(body.customCode, 10).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const code =
      !useAutoCode && customCodeRaw.length >= 4 && !existingCodes.has(customCodeRaw)
        ? customCodeRaw
        : generateJoinCode(existingCodes);

    const totalQuestions = sections.reduce(
      (sum, s) => sum + s.questionIds.length + (s.essayPromptId ? 1 : 0),
      0
    );
    const totalMinutes = Math.max(
      1,
      Math.round(sections.reduce((sum, s) => sum + s.durationSeconds, 0) / 60)
    );

    const newTest: AssessmentTest = {
      id: `test_${crypto.randomBytes(4).toString('hex')}`,
      code,
      title,
      description:
        description ||
        `${difficulty} verbal ability assessment covering ${sections.map((s) => s.label).join(', ')}.`,
      difficulty,
      createdBy,
      teacherNote: teacherNote || undefined,
      createdAt: new Date().toISOString(),
      isDailyChallenge: false,
      sections,
      totalQuestions,
      totalMinutes,
    };

    db.tests.unshift(newTest);
    writeDb(db);
    res.status(201).json({ test: computeTestStats(newTest, db.submissions) });
  });

  app.delete('/api/tests/:id', (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const db = ensureDb();
    const idx = db.tests.findIndex((t) => t.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Test not found.' });
      return;
    }
    db.tests.splice(idx, 1);
    writeDb(db);
    res.json({ deleted: true });
  });

  app.post('/api/submissions', (req, res) => {
    const body = req.body || {};
    const testId = sanitizeText(body.testId, 64);
    const studentName = sanitizeText(body.studentName, 80);
    const studentEmail = sanitizeText(body.studentEmail, 120);
    const rollNumber = sanitizeText(body.vhNumber || body.rollNumber, 40).toUpperCase();
    const department = sanitizeText(body.department, 60);

    if (!studentName || studentName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name before submitting.' });
      return;
    }
    if (!rollNumber || rollNumber.length < 2) {
      res.status(400).json({ error: 'Please enter your VH number before submitting.' });
      return;
    }
    if (!department || department.length < 2) {
      res.status(400).json({ error: 'Please enter your department before submitting.' });
      return;
    }
    if (studentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail)) {
      res.status(400).json({ error: 'Please enter a valid mail ID before submitting.' });
      return;
    }

    const db = ensureDb();
    let test = db.tests.find((t) => t.id === testId);
    if (!test && body.portableBundle) {
      const recovered = hydratePortableBundleIntoDb(db, body.portableBundle);
      if (recovered.test) {
        test = recovered.test;
      }
    }
    if (!test) {
      res.status(404).json({ error: 'Assessment not found.' });
      return;
    }

    const answersInput =
      body.answers && typeof body.answers === 'object' ? body.answers : {};
    const flagsInput =
      body.flags && typeof body.flags === 'object' ? body.flags : {};
    const qTimingsInput =
      body.questionTimings && typeof body.questionTimings === 'object'
        ? body.questionTimings
        : {};
    const secTimingsInput =
      body.sectionTimings && typeof body.sectionTimings === 'object'
        ? body.sectionTimings
        : {};
    const essayText = sanitizeText(body.essayText, 8000);
    const peakComboInput = Math.max(0, Math.min(50, Number(body.peakCombo) || 0));

    const responses: QuestionResponse[] = [];
    const sectionResults: SectionResult[] = [];
    const difficultyBuckets: Record<Difficulty, { correct: number; total: number }> = {
      Basic: { correct: 0, total: 0 },
      Moderate: { correct: 0, total: 0 },
      Advanced: { correct: 0, total: 0 },
    };

    let mcqCorrect = 0;
    let mcqTotal = 0;
    let computedCombo = 0;
    let computedPeakCombo = 0;
    let essayEvaluation = null;

    const questionLookup = Object.fromEntries(
      getAllQuestions(db).map((q) => [q.id, q])
    ) as Record<string, McqQuestion>;
    const essayLookup = Object.fromEntries(
      getAllEssays(db).map((e) => [e.id, e])
    ) as Record<string, EssayPrompt>;

    for (const section of test.sections) {
      const secTime = Math.max(0, Math.min(7200, Math.round(Number(secTimingsInput[section.key]) || 0)));

      if (section.key === 'essay_writing' && section.essayPromptId) {
        const prompt = essayLookup[section.essayPromptId];
        if (prompt) {
          essayEvaluation = evaluateEssay(prompt, essayText);
          sectionResults.push({
            key: section.key,
            label: section.label,
            correct: essayEvaluation.finalScore,
            total: 100,
            accuracy: essayEvaluation.finalScore,
            timeSpentSeconds: secTime,
            allocatedSeconds: section.durationSeconds,
          });
        }
        continue;
      }

      let secCorrect = 0;
      let secTotal = 0;

      for (const qId of section.questionIds) {
        const q = questionLookup[qId];
        if (!q) continue;
        const rawAns = answersInput[qId];
        const selectedIndex =
          typeof rawAns === 'number' && rawAns >= 0 && rawAns <= 3 ? rawAns : null;
        const isCorrect = selectedIndex === q.correctIndex;
        const flagged = Boolean(flagsInput[qId]);
        const timeSpent = Math.max(0, Math.min(1800, Math.round(Number(qTimingsInput[qId]) || 0)));

        responses.push({
          questionId: q.id,
          section: q.section,
          difficulty: q.difficulty,
          selectedIndex,
          correctIndex: q.correctIndex,
          isCorrect,
          flagged,
          timeSpentSeconds: timeSpent,
        });

        secTotal += 1;
        mcqTotal += 1;
        difficultyBuckets[q.difficulty].total += 1;

        if (isCorrect) {
          secCorrect += 1;
          mcqCorrect += 1;
          difficultyBuckets[q.difficulty].correct += 1;
          computedCombo += 1;
          if (computedCombo > computedPeakCombo) computedPeakCombo = computedCombo;
        } else {
          computedCombo = 0;
        }
      }

      if (secTotal > 0) {
        sectionResults.push({
          key: section.key,
          label: section.label,
          correct: secCorrect,
          total: secTotal,
          accuracy: Math.round((secCorrect / secTotal) * 100),
          timeSpentSeconds: secTime,
          allocatedSeconds: section.durationSeconds,
        });
      }
    }

    const mcqAccuracy = mcqTotal > 0 ? Math.round((mcqCorrect / mcqTotal) * 100) : 0;
    const essayScore = essayEvaluation ? essayEvaluation.finalScore : null;

    // Weight MCQ 75% and Essay 25% when an essay section is included
    const overallScore =
      essayScore !== null
        ? mcqTotal > 0
          ? Math.round(mcqAccuracy * 0.75 + essayScore * 0.25)
          : essayScore
        : mcqAccuracy;

    const totalTimeSeconds = Math.max(
      1,
      sectionResults.reduce((sum, s) => sum + s.timeSpentSeconds, 0) ||
        Math.round(Number(body.totalTimeSeconds) || 0)
    );
    const avgSecondsPerQuestion =
      mcqTotal > 0 ? Math.round(totalTimeSeconds / mcqTotal) : totalTimeSeconds;

    const peakCombo = Math.max(computedPeakCombo, peakComboInput);
    const xpEarned =
      overallScore * 2 +
      peakCombo * 12 +
      (essayEvaluation && essayEvaluation.wordCount >= 70 ? 35 : 0) +
      (test.isDailyChallenge ? 40 : 20);

    const { badgeTitle, appreciationHeadline, appreciationMessage } =
      computeBadgeAndPraise(overallScore, peakCombo);

    const difficultyResults: DifficultyResult[] = (
      ['Basic', 'Moderate', 'Advanced'] as Difficulty[]
    )
      .filter((d) => difficultyBuckets[d].total > 0)
      .map((d) => ({
        difficulty: d,
        correct: difficultyBuckets[d].correct,
        total: difficultyBuckets[d].total,
        accuracy: Math.round(
          (difficultyBuckets[d].correct / difficultyBuckets[d].total) * 100
        ),
      }));

    const submission: SubmissionRecord = {
      id: `sub_${crypto.randomBytes(5).toString('hex')}`,
      testId: test.id,
      testCode: test.code,
      testTitle: test.title,
      studentName,
      studentEmail,
      rollNumber,
      department,
      difficulty: test.difficulty,
      submittedAt: new Date().toISOString(),
      mcqCorrect,
      mcqTotal,
      mcqAccuracy,
      essayScore,
      overallScore,
      xpEarned,
      peakCombo,
      totalTimeSeconds,
      avgSecondsPerQuestion,
      badgeTitle,
      appreciationHeadline,
      appreciationMessage,
      sectionResults,
      difficultyResults,
      responses,
      essay: essayEvaluation,
    };

    db.submissions.unshift(submission);
    writeDb(db);

    const testBoard = buildLeaderboard(db.submissions, { code: test.code, limit: 200 });
    const rankIndex = testBoard.findIndex((entry) => entry.submissionId === submission.id);

    res.status(201).json({
      submission: {
        ...submission,
        rank: rankIndex >= 0 ? rankIndex + 1 : 1,
        totalParticipants: testBoard.length,
      },
      cohortAverages: computeCohortSectionAverages(
        db.submissions.filter((s) => s.testId === test.id)
      ),
    });
  });

  app.get('/api/submissions', (req, res) => {
    const db = ensureDb();
    const code = sanitizeText(req.query.code, 16).toUpperCase();
    const testId = sanitizeText(req.query.testId, 64);

    let items = [...db.submissions];
    if (code) items = items.filter((s) => s.testCode.toUpperCase() === code);
    if (testId) items = items.filter((s) => s.testId === testId);

    res.json({ submissions: items });
  });

  app.post('/api/submissions/:id/feedback', (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const feedback = sanitizeText(req.body?.teacherFeedback, 800);
    const rawOverride = req.body?.teacherEssayOverride;

    const db = ensureDb();
    const sub = db.submissions.find((s) => s.id === id);
    if (!sub) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }

    sub.teacherFeedback = feedback || undefined;

    if (
      sub.essay &&
      typeof rawOverride === 'number' &&
      !Number.isNaN(rawOverride)
    ) {
      const clamped = Math.max(0, Math.min(100, Math.round(rawOverride)));
      sub.teacherEssayOverride = clamped;
      sub.essay.finalScore = clamped;
      sub.essayScore = clamped;
      sub.overallScore =
        sub.mcqTotal > 0
          ? Math.round(sub.mcqAccuracy * 0.75 + clamped * 0.25)
          : clamped;
      const essaySec = sub.sectionResults.find((s) => s.key === 'essay_writing');
      if (essaySec) {
        essaySec.correct = clamped;
        essaySec.accuracy = clamped;
      }
      const badge = computeBadgeAndPraise(sub.overallScore, sub.peakCombo);
      sub.badgeTitle = badge.badgeTitle;
      sub.appreciationHeadline = badge.appreciationHeadline;
      sub.appreciationMessage = badge.appreciationMessage;
    }

    writeDb(db);
    res.json({ submission: sub });
  });

  app.get('/api/leaderboard', (req, res) => {
    const db = ensureDb();
    const code = sanitizeText(req.query.code, 16);
    const difficulty = sanitizeText(req.query.difficulty, 20);
    const limit = Number(req.query.limit) || 30;
    res.json({
      entries: buildLeaderboard(db.submissions, { code, difficulty, limit }),
      totalSubmissions: db.submissions.length,
    });
  });

  function computeCohortSectionAverages(subs: SubmissionRecord[]) {
    const map: Record<string, { sum: number; count: number }> = {};
    for (const sub of subs) {
      for (const sec of sub.sectionResults) {
        if (!map[sec.key]) map[sec.key] = { sum: 0, count: 0 };
        map[sec.key].sum += sec.accuracy;
        map[sec.key].count += 1;
      }
    }
    const result: Record<string, number> = {};
    for (const [k, v] of Object.entries(map)) {
      result[k] = Math.round(v.sum / v.count);
    }
    return result;
  }

  // Mount Vite middleware in dev, or serve static dist in production
  const isProd =
    process.env.NODE_ENV === 'production' ||
    path.basename(__filename) === 'server.js';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Verbal Ability server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
