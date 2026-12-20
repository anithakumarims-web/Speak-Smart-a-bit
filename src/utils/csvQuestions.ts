import type { Difficulty, SectionKey } from '../types.ts';

export type McqSectionKey = Exclude<SectionKey, 'essay_writing'>;

export interface ParsedUploadQuestion {
  section: McqSectionKey;
  difficulty: Difficulty;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  microPraise?: string;
}

export interface ParseDefaults {
  defaultSection?: McqSectionKey;
  defaultDifficulty?: Difficulty;
}

export interface SmartParseResult {
  questions: ParsedUploadQuestion[];
  errors: string[];
  detectedFormat: 'text' | 'csv' | 'tsv' | 'json';
}

const VALID_SECTIONS: McqSectionKey[] = [
  'parts_of_speech',
  'tenses',
  'verbs',
  'voices',
  'sentence_correction',
  'speeches',
  'reading_comprehension',
];

const SECTION_ALIASES: Record<string, McqSectionKey> = {
  parts_of_speech: 'parts_of_speech',
  'parts of speech': 'parts_of_speech',
  pos: 'parts_of_speech',
  tenses: 'tenses',
  tense: 'tenses',
  'tenses & aspect': 'tenses',
  verbs: 'verbs',
  verb: 'verbs',
  'verbs & agreement': 'verbs',
  voices: 'voices',
  voice: 'voices',
  'active & passive voice': 'voices',
  'active and passive': 'voices',
  'active passive': 'voices',
  sentence_correction: 'sentence_correction',
  'sentence correction': 'sentence_correction',
  correction: 'sentence_correction',
  grammar: 'sentence_correction',
  speeches: 'speeches',
  speech: 'speeches',
  'direct & indirect speech': 'speeches',
  'direct and indirect': 'speeches',
  reported: 'speeches',
  'reported speech': 'speeches',
  reading_comprehension: 'reading_comprehension',
  'reading comprehension': 'reading_comprehension',
  reading: 'reading_comprehension',
  comprehension: 'reading_comprehension',
  rc: 'reading_comprehension',
};

export const CSV_TEMPLATE = [
  'section,difficulty,prompt,option_a,option_b,option_c,option_d,correct_answer,explanation',
  'tenses,Basic,"She _____ to the library every morning.",go,goes,going,gone,B,"Singular third-person subject takes present simple verb goes."',
  'verbs,Moderate,"Neither the editor nor the writers _____ convinced by the draft.",was,is,were,has been,C,"With neither...nor the verb agrees with the closer plural noun writers."',
  'voices,Advanced,"Convert to passive: They expected the board to approve the grant.",The board was expected to approve the grant.,The board expects approving the grant.,The grant expected the board to approve.,It expected the grant approved.,A,"Reporting verbs with infinitives raise the object to subject in passive voice."',
].join('\n');

export const SMART_PASTE_EXAMPLE = `1. She _____ to the library every morning.
A) go
B) goes
C) going
D) gone
Answer: B
Explanation: Singular third-person subject takes the present simple verb "goes".

2. Neither the teacher nor the students _____ late today.
A) is
B) was
C) were
D) has been
Answer: C
Explanation: With "neither...nor", the verb agrees with the closer plural noun "students".

3. Choose the passive voice: "They finished the report on time."
A) The report is finished on time.
B) The report was finished on time by them. *
C) The report has finished on time.
D) They had finished the report on time.`;

function detectDelimiter(text: string): ',' | '\t' | ';' {
  const sampleLines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5);
  let tabs = 0;
  let semis = 0;
  let commas = 0;
  for (const line of sampleLines) {
    tabs += (line.match(/\t/g) || []).length;
    semis += (line.match(/;/g) || []).length;
    commas += (line.match(/,/g) || []).length;
  }
  if (tabs >= sampleLines.length && tabs >= 3) return '\t';
  if (semis > commas && semis >= 4) return ';';
  return ',';
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeSection(raw: string): McqSectionKey | null {
  const key = raw.trim().toLowerCase();
  if (!key) return null;
  if (SECTION_ALIASES[key]) return SECTION_ALIASES[key];
  const underscored = key.replace(/[\s&-]+/g, '_');
  if ((VALID_SECTIONS as string[]).includes(underscored)) {
    return underscored as McqSectionKey;
  }
  return null;
}

