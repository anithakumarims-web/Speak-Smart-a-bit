import React from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { SECTION_MAP, SECTION_META } from '../data/questions.ts';
import type {
  Difficulty,
  EssayPrompt,
  McqQuestion,
  ReadingPassage,
  SectionKey,
} from '../types.ts';
import {
  CSV_TEMPLATE,
  detectPasteFormat,
  parseQuestionsFromJson,
  parseQuestionsFromSmartText,
  SMART_PASTE_EXAMPLE,
  type McqSectionKey,
  type ParsedUploadQuestion,
} from '../utils/csvQuestions.ts';

interface QuestionBankTabProps {
  questions: McqQuestion[];
  passages: ReadingPassage[];
  essays: EssayPrompt[];
  customQuestionIds: string[];
  onBankChanged: () => void;
}

const MCQ_SECTIONS = SECTION_META.filter((s) => s.key !== 'essay_writing') as Array<
  (typeof SECTION_META)[number] & { key: McqSectionKey }
>;

const FORMAT_LABELS: Record<'text' | 'csv' | 'tsv' | 'json', string> = {
  text: 'Plain Text',
  csv: 'CSV',
  tsv: 'Excel / Sheet',
  json: 'JSON',
};

export function QuestionBankTab({
  questions,
  passages,
  essays,
  customQuestionIds,
  onBankChanged,
}: QuestionBankTabProps) {
  const [mode, setMode] = React.useState<'paste' | 'file' | 'single' | 'essay'>('paste');

  // Shared defaults for Paste & File upload
  const [defaultSection, setDefaultSection] = React.useState<McqSectionKey>('tenses');
  const [defaultDifficulty, setDefaultDifficulty] = React.useState<Difficulty>('Basic');

  // Quick Paste state
  const [pasteText, setPasteText] = React.useState('');

  // File drag-and-drop state
  const [draggingFile, setDraggingFile] = React.useState(false);
  const [uploadedFileName, setUploadedFileName] = React.useState('');
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Shared batch preview state (for both Paste & File)
  const [previewBatch, setPreviewBatch] = React.useState<ParsedUploadQuestion[]>([]);
  const [previewFormat, setPreviewFormat] = React.useState<'text' | 'csv' | 'tsv' | 'json' | null>(null);
  const [parseErrors, setParseErrors] = React.useState<string[]>([]);
  const [uploadMsg, setUploadMsg] = React.useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [importing, setImporting] = React.useState(false);

  // Single question form
  const [section, setSection] = React.useState<McqSectionKey>('tenses');
  const [difficulty, setDifficulty] = React.useState<Difficulty>('Basic');
  const [prompt, setPrompt] = React.useState('');
  const [optA, setOptA] = React.useState('');
  const [optB, setOptB] = React.useState('');
  const [optC, setOptC] = React.useState('');
  const [optD, setOptD] = React.useState('');
  const [correctIndex, setCorrectIndex] = React.useState<0 | 1 | 2 | 3>(0);
  const [explanation, setExplanation] = React.useState('');
  const [passageId, setPassageId] = React.useState('');
  const [newPassageTitle, setNewPassageTitle] = React.useState('');
  const [newPassageBody, setNewPassageBody] = React.useState('');
  const [singleMsg, setSingleMsg] = React.useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [savingSingle, setSavingSingle] = React.useState(false);

  // Essay prompt form
  const [essayTitle, setEssayTitle] = React.useState('');
  const [essayDiff, setEssayDiff] = React.useState<Difficulty>('Moderate');
  const [essayPromptText, setEssayPromptText] = React.useState('');
  const [essayMinWords, setEssayMinWords] = React.useState(90);
  const [essayKeywords, setEssayKeywords] = React.useState('');
  const [essayMsg, setEssayMsg] = React.useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [savingEssay, setSavingEssay] = React.useState(false);

  // List filter
  const [filterSection, setFilterSection] = React.useState<string>('All');
  const [filterSource, setFilterSource] = React.useState<'all' | 'custom' | 'builtin'>('all');

  const customSet = React.useMemo(() => new Set(customQuestionIds), [customQuestionIds]);
  const liveDetectedFormat = React.useMemo(
    () => (pasteText.trim() ? detectPasteFormat(pasteText) : null),
    [pasteText]
  );

  const handleDownloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'verbal-ability-questions-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const runSmartParse = (text: string) => {
    setUploadMsg(null);
    const parsed = parseQuestionsFromSmartText(text, {
      defaultSection,
      defaultDifficulty,
    });
    setPreviewBatch(parsed.questions);
    setParseErrors(parsed.errors);
    setPreviewFormat(parsed.detectedFormat);
  };

  const handleLoadExample = () => {
    setPasteText(SMART_PASTE_EXAMPLE);
    runSmartParse(SMART_PASTE_EXAMPLE);
  };

  const processUploadedFile = async (file: File) => {
    setUploadMsg(null);
    setUploadedFileName(file.name);
    const text = await file.text();
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.json')) {
      const parsed = parseQuestionsFromJson(text, { defaultSection, defaultDifficulty });
      setPreviewBatch(parsed.questions);
      setParseErrors(parsed.errors);
      setPreviewFormat('json');
    } else {
      runSmartParse(text);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
  };

  const updatePreviewRow = (
    idx: number,
    patch: Partial<Pick<ParsedUploadQuestion, 'section' | 'difficulty' | 'correctIndex'>>
  ) => {
    setPreviewBatch((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const removePreviewRow = (idx: number) => {
    setPreviewBatch((prev) => prev.filter((_, i) => i !== idx));
  };

  const applyDefaultsToPreview = () => {
    setPreviewBatch((prev) =>
      prev.map((row) => ({
        ...row,
        section: defaultSection,
        difficulty: defaultDifficulty,
      }))
    );
  };

  const handleConfirmImport = async () => {
    if (previewBatch.length === 0) return;
    setImporting(true);
    setUploadMsg(null);
    try {
      const res = await fetch('/api/questions/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions: previewBatch }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadMsg({ tone: 'err', text: data.error || 'Import failed.' });
      } else {
        setUploadMsg({
          tone: 'ok',
          text: `Added ${data.addedCount} question${data.addedCount === 1 ? '' : 's'} to your Question Bank. You can use them right away in Create Test.`,
        });
        setPreviewBatch([]);
        setParseErrors([]);
        setPreviewFormat(null);
        setPasteText('');
        setUploadedFileName('');
        onBankChanged();
      }
    } catch {
      setUploadMsg({ tone: 'err', text: 'Network error while importing questions.' });
    } finally {
      setImporting(false);
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSingle(true);
    setSingleMsg(null);
    try {
      const res = await fetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section,
          difficulty,
          prompt,
          options: [optA, optB, optC, optD],
          correctIndex,
          explanation,
          passageId: section === 'reading_comprehension' && !newPassageTitle ? passageId : undefined,
          newPassageTitle: section === 'reading_comprehension' ? newPassageTitle : undefined,
          newPassageBody: section === 'reading_comprehension' ? newPassageBody : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSingleMsg({ tone: 'err', text: data.error || 'Could not save question.' });
      } else {
        setSingleMsg({
          tone: 'ok',
          text: 'Question saved! Ready to type the next one.',
        });
        setPrompt('');
        setOptA('');
        setOptB('');
        setOptC('');
        setOptD('');
        setExplanation('');
        setNewPassageTitle('');
        setNewPassageBody('');
        onBankChanged();
      }
    } catch {
      setSingleMsg({ tone: 'err', text: 'Network error while saving question.' });
    } finally {
      setSavingSingle(false);
    }
  };

  const handleAddEssay = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEssay(true);
    setEssayMsg(null);
    try {
      const res = await fetch('/api/essays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: essayTitle,
          difficulty: essayDiff,
          prompt: essayPromptText,
          minWords: essayMinWords,
          recommendedWords: essayMinWords + 60,
          sampleKeywords: essayKeywords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEssayMsg({ tone: 'err', text: data.error || 'Could not save essay prompt.' });
      } else {
        setEssayMsg({ tone: 'ok', text: 'Essay prompt added! Pick it when creating a test with Essay Writing.' });
        setEssayTitle('');
        setEssayPromptText('');
        setEssayKeywords('');
        onBankChanged();
      }
    } catch {
      setEssayMsg({ tone: 'err', text: 'Network error while saving essay prompt.' });
    } finally {
      setSavingEssay(false);
    }
  };

  const handleDeleteCustom = async (id: string) => {
    const res = await fetch(`/api/questions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) onBankChanged();
  };

  const filteredQuestions = questions.filter((q) => {
    if (filterSection !== 'All' && q.section !== filterSection) return false;
    if (filterSource === 'custom' && !customSet.has(q.id)) return false;
    if (filterSource === 'builtin' && customSet.has(q.id)) return false;
    return true;
  });

  const renderSharedPreview = () => (
    <>
      {parseErrors.length > 0 && (
        <div className="rounded-xl border border-[#FCA5A5] bg-red-950/40 p-4 space-y-1">
          <p className="text-xs font-semibold text-[#5B21B6]">
            Skipped {parseErrors.length} item{parseErrors.length === 1 ? '' : 's'} — fix in your text or file if needed:
          </p>
          {parseErrors.slice(0, 6).map((err) => (
            <p key={err} className="text-xs text-[#991B1B]/85">
              {err}
            </p>
          ))}
        </div>
      )}

      {uploadMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            uploadMsg.tone === 'ok'
              ? 'border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {uploadMsg.text}
        </div>
      )}

      {previewBatch.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-[#E6DCF5]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-sm font-semibold text-[#1E1138]">
                Ready to import {previewBatch.length} question{previewBatch.length === 1 ? '' : 's'}
              </p>
              {previewFormat && (
                <span className="font-mono text-[0.68rem] uppercase tracking-wider text-[#5B21B6]">
                  {FORMAT_LABELS[previewFormat]}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={applyDefaultsToPreview}
                className="px-3 py-2 text-xs font-semibold text-[#332255] bg-[#FAF8FD] border border-[#E6DCF5] hover:bg-[#F3EEFB] rounded-lg"
                title="Set every row below to the Default Section & Difficulty"
              >
                Apply defaults to all
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewBatch([]);
                  setParseErrors([]);
                  setPreviewFormat(null);
                }}
                className="px-3 py-2 text-xs font-semibold text-[#594B75] hover:bg-[#F3EEFB] rounded-lg"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                {importing ? 'Importing...' : `Import ${previewBatch.length} Question${previewBatch.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6DCF5] bg-[#FAF8FD] overflow-x-auto max-h-80">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E6DCF5] text-[#72648E] font-mono uppercase">
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Level</th>
                  <th className="py-2.5 px-3">Question &amp; Options</th>
                  <th className="py-2.5 px-3">Answer</th>
                  <th className="py-2.5 px-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEFB]">
                {previewBatch.map((q, idx) => (
                  <tr key={idx} className="align-top">
                    <td className="py-2.5 px-3">
                      <select
                        value={q.section}
                        onChange={(e) =>
                          updatePreviewRow(idx, { section: e.target.value as McqSectionKey })
                        }
                        aria-label={`Section for question ${idx + 1}`}
                        className="px-2 py-1 text-[0.72rem] rounded border border-[#E6DCF5] bg-white text-[#5B21B6]"
                      >
                        {MCQ_SECTIONS.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.shortLabel}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={q.difficulty}
                        onChange={(e) =>
                          updatePreviewRow(idx, { difficulty: e.target.value as Difficulty })
                        }
                        aria-label={`Difficulty for question ${idx + 1}`}
                        className="px-2 py-1 text-[0.72rem] rounded border border-[#E6DCF5] bg-white text-[#1E1138]"
                      >
                        <option value="Basic">Basic</option>
                        <option value="Moderate">Moderate</option>
                        <option value="Advanced">Advanced</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 max-w-md">
                      <p className="text-[#1E1138] font-medium leading-snug">{q.prompt}</p>
                      <p className="mt-1 text-[0.7rem] text-[#72648E] truncate">
                        A: {q.options[0]} · B: {q.options[1]} · C: {q.options[2]} · D: {q.options[3]}
                      </p>
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={q.correctIndex}
                        onChange={(e) =>
                          updatePreviewRow(idx, {
                            correctIndex: Number(e.target.value) as 0 | 1 | 2 | 3,
                          })
                        }
                        aria-label={`Correct answer for question ${idx + 1}`}
                        className="px-2 py-1 font-mono text-[0.72rem] font-bold rounded border border-[#6EE7B7] bg-white text-[#047857]"
                      >
                        <option value={0}>A</option>
                        <option value={1}>B</option>
                        <option value={2}>C</option>
                        <option value={3}>D</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => removePreviewRow(idx)}
                        aria-label={`Remove question ${idx + 1} from preview`}
                        className="w-7 h-7 rounded border border-[#E6DCF5] text-[#72648E] hover:text-[#DC2626] hover:bg-[#FEF2F2] inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[0.72rem] text-[#72648E]">
            Tip: You can adjust any row&apos;s section, difficulty, or correct answer right here before importing.
          </p>
        </div>
      )}
    </>
  );

  const renderDefaultsBar = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#FAF8FD] border border-[#E6DCF5]">
      <div>
        <label htmlFor="qb-default-section" className="block text-[0.72rem] font-semibold text-[#594B75] mb-1">
          Default Section (used when not specified)
        </label>
        <select
          id="qb-default-section"
          value={defaultSection}
          onChange={(e) => setDefaultSection(e.target.value as McqSectionKey)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138]"
        >
          {MCQ_SECTIONS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="qb-default-diff" className="block text-[0.72rem] font-semibold text-[#594B75] mb-1">
          Default Difficulty (used when not specified)
        </label>
        <select
          id="qb-default-diff"
          value={defaultDifficulty}
          onChange={(e) => setDefaultDifficulty(e.target.value as Difficulty)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138]"
        >
          <option value="Basic">Basic</option>
          <option value="Moderate">Moderate</option>
          <option value="Advanced">Advanced</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="bg-white rounded-xl border border-[#E6DCF5] p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#1E1138]">
              Upload Questions
            </h2>
            <p className="mt-1 text-sm text-[#594B75]">
              Paste directly from Word, Google Docs, WhatsApp, or Excel — or drag and drop a spreadsheet file.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#FAF8FD] border border-[#E6DCF5] rounded-lg overflow-x-auto">
            {(
              [
                { id: 'paste', label: 'Quick Paste' },
                { id: 'file', label: 'Upload File' },
                { id: 'single', label: 'Single MCQ' },
                { id: 'essay', label: 'Essay Prompt' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setUploadMsg(null);
                }}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === item.id
                    ? 'bg-[#5B21B6] text-white'
                    : 'text-[#594B75] hover:text-[#1E1138]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* MODE 1: QUICK PASTE (FASTEST) */}
        {mode === 'paste' && (
          <div className="space-y-4">
            {renderDefaultsBar()}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="qb-paste-box" className="text-sm font-semibold text-[#1E1138] inline-flex items-center gap-2">
                  <ClipboardPaste className="w-4 h-4 text-[#5B21B6]" />
                  Paste your questions here
                </label>
                <div className="flex items-center gap-3 text-xs">
                  {liveDetectedFormat && (
                    <span className="font-mono text-[#5B21B6]">
                      Detected: {FORMAT_LABELS[liveDetectedFormat]}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleLoadExample}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#332255] hover:text-[#5B21B6] transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Try Example
                  </button>
                </div>
              </div>

              <textarea
                id="qb-paste-box"
                rows={8}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={`1. She _____ to the library every morning.\nA) go\nB) goes\nC) going\nD) gone\nAnswer: B\n\nTip: You can also mark the right answer with * (e.g. B) goes *), paste rows straight from Excel / Google Sheets, or paste CSV / JSON.`}
                className="w-full px-4 py-3 font-mono text-xs leading-relaxed rounded-xl border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] focus:outline-none focus:ring-2 focus:ring-[#5B21B6]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#72648E]">
                Works with <span className="text-[#332255] font-medium">A) / a. / (A)</span> options, <span className="text-[#332255] font-medium">Answer: B</span> or <span className="text-[#332255] font-medium">*</span> marks, Excel copy-paste, CSV, and JSON.
              </p>
              <div className="flex items-center gap-2">
                {pasteText.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setPasteText('');
                      setPreviewBatch([]);
                      setParseErrors([]);
                      setPreviewFormat(null);
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-[#594B75] hover:bg-[#F3EEFB] rounded-lg"
                  >
                    Clear text
                  </button>
                )}
                <button
                  type="button"
                  disabled={!pasteText.trim()}
                  onClick={() => runSmartParse(pasteText)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Preview Questions
                </button>
              </div>
            </div>

            {renderSharedPreview()}
          </div>
        )}

        {/* MODE 2: DRAG & DROP FILE UPLOAD */}
        {mode === 'file' && (
          <div className="space-y-5">
            {renderDefaultsBar()}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingFile(true);
              }}
              onDragLeave={() => setDraggingFile(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-8 text-center space-y-4 transition-colors ${
                draggingFile
                  ? 'border-[#5B21B6] bg-[#F3EEFB]'
                  : 'border-[#D0C2EA] bg-[#FAF8FD]'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-[#F3EEFB] border border-[#E6DCF5] mx-auto flex items-center justify-center">
                <FileSpreadsheet className="w-6 h-6 text-[#5B21B6]" />
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#1E1138]">
                  {draggingFile
                    ? 'Drop your file to preview'
                    : uploadedFileName
                      ? `Loaded: ${uploadedFileName}`
                      : 'Drag & drop your file here'}
                </p>
                <p className="mt-1 text-xs text-[#594B75] max-w-lg mx-auto leading-relaxed">
                  Supports <span className="font-mono text-[#5B21B6]">.csv</span>, <span className="font-mono text-[#5B21B6]">.tsv</span> (Excel / Sheets), <span className="font-mono text-[#5B21B6]">.json</span>, and plain <span className="font-mono text-[#5B21B6]">.txt</span> files. If section or difficulty columns are missing, the defaults above are applied automatically.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.json,.txt,text/csv,text/tab-separated-values,text/plain,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Choose File
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#1E1138] bg-white border border-[#E6DCF5] hover:bg-[#F3EEFB] rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download Sample CSV
                </button>
              </div>
            </div>

            {renderSharedPreview()}
          </div>
        )}

        {/* MODE 3: SINGLE MCQ */}
        {mode === 'single' && (
          <form onSubmit={handleAddSingle} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                  Section / Topic
                </label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value as McqSectionKey)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138]"
                >
                  {MCQ_SECTIONS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                  Difficulty Tier
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138]"
                >
                  <option value="Basic">Basic</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            {section === 'reading_comprehension' && (
              <div className="rounded-xl border border-[#E6DCF5] bg-[#FAF8FD] p-4 space-y-3">
                <label className="block text-xs font-semibold text-[#5B21B6]">
                  Reading Passage (optional — pick existing or paste new)
                </label>
                <select
                  value={passageId}
                  onChange={(e) => setPassageId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138]"
                >
                  <option value="">Attach a new passage below (or leave blank)</option>
                  {passages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.difficulty}: {p.title}
                    </option>
                  ))}
                </select>
                {!passageId && (
                  <div className="grid grid-cols-1 gap-2.5">
                    <input
                      value={newPassageTitle}
                      onChange={(e) => setNewPassageTitle(e.target.value)}
                      placeholder="New passage title (optional)"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138] placeholder:text-[#72648E]"
                    />
                    <textarea
                      rows={3}
                      value={newPassageBody}
                      onChange={(e) => setNewPassageBody(e.target.value)}
                      placeholder="Paste reading passage text (use blank line between paragraphs)..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#E6DCF5] bg-white text-[#1E1138] placeholder:text-[#72648E]"
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                Question Prompt
              </label>
              <textarea
                rows={2}
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder='e.g. Identify the tense: "She had finished the draft before noon."'
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { idx: 0 as const, label: 'Option A', val: optA, set: setOptA },
                { idx: 1 as const, label: 'Option B', val: optB, set: setOptB },
                { idx: 2 as const, label: 'Option C', val: optC, set: setOptC },
                { idx: 3 as const, label: 'Option D', val: optD, set: setOptD },
              ].map((opt) => (
                <div key={opt.idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correct_option"
                    checked={correctIndex === opt.idx}
                    onChange={() => setCorrectIndex(opt.idx)}
                    aria-label={`Mark ${opt.label} as correct`}
                    className="h-4 w-4 accent-[#5B21B6] shrink-0"
                  />
                  <input
                    required
                    value={opt.val}
                    onChange={(e) => opt.set(e.target.value)}
                    placeholder={`${opt.label}${correctIndex === opt.idx ? ' (Correct)' : ''}`}
                    className={`flex-1 px-3 py-2 text-sm rounded-lg border bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E] ${
                      correctIndex === opt.idx ? 'border-[#5B21B6]' : 'border-[#E6DCF5]'
                    }`}
                  />
                </div>
              ))}
            </div>
            <p className="text-[0.72rem] text-[#72648E]">
              Select the radio button next to the correct option. Your section and difficulty stay selected for rapid entry.
            </p>

            <div>
              <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                Explanation (optional — shown after answering &amp; in review)
              </label>
              <input
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Briefly explain why the correct answer works..."
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E]"
              />
            </div>

            {singleMsg && (
              <div
                className={`rounded-lg border px-4 py-2.5 text-sm ${
                  singleMsg.tone === 'ok'
                    ? 'border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]'
                    : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {singleMsg.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSingle}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {savingSingle ? 'Saving...' : 'Save & Add Another'}
              </button>
            </div>
          </form>
        )}

        {/* MODE 4: ESSAY PROMPT */}
        {mode === 'essay' && (
          <form onSubmit={handleAddEssay} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                  Essay Title
                </label>
                <input
                  required
                  value={essayTitle}
                  onChange={(e) => setEssayTitle(e.target.value)}
                  placeholder="e.g. Teamwork vs. Independent Study"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                  Difficulty
                </label>
                <select
                  value={essayDiff}
                  onChange={(e) => setEssayDiff(e.target.value as Difficulty)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138]"
                >
                  <option value="Basic">Basic</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                Essay Prompt Instructions
              </label>
              <textarea
                rows={3}
                required
                value={essayPromptText}
                onChange={(e) => setEssayPromptText(e.target.value)}
                placeholder="Write the full question students will respond to..."
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                  Minimum Words
                </label>
                <input
                  type="number"
                  min={30}
                  max={400}
                  value={essayMinWords}
                  onChange={(e) => setEssayMinWords(Number(e.target.value) || 80)}
                  className="w-full px-3.5 py-2.5 font-mono text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#332255] mb-1.5">
                  Topic Keywords (comma-separated for rubric check)
                </label>
                <input
                  value={essayKeywords}
                  onChange={(e) => setEssayKeywords(e.target.value)}
                  placeholder="e.g. collaboration, focus, communication, balance"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138] placeholder:text-[#72648E]"
                />
              </div>
            </div>

            {essayMsg && (
              <div
                className={`rounded-lg border px-4 py-2.5 text-sm ${
                  essayMsg.tone === 'ok'
                    ? 'border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]'
                    : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {essayMsg.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingEssay}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#5B21B6] hover:bg-[#4C1D95] rounded-lg disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                {savingEssay ? 'Saving...' : 'Save Essay Prompt'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Existing Question Bank Directory */}
      <div className="bg-white rounded-xl border border-[#E6DCF5] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-bold text-[#1E1138]">
              Question Bank ({filteredQuestions.length})
            </h3>
            <p className="text-xs text-[#594B75]">
              {customQuestionIds.length} uploaded by you · {questions.length - customQuestionIds.length} built-in · {essays.length} essay prompts
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value as 'all' | 'custom' | 'builtin')}
              className="px-3 py-1.5 text-xs rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138]"
            >
              <option value="all">All sources</option>
              <option value="custom">Uploaded by me</option>
              <option value="builtin">Built-in bank</option>
            </select>
            <select
              value={filterSection}
              onChange={(e) => setFilterSection(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-[#E6DCF5] bg-[#FAF8FD] text-[#1E1138]"
            >
              <option value="All">All sections</option>
              {MCQ_SECTIONS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="divide-y divide-[#F3EEFB] max-h-[420px] overflow-y-auto pr-1">
          {filteredQuestions.map((q) => {
            const isCustom = customSet.has(q.id);
            return (
              <div key={q.id} className="py-3.5 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[0.68rem]">
                    <span className="text-[#5B21B6] font-bold">
                      {SECTION_MAP[q.section as SectionKey]?.shortLabel || q.section}
                    </span>
                    <span className="text-[#1E1138]/40">·</span>
                    <span className="text-[#594B75]">{q.difficulty}</span>
                    {isCustom && (
                      <>
                        <span className="text-[#1E1138]/40">·</span>
                        <span className="text-[#047857] font-bold">Uploaded</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-[#1E1138] leading-snug">{q.prompt}</p>
                  <p className="text-xs text-[#72648E]">
                    Answer: <span className="text-[#065F46] font-medium">{String.fromCharCode(65 + q.correctIndex)}. {q.options[q.correctIndex]}</span>
                  </p>
                </div>

                {isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustom(q.id)}
                    aria-label="Delete custom question"
                    className="w-8 h-8 rounded-lg border border-[#E6DCF5] text-[#72648E] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
