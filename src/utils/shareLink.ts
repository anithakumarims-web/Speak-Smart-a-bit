import type {
  AssessmentTest,
  EssayPrompt,
  McqQuestion,
  ReadingPassage,
} from '../types.ts';

const STARTER_CODES = new Set(['SPR101', 'BAS204', 'MOD510', 'ADV809']);

export interface PortableTestBundle {
  v: 1;
  test: Omit<AssessmentTest, 'submissionCount' | 'avgScore'>;
  customQuestions?: McqQuestion[];
  customPassages?: ReadingPassage[];
  customEssays?: EssayPrompt[];
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(input.length / 4) * 4, '=');
    if (typeof atob === 'function') {
      const binary = atob(padded);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        out[i] = binary.charCodeAt(i);
      }
      return out;
    }
    return new Uint8Array(Buffer.from(padded, 'base64'));
  } catch {
    return null;
  }
}

export function encodePortableTestBundle(bundle: PortableTestBundle): string {
  const json = JSON.stringify(bundle);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodePortableTestBundle(token: string): PortableTestBundle | null {
  if (!token || token.length > 16000) return null;
  const bytes = base64UrlToBytes(token.trim());
  if (!bytes) return null;
  try {
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<PortableTestBundle>;
    if (
      !parsed ||
      parsed.v !== 1 ||
      !parsed.test ||
      typeof parsed.test.code !== 'string' ||
      typeof parsed.test.title !== 'string' ||
      !Array.isArray(parsed.test.sections) ||
      parsed.test.sections.length === 0
    ) {
      return null;
    }
    return parsed as PortableTestBundle;
  } catch {
    return null;
  }
}

/**
 * Builds a shareable student join URL for an assessment code.
 * When copied inside the private AI Studio development preview (`ais-dev-*`),
 * switches the host prefix to the corresponding shared URL (`ais-pre-*`) so
 * external students are not blocked by the private preview gate.
 * For custom tests created by teachers, optionally embeds a compact portable
 * snapshot (`&d=...`) so the link works seamlessly even when opened on a
 * separate shared instance whose local JSON file doesn't have the test yet.
 */
export function buildPortableTestBundle(
  test: AssessmentTest,
  options?: {
    questionMap?: Record<string, McqQuestion>;
    passageMap?: Record<string, ReadingPassage>;
    essayMap?: Record<string, EssayPrompt>;
    customQuestionIds?: string[];
  }
): PortableTestBundle {
  const cleanCode = test.code.trim().toUpperCase();
  const customQSet = new Set(options?.customQuestionIds || []);
  const referencedCustomQuestions: McqQuestion[] = [];
  const referencedPassageIds = new Set<string>();
  const referencedCustomEssays: EssayPrompt[] = [];

  for (const section of test.sections) {
    if (section.key === 'essay_writing' && section.essayPromptId) {
      const ep = options?.essayMap?.[section.essayPromptId];
      if (ep && ep.id.startsWith('ess_c_')) {
        referencedCustomEssays.push(ep);
      }
      continue;
    }
    for (const qId of section.questionIds) {
      if (customQSet.has(qId) || qId.startsWith('cq_')) {
        const q = options?.questionMap?.[qId];
        if (q) {
          referencedCustomQuestions.push(q);
          if (q.passageId && q.passageId.startsWith('rc_p_')) {
            referencedPassageIds.add(q.passageId);
          }
        }
      }
    }
  }

  const referencedCustomPassages: ReadingPassage[] = [];
  for (const pid of referencedPassageIds) {
    const p = options?.passageMap?.[pid];
    if (p) referencedCustomPassages.push(p);
  }

  return {
    v: 1,
    test: {
      id: test.id,
      code: cleanCode,
      title: test.title,
      description: test.description,
      difficulty: test.difficulty,
      createdBy: test.createdBy,
      teacherNote: test.teacherNote,
      createdAt: test.createdAt,
      isDailyChallenge: test.isDailyChallenge,
      sections: test.sections,
      totalQuestions: test.totalQuestions,
      totalMinutes: test.totalMinutes,
    },
    ...(referencedCustomQuestions.length > 0
      ? { customQuestions: referencedCustomQuestions }
      : {}),
    ...(referencedCustomPassages.length > 0
      ? { customPassages: referencedCustomPassages }
      : {}),
    ...(referencedCustomEssays.length > 0
      ? { customEssays: referencedCustomEssays }
      : {}),
  };
}

export function buildShareUrl(
  origin: string,
  code: string,
  options?: {
    test?: AssessmentTest;
    questionMap?: Record<string, McqQuestion>;
    passageMap?: Record<string, ReadingPassage>;
    essayMap?: Record<string, EssayPrompt>;
    customQuestionIds?: string[];
  }
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const shareableOrigin = cleanOrigin.replace(
    /^(https?:\/\/)ais-dev-/i,
    '$1ais-pre-'
  );
  const cleanCode = code.trim().toUpperCase();
  const baseUrl = `${shareableOrigin}/?code=${encodeURIComponent(cleanCode)}`;

  const test = options?.test;
  if (!test || STARTER_CODES.has(cleanCode)) {
    return baseUrl;
  }

  const bundle = buildPortableTestBundle(test, options);
  const token = encodePortableTestBundle(bundle);
  // Keep URLs safely under common messaging/browser limits
  if (token.length > 10000) {
    return baseUrl;
  }
  return `${baseUrl}&d=${encodeURIComponent(token)}`;
}

/**
 * Extracts and normalizes an assessment join code from a query string.
 */
export function extractJoinCodeFromSearch(search: string): string {
  const params = new URLSearchParams(search);
  const raw = params.get('code') || '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return cleaned.length >= 3 ? cleaned.slice(0, 16) : '';
}

/**
 * Extracts the optional portable test bundle token from a query string.
 */
export function extractShareTokenFromSearch(search: string): string {
  const params = new URLSearchParams(search);
  return params.get('d') || '';
}
