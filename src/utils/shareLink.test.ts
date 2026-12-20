import test from 'node:test';
import assert from 'node:assert/strict';
import type { AssessmentTest, McqQuestion } from '../types';
import {
  buildShareUrl,
  decodePortableTestBundle,
  extractJoinCodeFromSearch,
  extractShareTokenFromSearch,
} from './shareLink';

test('converts private ais-dev origin to shareable ais-pre origin', () => {
  const url = buildShareUrl(
    'https://ais-dev-abc123.asia-southeast1.run.app',
    'spr101'
  );
  assert.equal(url, 'https://ais-pre-abc123.asia-southeast1.run.app/?code=SPR101');
});

test('keeps published and localhost origins unchanged', () => {
  assert.equal(
    buildShareUrl('https://verbalability.example.com/', 'MOD510'),
    'https://verbalability.example.com/?code=MOD510'
  );
  assert.equal(
    buildShareUrl('http://localhost:3000', 'bas204'),
    'http://localhost:3000/?code=BAS204'
  );
});

test('keeps already-shared ais-pre origin unchanged', () => {
  assert.equal(
    buildShareUrl('https://ais-pre-xyz789.run.app', 'adv809'),
    'https://ais-pre-xyz789.run.app/?code=ADV809'
  );
});

test('embeds and round-trips portable test data for custom teacher tests', () => {
  const customTest: AssessmentTest = {
    id: 'test_custom_1',
    code: 'ENG2026',
    title: 'Week 4 Grammar Drill',
    description: 'Timed grammar check',
    difficulty: 'Mixed',
    createdBy: 'Prof. Anitha',
    createdAt: '2026-12-19T12:00:00.000Z',
    sections: [
      {
        key: 'parts_of_speech',
        label: 'Parts of Speech',
        durationSeconds: 180,
        questionIds: ['pos_b1', 'cq_demo1'],
      },
    ],
    totalQuestions: 2,
    totalMinutes: 3,
  };
  const customQuestion: McqQuestion = {
    id: 'cq_demo1',
    section: 'parts_of_speech',
    difficulty: 'Basic',
    prompt: 'Which word is a preposition?',
    options: ['Quickly', 'Under', 'Happy', 'Sing'],
    correctIndex: 1,
    explanation: '"Under" shows spatial relation.',
    microPraise: 'Nice catch!',
  };

  const url = buildShareUrl('https://ais-dev-demo.run.app', customTest.code, {
    test: customTest,
    questionMap: { cq_demo1: customQuestion },
    customQuestionIds: ['cq_demo1'],
  });

  const parsedUrl = new URL(url);
  assert.equal(parsedUrl.origin, 'https://ais-pre-demo.run.app');
  assert.equal(extractJoinCodeFromSearch(parsedUrl.search), 'ENG2026');

  const token = extractShareTokenFromSearch(parsedUrl.search);
  assert.ok(token.length > 0);
  const decoded = decodePortableTestBundle(token);
  assert.ok(decoded);
  assert.equal(decoded.test.code, 'ENG2026');
  assert.equal(decoded.test.title, 'Week 4 Grammar Drill');
  assert.equal(decoded.customQuestions?.length, 1);
  assert.equal(decoded.customQuestions?.[0].id, 'cq_demo1');
});

test('does not append portable token for built-in starter tests', () => {
  const starter: AssessmentTest = {
    id: 'test_daily_sprint',
    code: 'SPR101',
    title: 'Daily Verbal Warm-Up Sprint',
    description: 'Daily sprint',
    difficulty: 'Mixed',
    createdBy: 'Faculty Desk',
    createdAt: '2026-12-19T12:00:00.000Z',
    sections: [],
    totalQuestions: 8,
    totalMinutes: 11,
  };
  const url = buildShareUrl('https://ais-dev-demo.run.app', 'SPR101', { test: starter });
  assert.equal(url, 'https://ais-pre-demo.run.app/?code=SPR101');
});

test('extracts and normalizes join codes from search strings', () => {
  assert.equal(extractJoinCodeFromSearch('?code=spr101'), 'SPR101');
  assert.equal(extractJoinCodeFromSearch('?code=ab'), '');
  assert.equal(extractJoinCodeFromSearch('?foo=bar&code=  eng2026! '), 'ENG2026');
  assert.equal(extractJoinCodeFromSearch(''), '');
});

test('returns null on malformed share tokens', () => {
  assert.equal(decodePortableTestBundle(''), null);
  assert.equal(decodePortableTestBundle('not-valid-base64!!!'), null);
});

test('buildPortableTestBundle captures custom passages, questions, and essays', async () => {
  const { buildPortableTestBundle } = await import('./shareLink');
  const testItem: AssessmentTest = {
    id: 'test_bundle_check',
    code: 'BND777',
    title: 'Bundle Check',
    description: 'Verifies full custom asset bundling',
    difficulty: 'Mixed',
    createdBy: 'Faculty',
    createdAt: '2026-12-19T12:00:00.000Z',
    sections: [
      {
        key: 'reading_comprehension',
        label: 'Reading Comprehension',
        durationSeconds: 300,
        questionIds: ['cq_rc_1'],
      },
      {
        key: 'essay_writing',
        label: 'Essay Writing',
        durationSeconds: 420,
        questionIds: [],
        essayPromptId: 'ess_c_1',
      },
    ],
    totalQuestions: 2,
    totalMinutes: 12,
  };
  const bundle = buildPortableTestBundle(testItem, {
    questionMap: {
      cq_rc_1: {
        id: 'cq_rc_1',
        section: 'reading_comprehension',
        difficulty: 'Moderate',
        prompt: 'What is the main idea?',
        passageId: 'rc_p_custom',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
        explanation: 'Clear central claim.',
        microPraise: 'Great read!',
      },
    },
    passageMap: {
      rc_p_custom: {
        id: 'rc_p_custom',
        title: 'Custom Passage',
        difficulty: 'Moderate',
        sourceNote: 'Instructor passage',
        body: ['Paragraph one.'],
      },
    },
    essayMap: {
      ess_c_1: {
        id: 'ess_c_1',
        difficulty: 'Moderate',
        title: 'Custom Essay',
        prompt: 'Write about clarity.',
        minWords: 80,
        recommendedWords: 140,
        rubricFocus: ['Clarity'],
        sampleKeywords: ['clarity'],
      },
    },
    customQuestionIds: ['cq_rc_1'],
  });

  assert.equal(bundle.test.code, 'BND777');
  assert.equal(bundle.customQuestions?.length, 1);
  assert.equal(bundle.customPassages?.length, 1);
  assert.equal(bundle.customEssays?.length, 1);
});
