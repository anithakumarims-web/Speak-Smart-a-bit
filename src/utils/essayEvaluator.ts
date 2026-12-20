import type { EssayEvaluation, EssayPrompt } from '../types.ts';

const TRANSITION_MARKERS = [
  'however',
  'therefore',
  'furthermore',
  'moreover',
  'consequently',
  'nevertheless',
  'meanwhile',
  'although',
  'whereas',
  'similarly',
  'conversely',
  'ultimately',
  'specifically',
  'for instance',
  'for example',
  'in contrast',
  'as a result',
  'in addition',
  'on the other hand',
  'in conclusion',
  'nonetheless',
  'accordingly',
  'indeed',
  'thus',
  'because',
  'while',
  'despite',
];

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'it', 'this',
  'that', 'these', 'those', 'as', 'from', 'they', 'their', 'them', 'we', 'our',
  'you', 'your', 'he', 'she', 'his', 'her', 'its', 'has', 'have', 'had', 'do',
  'does', 'did', 'will', 'would', 'can', 'could', 'should', 'may', 'might',
]);

export function analyzeEssayStats(text: string) {
  const cleaned = text.trim();
  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  const sentences = cleaned
    ? cleaned
        .split(/[.!?]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 2)
    : [];
  const sentenceCount = sentences.length;

  const paragraphs = cleaned
    ? cleaned
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0)
    : [];
  const paragraphCount = paragraphs.length;

  const normalizedWords = words
    .map((w) => w.toLowerCase().replace(/[^a-z']/g, ''))
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  const uniqueContent = new Set(normalizedWords);
  const uniqueWordRatio =
    normalizedWords.length > 0
      ? Math.round((uniqueContent.size / normalizedWords.length) * 100) / 100
      : 0;

  const lower = cleaned.toLowerCase();
  const transitionsFound = TRANSITION_MARKERS.filter((marker) => {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    return regex.test(lower);
  });

  const avgWordsPerSentence =
    sentenceCount > 0 ? wordCount / sentenceCount : 0;

  return {
    wordCount,
    sentenceCount,
    paragraphCount,
    uniqueWordRatio,
    transitionsFound,
    transitionCount: transitionsFound.length,
    avgWordsPerSentence,
    normalizedWords,
  };
}

export function evaluateEssay(
  prompt: EssayPrompt,
  rawText: string
): EssayEvaluation {
  const text = rawText.trim().slice(0, 8000);
  const stats = analyzeEssayStats(text);

  if (stats.wordCount === 0) {
    return {
      promptId: prompt.id,
      text: '',
      wordCount: 0,
      sentenceCount: 0,
      paragraphCount: 0,
      uniqueWordRatio: 0,
      transitionCount: 0,
      transitionsFound: [],
      autoScore: 0,
      finalScore: 0,
      criteria: [
        { name: 'Structure & Length', score: 0, maxScore: 25, note: 'No essay response submitted.' },
        { name: 'Coherence & Flow', score: 0, maxScore: 25, note: 'Add transition markers to guide the reader.' },
        { name: 'Lexical Richness', score: 0, maxScore: 25, note: 'No vocabulary recorded.' },
        { name: 'Task Relevance', score: 0, maxScore: 25, note: 'Address the central prompt directly.' },
      ],
      appreciationNote: 'Skip noted — you can revisit essay writing anytime to unlock your full rhetorical score.',
      improvementTip: `Aim for at least ${prompt.minWords} words structured across 2 to 3 focused paragraphs.`,
    };
  }

  // 1. Structure & Length (0-25)
  const lengthRatio = Math.min(1, stats.wordCount / prompt.recommendedWords);
  let structureScore = Math.round(lengthRatio * 17);
  if (stats.paragraphCount >= 3) structureScore += 8;
  else if (stats.paragraphCount === 2) structureScore += 5;
  else if (stats.sentenceCount >= 4) structureScore += 3;
  structureScore = Math.min(25, structureScore);

  const structureNote =
    stats.wordCount >= prompt.recommendedWords && stats.paragraphCount >= 3
      ? `Strong multi-paragraph architecture (${stats.wordCount} words across ${stats.paragraphCount} paragraphs).`
      : stats.wordCount >= prompt.minWords
        ? `Meets target length (${stats.wordCount} words). Break into 3 clear paragraphs for sharper framing.`
        : `Brief response (${stats.wordCount}/${prompt.minWords} minimum words). Expand with a concrete example.`;

  // 2. Coherence & Flow (0-25)
  const connectorPoints = Math.min(15, stats.transitionCount * 4);
  const rhythmPoints =
    stats.avgWordsPerSentence >= 11 && stats.avgWordsPerSentence <= 24
      ? 10
      : stats.avgWordsPerSentence >= 7
        ? 6
        : 3;
  const coherenceScore = Math.min(25, connectorPoints + rhythmPoints);

  const coherenceNote =
    stats.transitionCount >= 3
      ? `Fluid logical signposting using connectors such as ${stats.transitionsFound.slice(0, 3).join(', ')}.`
      : stats.transitionCount >= 1
        ? `Good initial flow (${stats.transitionsFound.join(', ')}). Add contrast or synthesis transitions.`
        : 'Consider weaving in markers like "however", "for example", and "therefore" to tighten flow.';

  // 3. Lexical Richness (0-25)
  const diversityPts = Math.round(Math.min(1, stats.uniqueWordRatio / 0.72) * 18);
  const longWords = stats.normalizedWords.filter((w) => w.length >= 7).length;
  const precisionPts = Math.min(7, Math.round((longWords / Math.max(1, stats.wordCount)) * 35));
  const lexicalScore = Math.min(25, diversityPts + precisionPts);

  const lexicalNote =
    stats.uniqueWordRatio >= 0.68
      ? `Distinctive vocabulary range (${Math.round(stats.uniqueWordRatio * 100)}% unique content words).`
      : `Solid clarity (${Math.round(stats.uniqueWordRatio * 100)}% unique content words). Swap repeated verbs for sharper alternatives.`;

  // 4. Task Relevance (0-25)
  const lower = text.toLowerCase();
  const matchedKeywords = prompt.sampleKeywords.filter((kw) =>
    lower.includes(kw.toLowerCase())
  );
  const kwRatio = Math.min(1, matchedKeywords.length / Math.max(2, Math.ceil(prompt.sampleKeywords.length * 0.45)));
  const capitalStartBonus = /^[A-Z"']/.test(text) ? 3 : 0;
  const endingPunctuationBonus = /[.!?]$/.test(text) ? 3 : 0;
  const relevanceScore = Math.min(
    25,
    Math.round(kwRatio * 19) + capitalStartBonus + endingPunctuationBonus
  );

  const relevanceNote =
    matchedKeywords.length >= 3
      ? `Directly engaged the prompt themes (${matchedKeywords.slice(0, 4).join(', ')}).`
      : matchedKeywords.length >= 1
        ? `Touched on relevant themes (${matchedKeywords.join(', ')}). Deepen your core thesis with one more angle.`
        : 'Anchor your opening sentence explicitly around the prompt question for stronger focus.';

  const autoScore = Math.min(
    100,
    structureScore + coherenceScore + lexicalScore + relevanceScore
  );

  const appreciationNote =
    autoScore >= 85
      ? 'Compelling prose! Your argument moves cleanly from premise to conclusion with crisp diction.'
      : autoScore >= 70
        ? 'Well-structured response with clear reasoning and purposeful vocabulary.'
        : autoScore >= 50
          ? 'Encouraging draft! Your core idea comes through clearly and is ready to polish.'
          : 'Great start putting ideas on the page — expanding your supporting example will elevate this fast.';

  const weakest = [
    { label: 'Structure & Length', score: structureScore, tip: `Expand toward ${prompt.recommendedWords} words using introduction, body, and closing paragraphs.` },
    { label: 'Coherence & Flow', score: coherenceScore, tip: 'Add 2–3 logical transitions ("however", "consequently", "for instance") between sentences.' },
    { label: 'Lexical Richness', score: lexicalScore, tip: 'Vary repeated words with more precise verbs and domain nouns.' },
    { label: 'Task Relevance', score: relevanceScore, tip: 'Echo key prompt concepts in your thesis and concluding line.' },
  ].sort((a, b) => a.score - b.score)[0];

  return {
    promptId: prompt.id,
    text,
    wordCount: stats.wordCount,
    sentenceCount: stats.sentenceCount,
    paragraphCount: stats.paragraphCount,
    uniqueWordRatio: stats.uniqueWordRatio,
    transitionCount: stats.transitionCount,
    transitionsFound: stats.transitionsFound,
    autoScore,
    finalScore: autoScore,
    criteria: [
      { name: 'Structure & Length', score: structureScore, maxScore: 25, note: structureNote },
      { name: 'Coherence & Flow', score: coherenceScore, maxScore: 25, note: coherenceNote },
      { name: 'Lexical Richness', score: lexicalScore, maxScore: 25, note: lexicalNote },
      { name: 'Task Relevance', score: relevanceScore, maxScore: 25, note: relevanceNote },
    ],
    appreciationNote,
    improvementTip: weakest.tip,
  };
}