function normalizeDifficulty(raw: string): Difficulty | null {
  const k = raw.trim().toLowerCase();
  if (k === 'basic' || k === 'easy' || k === 'beginner') return 'Basic';
  if (k === 'moderate' || k === 'medium' || k === 'intermediate') return 'Moderate';
  if (k === 'advanced' || k === 'hard' || k === 'expert') return 'Advanced';
  return null;
}

function normalizeCorrectIndex(
  raw: string,
  options?: [string, string, string, string]
): (0 | 1 | 2 | 3) | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const k = cleaned.toUpperCase().replace(/[).:\s]+$/g, '').replace(/^\(/, '');
  if (k === 'A' || k === '0' || k === 'OPTION_A' || k === 'OPT_A') return 0;
  if (k === 'B' || k === '1' || k === 'OPTION_B' || k === 'OPT_B') return 1;
  if (k === 'C' || k === '2' || k === 'OPTION_C' || k === 'OPT_C') return 2;
  if (k === 'D' || k === '3' || k === 'OPTION_D' || k === 'OPT_D') return 3;
  // Support option text match (e.g. Answer: goes)
  if (options) {
    const lower = cleaned.toLowerCase();
    const matchIdx = options.findIndex((o) => o.trim().toLowerCase() === lower);
    if (matchIdx >= 0 && matchIdx <= 3) {
      return matchIdx as 0 | 1 | 2 | 3;
    }
  }
  return null;
}

export function parseQuestionsFromCsv(
  csvText: string,
  defaults?: ParseDefaults
): {
  questions: ParsedUploadQuestion[];
  errors: string[];
  delimiter: ',' | '\t' | ';';
} {
  const stripped = csvText.replace(/^\uFEFF/, '');
  const lines = stripped
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { questions: [], errors: ['The file is empty.'], delimiter: ',' };
  }

  const delimiter = detectDelimiter(stripped);
  const firstRowRaw = parseDelimitedLine(lines[0], delimiter);
  const headers = firstRowRaw.map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));

  const headerKeywords = [
    'prompt',
    'question',
    'option_a',
    'opt_a',
    'a',
    'section',
    'answer',
    'correct_answer',
    'correct',
  ];
  const headerMatches = headers.filter((h) => headerKeywords.includes(h)).length;
  const hasHeader = headerMatches >= 2;
  const startIdx = hasHeader ? 1 : 0;

  const colIdx = (names: string[], fallback: number): number => {
    if (!hasHeader) return fallback;
    for (const n of names) {
      const idx = headers.indexOf(n);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  // Detect compact format without section/difficulty: question, a, b, c, d, answer
  const looksCompactNoHeader = !hasHeader && firstRowRaw.length >= 6 && firstRowRaw.length <= 7;

  const iSec = looksCompactNoHeader ? -1 : colIdx(['section', 'topic', 'category'], 0);
  const iDiff = looksCompactNoHeader ? -1 : colIdx(['difficulty', 'level', 'tier'], 1);
  const iPrompt = looksCompactNoHeader
    ? 0
    : colIdx(['prompt', 'question', 'stem', 'q'], 2);
  const iA = looksCompactNoHeader ? 1 : colIdx(['option_a', 'a', 'opt_a', 'choice_a', 'option1'], 3);
  const iB = looksCompactNoHeader ? 2 : colIdx(['option_b', 'b', 'opt_b', 'choice_b', 'option2'], 4);
  const iC = looksCompactNoHeader ? 3 : colIdx(['option_c', 'c', 'opt_c', 'choice_c', 'option3'], 5);
  const iD = looksCompactNoHeader ? 4 : colIdx(['option_d', 'd', 'opt_d', 'choice_d', 'option4'], 6);
  const iAns = looksCompactNoHeader
    ? 5
    : colIdx(['correct_answer', 'answer', 'correct', 'correct_index', 'ans', 'key'], 7);
  const iExp = looksCompactNoHeader
    ? 6
    : colIdx(['explanation', 'rationale', 'note', 'reason'], 8);

  const questions: ParsedUploadQuestion[] = [];
  const errors: string[] = [];

  for (let row = startIdx; row < lines.length; row++) {
    const cells = parseDelimitedLine(lines[row], delimiter);
    const lineNo = row + 1;

    const rawSec = iSec >= 0 ? cells[iSec] || '' : '';
    const section =
      normalizeSection(rawSec) || defaults?.defaultSection || null;
    if (!section) {
      errors.push(`Row ${lineNo}: Unknown section "${rawSec}". Set a Default Section above or fix the row.`);
      continue;
    }

    const rawDiff = iDiff >= 0 ? cells[iDiff] || '' : '';
    const difficulty =
      normalizeDifficulty(rawDiff) || defaults?.defaultDifficulty || 'Basic';

    const prompt = iPrompt >= 0 ? (cells[iPrompt] || '').trim() : '';
    const a = iA >= 0 ? (cells[iA] || '').trim() : '';
    const b = iB >= 0 ? (cells[iB] || '').trim() : '';
    const c = iC >= 0 ? (cells[iC] || '').trim() : '';
    const d = iD >= 0 ? (cells[iD] || '').trim() : '';
    const rawAns = iAns >= 0 ? (cells[iAns] || '').trim() : '';
    const options: [string, string, string, string] = [a, b, c, d];
    const correctIndex = normalizeCorrectIndex(rawAns, options);
    const explanation =
      (iExp >= 0 ? (cells[iExp] || '').trim() : '') ||
      'Review the highlighted rule for this question.';

    if (!prompt || !a || !b || !c || !d) {
      errors.push(`Row ${lineNo}: Missing question prompt or one of options A–D.`);
      continue;
    }
    if (correctIndex === null) {
      errors.push(`Row ${lineNo}: Could not read answer "${rawAns}" (use A, B, C, D or exact option text).`);
      continue;
    }

    questions.push({
      section,
      difficulty,
      prompt,
      options,
      correctIndex,
      explanation,
    });
  }

  return { questions, errors, delimiter };
}

export function parseQuestionsFromJson(
  jsonText: string,
  defaults?: ParseDefaults
): {
  questions: ParsedUploadQuestion[];
  errors: string[];
} {
  try {
    const parsed = JSON.parse(jsonText.replace(/^\uFEFF/, ''));
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.questions)
        ? parsed.questions
        : null;

    if (!list) {
      return {
        questions: [],
        errors: ['JSON must be an array of question objects (or { "questions": [...] }).'],
      };
    }

    const questions: ParsedUploadQuestion[] = [];
    const errors: string[] = [];

    list.forEach((item: Record<string, unknown>, idx: number) => {
      const rowNo = idx + 1;
      const section =
        normalizeSection(String(item.section || item.topic || '')) ||
        defaults?.defaultSection ||
        null;
      const difficulty =
        normalizeDifficulty(String(item.difficulty || item.level || '')) ||
        defaults?.defaultDifficulty ||
        'Basic';
      const prompt = String(item.prompt || item.question || '').trim();
      const opts = Array.isArray(item.options)
        ? item.options.map((o) => String(o).trim())
        : [item.option_a, item.option_b, item.option_c, item.option_d]
            .filter((v) => v !== undefined)
            .map((o) => String(o).trim());
      const rawCorrect =
        item.correctIndex !== undefined
          ? String(item.correctIndex)
          : String(item.correctAnswer ?? item.correct_answer ?? item.answer ?? '');
      const typedOpts =
        opts.length === 4 ? ([opts[0], opts[1], opts[2], opts[3]] as [string, string, string, string]) : undefined;
      const correctIndex = normalizeCorrectIndex(rawCorrect, typedOpts);
      const explanation =
        String(item.explanation || '').trim() ||
        'Review the highlighted rule for this question.';

      if (!section) {
        errors.push(`Item ${rowNo}: Invalid section "${String(item.section || '')}".`);
        return;
      }
      if (!prompt || !typedOpts || typedOpts.some((o) => !o)) {
        errors.push(`Item ${rowNo}: Provide a prompt and exactly 4 non-empty options.`);
        return;
      }
      if (correctIndex === null) {
        errors.push(`Item ${rowNo}: Provide correctIndex (0–3) or answer (A–D).`);
        return;
      }

      questions.push({
        section,
        difficulty,
        prompt,
        options: typedOpts,
        correctIndex,
        explanation,
        microPraise: typeof item.microPraise === 'string' ? item.microPraise.trim() : undefined,
      });
    });

    return { questions, errors };
  } catch {
    return { questions: [], errors: ['Could not parse JSON. Check syntax and try again.'] };
  }
}

function splitInlineOptions(line: string): Array<{ label: string; text: string; starred: boolean }> {
  // Matches inline options like: "A) go   B) goes   C) going   D) gone"
  const regex = /(?:^|\s)(\*?)[\(\[]?([A-Da-d])[\)\].:-]\s+/g;
  const matches: Array<{ index: number; end: number; label: string; starred: boolean }> = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(line)) !== null) {
    matches.push({
      index: m.index,
      end: m.index + m[0].length,
      label: m[2].toUpperCase(),
      starred: Boolean(m[1]),
    });
  }
  if (matches.length < 2) return [];

  const extracted: Array<{ label: string; text: string; starred: boolean }> = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].end;
    const end = i + 1 < matches.length ? matches[i + 1].index : line.length;
    let text = line.slice(start, end).trim();
    let starred = matches[i].starred;
    if (text.endsWith('*')) {
      starred = true;
      text = text.slice(0, -1).trim();
    }
    extracted.push({ label: matches[i].label, text, starred });
  }
  return extracted;
}

export function detectPasteFormat(rawText: string): 'text' | 'csv' | 'tsv' | 'json' {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return 'text';
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) return 'json';
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return 'text';
  const tabCount = (lines[0].match(/\t/g) || []).length;
  if (tabCount >= 4) return 'tsv';
  const lowerFirst = lines[0].toLowerCase();
  if (
    (lowerFirst.includes('prompt') || lowerFirst.includes('question')) &&
    (lowerFirst.includes('option_a') || lowerFirst.includes('answer'))
  ) {
    return 'csv';
  }
  // Single-line comma-heavy check when there are no A)/B) lines
  const hasOptionPrefix = lines.some((l) => /^\*?\(?[A-Da-d][\)\].:-]\s+/.test(l));
  if (!hasOptionPrefix && (lines[0].match(/,/g) || []).length >= 5) {
    return 'csv';
  }
  return 'text';
}

export function parseQuestionsFromSmartText(
  rawText: string,
  defaults?: ParseDefaults
): SmartParseResult {
  const detectedFormat = detectPasteFormat(rawText);

  if (detectedFormat === 'json') {
    const res = parseQuestionsFromJson(rawText, defaults);
    return { ...res, detectedFormat: 'json' };
  }
  if (detectedFormat === 'tsv' || detectedFormat === 'csv') {
    const res = parseQuestionsFromCsv(rawText, defaults);
    return {
      questions: res.questions,
      errors: res.errors,
      detectedFormat: res.delimiter === '\t' ? 'tsv' : 'csv',
    };
  }

  // Plain text parser for Word / Google Docs / WhatsApp / PDF copies
  const lines = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');

  interface DraftBlock {
    promptLines: string[];
    options: Partial<Record<'A' | 'B' | 'C' | 'D', string>>;
    starredLabel: 'A' | 'B' | 'C' | 'D' | null;
    answerRaw: string;
    explanation: string;
    section: McqSectionKey | null;
    difficulty: Difficulty | null;
  }

  const blocks: DraftBlock[] = [];
  const state: { current: DraftBlock | null } = { current: null };

  const ensureBlock = (): DraftBlock => {
    if (!state.current) {
      state.current = {
        promptLines: [],
        options: {},
        starredLabel: null,
        answerRaw: '',
        explanation: '',
        section: null,
        difficulty: null,
      };
    }
    return state.current;
  };

  const flushBlock = () => {
    if (!state.current) return;
    if (state.current.promptLines.length > 0 || Object.keys(state.current.options).length > 0) {
      blocks.push(state.current);
    }
    state.current = null;
  };

  const optionCountOf = (b: DraftBlock | null) => (b ? Object.keys(b.options).length : 0);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      // Blank line separates blocks once we already have at least 2 options or an answer
      if (state.current && (optionCountOf(state.current) >= 2 || state.current.answerRaw)) {
        flushBlock();
      }
      continue;
    }

    // Check section/difficulty metadata line
    const metaSecMatch = line.match(/^(?:section|topic|category)\s*[:=-]\s*(.+)$/i);
    if (metaSecMatch) {
      const b = ensureBlock();
      b.section = normalizeSection(metaSecMatch[1]);
      continue;
    }
    const metaDiffMatch = line.match(/^(?:difficulty|level|tier)\s*[:=-]\s*(.+)$/i);
    if (metaDiffMatch) {
      const b = ensureBlock();
      b.difficulty = normalizeDifficulty(metaDiffMatch[1]);
      continue;
    }

    // Check explanation line
    const expMatch = line.match(/^(?:explanation|rationale|reason|note)\s*[:=-]\s*(.+)$/i);
    if (expMatch && state.current) {
      state.current.explanation = expMatch[1].trim();
      continue;
    }

    // Check answer line
    const ansMatch = line.match(
      /^(?:correct\s*answer|correct\s*option|correct|answer|ans|key)\s*[:=-]\s*(.+)$/i
    );
    if (ansMatch && state.current) {
      state.current.answerRaw = ansMatch[1].trim();
      continue;
    }

    // Check multiple options packed onto a single line (e.g., "A) go  B) goes  C) going  D) gone")
    const inlineOpts = splitInlineOptions(line);
    if (inlineOpts.length >= 2) {
      const b = ensureBlock();
      for (const opt of inlineOpts) {
        const lbl = opt.label as 'A' | 'B' | 'C' | 'D';
        b.options[lbl] = opt.text;
        if (opt.starred) b.starredLabel = lbl;
      }
      continue;
    }

    // Check single option line (e.g. "A) goes", "(b) goes", "*B. goes", "C: goes *")
    const optMatch = line.match(/^(\*?)[\(\[]?([A-Da-d])[\)\].:-]\s*(.+)$/);
    if (optMatch) {
      const lbl = optMatch[2].toUpperCase() as 'A' | 'B' | 'C' | 'D';
      let optText = optMatch[3].trim();
      let starred = Boolean(optMatch[1]);
      if (optText.endsWith('*')) {
        starred = true;
        optText = optText.slice(0, -1).trim();
      }
      const b = ensureBlock();
      // Only treat as option if we already have a prompt (or line uses A/B/C/D sequentially)
      if (b.promptLines.length > 0) {
        b.options[lbl] = optText;
        if (starred) b.starredLabel = lbl;
        continue;
      }
    }

    // If current block already has options or answer, a new numbered/non-option line starts a new question!
    const isNewQuestionLine = /^(?:q(?:uestion)?\s*)?\d+[\)\].:-]\s+/i.test(line);
    if (state.current && (optionCountOf(state.current) >= 4 || state.current.answerRaw || (isNewQuestionLine && optionCountOf(state.current) > 0))) {
      flushBlock();
    }

    const b = ensureBlock();

    // Parse optional inline bracket tag like "[Tenses | Basic]" at start of prompt
    let cleanPrompt = line.replace(/^(?:q(?:uestion)?\s*)?\d+[\)\].:-]\s+/i, '').trim();
    const tagMatch = cleanPrompt.match(/^\[([^\]]+)\]\s*(.+)$/);
    if (tagMatch) {
      const parts = tagMatch[1].split(/[|,\/]/).map((p) => p.trim());
      for (const p of parts) {
        const s = normalizeSection(p);
        const d = normalizeDifficulty(p);
        if (s && !b.section) b.section = s;
        if (d && !b.difficulty) b.difficulty = d;
      }
      cleanPrompt = tagMatch[2].trim();
    }

    if (cleanPrompt) {
      b.promptLines.push(cleanPrompt);
    }
  }
  flushBlock();

  const questions: ParsedUploadQuestion[] = [];
  const errors: string[] = [];

  if (blocks.length === 0) {
    return {
      questions: [],
      errors: ['No questions detected. Paste numbered questions with options A–D and "Answer: B", or click "Try Example".'],
      detectedFormat: 'text',
    };
  }

  blocks.forEach((b, idx) => {
    const qNo = idx + 1;
    const prompt = b.promptLines.join(' ').trim();
    const a = (b.options.A || '').trim();
    const bOpt = (b.options.B || '').trim();
    const c = (b.options.C || '').trim();
    const d = (b.options.D || '').trim();

    if (!prompt || !a || !bOpt || !c || !d) {
      errors.push(`Question ${qNo}: Missing prompt or one of options A–D.`);
      return;
    }

    const options: [string, string, string, string] = [a, bOpt, c, d];
    const correctIndex =
      normalizeCorrectIndex(b.answerRaw, options) ??
      (b.starredLabel ? normalizeCorrectIndex(b.starredLabel) : null);

    if (correctIndex === null) {
      errors.push(`Question ${qNo}: Missing answer (add "Answer: A/B/C/D" or mark the right option with *).`);
      return;
    }

    questions.push({
      section: b.section || defaults?.defaultSection || 'sentence_correction',
      difficulty: b.difficulty || defaults?.defaultDifficulty || 'Basic',
      prompt,
      options,
      correctIndex,
      explanation: b.explanation || 'Review the highlighted rule for this question.',
    });
  });

  return { questions, errors, detectedFormat: 'text' };
}
