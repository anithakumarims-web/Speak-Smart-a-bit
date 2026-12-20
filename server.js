// server.ts
import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

// src/data/questions.ts
var SECTION_META = [
  {
    key: "parts_of_speech",
    label: "Parts of Speech",
    shortLabel: "Parts of Speech",
    description: "Nouns, modifiers, prepositions, conjunctions, and word-class precision.",
    defaultMinutes: 4,
    pointsPerItem: 10
  },
  {
    key: "tenses",
    label: "Tenses & Aspect",
    shortLabel: "Tenses",
    description: "Sequence of tenses, perfect aspect, conditionals, and subtle timelines.",
    defaultMinutes: 4,
    pointsPerItem: 10
  },
  {
    key: "verbs",
    label: "Verbs & Agreement",
    shortLabel: "Verbs",
    description: "Subject-verb concord, modals, irregular forms, and phrasal precision.",
    defaultMinutes: 4,
    pointsPerItem: 10
  },
  {
    key: "voices",
    label: "Active & Passive Voice",
    shortLabel: "Voices",
    description: "Transforming interrogatives, imperatives, modals, and ditransitive clauses.",
    defaultMinutes: 4,
    pointsPerItem: 10
  },
  {
    key: "sentence_correction",
    label: "Sentence Correction",
    shortLabel: "Correction",
    description: "Parallelism, misplaced modifiers, idioms, redundancy, and clarity.",
    defaultMinutes: 5,
    pointsPerItem: 10
  },
  {
    key: "speeches",
    label: "Direct & Indirect Speech",
    shortLabel: "Speech",
    description: "Reported statements, commands, questions, and universal truth exceptions.",
    defaultMinutes: 4,
    pointsPerItem: 10
  },
  {
    key: "reading_comprehension",
    label: "Reading Comprehension",
    shortLabel: "Reading",
    description: "Main idea, authorial tone, inference, and vocabulary in context.",
    defaultMinutes: 6,
    pointsPerItem: 15
  },
  {
    key: "essay_writing",
    label: "Essay Writing",
    shortLabel: "Essay",
    description: "Structured argument evaluated for coherence, diction, length, and focus.",
    defaultMinutes: 10,
    pointsPerItem: 100
  }
];
var SECTION_MAP = Object.fromEntries(
  SECTION_META.map((s) => [s.key, s])
);
var READING_PASSAGES = [
  {
    id: "rc_p_basic",
    title: "The Quiet Architecture of Morning Habits",
    difficulty: "Basic",
    sourceNote: "Short Editorial \xB7 135 words",
    body: [
      "Most people believe big improvements require dramatic willpower. Yet psychologists who study daily routines find that tiny, predictable cues often outperform sheer motivation. When a student places an open notebook on the desk the night before, the brain spends far less energy deciding where to begin the next morning.",
      "Over a few weeks, that small environmental nudge turns a difficult task into an automatic rhythm. The real advantage of consistency is not speed on a single day, but momentum across thirty days. Readers who practice just ten focused minutes each morning typically retain more vocabulary than those who cram for two hours before an exam."
    ]
  },
  {
    id: "rc_p_moderate",
    title: "Why Precision Outweighs Length in Persuasive Writing",
    difficulty: "Moderate",
    sourceNote: "Rhetoric Essay \xB7 165 words",
    body: [
      "In modern academic and workplace communication, brevity is rarely a sign of shallow thinking. Rather, concise prose demands rigorous editing: a writer must test every adjective and prune clauses that merely echo what the noun already conveys. When readers encounter padded sentences, they subconsciously discount the author\u2019s confidence.",
      "This does not mean that nuance should be sacrificed for bluntness. A complex claim deserves enough space to acknowledge counterarguments and specify conditions. However, each sentence should perform a distinct job\u2014introducing evidence, drawing a contrast, or narrowing a definition. Clarity emerges when structural discipline serves intellectual honesty."
    ]
  },
  {
    id: "rc_p_advanced",
    title: "Living Tongues and the Illusion of Linguistic Purity",
    difficulty: "Advanced",
    sourceNote: "Linguistics Commentary \xB7 190 words",
    body: [
      "Purists frequently lament the erosion of grammar whenever colloquial usage migrates into formal registers, treating language as a marble monument best left untouched by the hands of its speakers. Yet historical linguistics reveals a far more restless ecology. English itself is a palimpsest shaped by Old Norse syntax, Norman jurisprudence, and centuries of global borrowing; the very rules now defended as timeless were often once dismissed as inelegant innovations.",
      "Acknowledging this fluidity does not invite sloppiness. Shared conventions remain indispensable for mutual intelligibility, particularly in legal, scientific, and pedagogical contexts where ambiguity carries real cost. The wiser posture is discernment rather than nostalgia: distinguishing between shifts that impoverish precision and those that expand expressive reach. Language endures precisely because it resists both reckless drift and rigid embalming."
    ]
  }
];
var MCQ_QUESTIONS = [
  // PARTS OF SPEECH (6)
  {
    id: "pos_b1",
    section: "parts_of_speech",
    difficulty: "Basic",
    prompt: 'Identify the part of speech of the word "briskly" in the sentence: "Meera walked briskly to catch the morning train."',
    options: ["Adjective", "Adverb", "Preposition", "Conjunction"],
    correctIndex: 1,
    explanation: '"Briskly" modifies the verb "walked" by describing how the action occurred, so it functions as an adverb.',
    microPraise: "Spot-on modifier recognition."
  },
  {
    id: "pos_b2",
    section: "parts_of_speech",
    difficulty: "Basic",
    prompt: 'Which word acts as a coordinating conjunction in this sentence? "The passage was brief, yet it left every reader thoughtful."',
    options: ["brief", "yet", "every", "thoughtful"],
    correctIndex: 1,
    explanation: '"Yet" joins two independent clauses while showing contrast, making it a coordinating conjunction (FANBOYS).',
    microPraise: "Clean clause-link instinct."
  },
  {
    id: "pos_m1",
    section: "parts_of_speech",
    difficulty: "Moderate",
    prompt: 'In the sentence "Swimming every dawn sharpened his focus," the word "Swimming" functions as a:',
    options: ["Main verb", "Gerund (noun)", "Past participle", "Descriptive adjective"],
    correctIndex: 1,
    explanation: '"Swimming" heads a phrase serving as the subject of the sentence, so it acts as a gerund (verbal noun).',
    microPraise: "Sharp eye for verbals."
  },
  {
    id: "pos_m2",
    section: "parts_of_speech",
    difficulty: "Moderate",
    prompt: 'Choose the sentence where the word "fast" is used as a noun.',
    options: [
      "He drives a fast sedan on the highway.",
      "The sprinter ran fast during the final lap.",
      "She broke her sunrise fast with warm soup.",
      "They held fast to their original promise."
    ],
    correctIndex: 2,
    explanation: 'In "broke her sunrise fast," "fast" is preceded by a possessive and noun modifier, denoting a period of abstaining from food.',
    microPraise: "Impressive word-class agility."
  },
  {
    id: "pos_a1",
    section: "parts_of_speech",
    difficulty: "Advanced",
    prompt: 'Identify the grammatical role of "considering" in: "Considering the tight deadline, the draft is remarkably polished."',
    options: ["Finite transitive verb", "Preposition", "Possessive determiner", "Subordinate clause subject"],
    correctIndex: 1,
    explanation: 'When "considering" introduces a noun phrase without attaching to a logical subject ("I"), modern grammar classifies it as a participial preposition.',
    microPraise: "Nuanced grammatical mastery."
  },
  {
    id: "pos_a2",
    section: "parts_of_speech",
    difficulty: "Advanced",
    prompt: 'Which option correctly labels "that" in: "It was the subtlety of the metaphor that surprised the critics"?',
    options: ["Demonstrative adjective", "Relative pronoun", "Coordinating conjunction", "Intensifying adverb"],
    correctIndex: 1,
    explanation: 'In this cleft sentence, "that" introduces the relative clause modifying "the subtlety of the metaphor," functioning as a relative pronoun.',
    microPraise: "Rare command of cleft syntax."
  },
  // TENSES (6)
  {
    id: "ten_b1",
    section: "tenses",
    difficulty: "Basic",
    prompt: 'Complete the sentence with the correct tense: "She _____ three essays since Monday morning."',
    options: ["writes", "has written", "wrote", "is writing"],
    correctIndex: 1,
    explanation: '"Since Monday morning" connects a past starting point to the present, requiring the present perfect tense ("has written").',
    microPraise: "Right on the timeline."
  },
  {
    id: "ten_b2",
    section: "tenses",
    difficulty: "Basic",
    prompt: 'Choose the right verb form: "By the time we arrived at the auditorium, the keynote _____."',
    options: ["begins", "has begun", "had begun", "will begin"],
    correctIndex: 2,
    explanation: 'An action completed before another past action ("arrived") requires the past perfect tense ("had begun").',
    microPraise: "Crisp sequence of events."
  },
  {
    id: "ten_m1",
    section: "tenses",
    difficulty: "Moderate",
    prompt: 'Select the grammatically sound conditional: "If the committee _____ earlier, we would have avoided the delay."',
    options: ["meets", "met", "had met", "would meet"],
    correctIndex: 2,
    explanation: 'Third-conditional sentences expressing unrealized past situations follow "If + past perfect, ... would have + past participle."',
    microPraise: "Flawless third conditional."
  },
  {
    id: "ten_m2",
    section: "tenses",
    difficulty: "Moderate",
    prompt: 'Complete the sentence: "By next December, Professor Rao _____ at this university for twenty years."',
    options: ["will teach", "will have been teaching", "has been teaching", "taught"],
    correctIndex: 1,
    explanation: 'Duration measured up to a specified future milestone ("By next December... for twenty years") calls for the future perfect continuous.',
    microPraise: "Precision future aspect!"
  },
  {
    id: "ten_a1",
    section: "tenses",
    difficulty: "Advanced",
    prompt: "Which sentence maintains the most accurate sequence of tenses?",
    options: [
      "Scarcely had the curtain fallen than the audience erupted in applause.",
      "No sooner had the curtain fallen when the audience erupted in applause.",
      "Scarcely had the curtain fallen when the audience erupted in applause.",
      "Hardly the curtain fell when the audience had erupted in applause."
    ],
    correctIndex: 2,
    explanation: '"Scarcely / Hardly + had + subject + past participle" pairs with "when" and simple past in the result clause ("No sooner" pairs with "than").',
    microPraise: "Textbook correlative mastery."
  },
  {
    id: "ten_a2",
    section: "tenses",
    difficulty: "Advanced",
    prompt: 'Choose the best option: "It is high time the board _____ a transparent review policy."',
    options: ["adopts", "adopted", "will adopt", "has adopted"],
    correctIndex: 1,
    explanation: 'The idiomatic construction "It is (high) time + subject" takes the past subjunctive form ("adopted") to signal overdue action.',
    microPraise: "Subtle subjunctive catch!"
  },
  // VERBS (6)
  {
    id: "vrb_b1",
    section: "verbs",
    difficulty: "Basic",
    prompt: 'Select the correct verb: "Neither the captain nor the players _____ ready for the sudden downpour."',
    options: ["was", "were", "is", "has been"],
    correctIndex: 1,
    explanation: 'With "neither...nor," the verb agrees with the closer subject ("players"), which is plural, so "were" is correct.',
    microPraise: "Nailed proximity agreement."
  },
  {
    id: "vrb_b2",
    section: "verbs",
    difficulty: "Basic",
    prompt: 'Choose the right verb: "A bouquet of fresh lilies _____ placed on the lectern."',
    options: ["were", "are", "was", "have been"],
    correctIndex: 2,
    explanation: 'The true grammatical subject is the singular noun "bouquet," not the prepositional object "lilies."',
    microPraise: "Didn\u2019t fall for the distractor noun!"
  },
  {
    id: "vrb_m1",
    section: "verbs",
    difficulty: "Moderate",
    prompt: "Pick the sentence with the correct irregular verb usage:",
    options: [
      "Yesterday he laid down for an hour after class.",
      "Please lie the sealed envelopes on my cabinet.",
      "She lay awake listening to the distant storm.",
      "The old notebook has laid on that shelf all week."
    ],
    correctIndex: 2,
    explanation: '"Lie" (to recline, intransitive) has past tense "lay" and past participle "lain." "Lay" (to put down) is transitive.',
    microPraise: "Mastered lie vs. lay!"
  },
  {
    id: "vrb_m2",
    section: "verbs",
    difficulty: "Moderate",
    prompt: 'Complete the clause: "The director, together with two senior analysts, _____ attending the briefing."',
    options: ["are", "is", "were", "have been"],
    correctIndex: 1,
    explanation: 'Parenthetical phrases introduced by "together with," "as well as," or "along with" do not compound the singular subject "director."',
    microPraise: "Immune to intervening phrases."
  },
  {
    id: "vrb_a1",
    section: "verbs",
    difficulty: "Advanced",
    prompt: "Identify the sentence containing the correct mandative subjunctive:",
    options: [
      "The panel insisted that every applicant submits an original essay.",
      "The panel insisted that every applicant submitted an original essay.",
      "The panel insisted that every applicant submit an original essay.",
      "The panel insisted that every applicant will submit an original essay."
    ],
    correctIndex: 2,
    explanation: 'Verbs of demand or recommendation ("insist," "recommend," "require") trigger the bare base form ("submit") in the subjunctive mood.',
    microPraise: "Sharp command of the subjunctive."
  },
  {
    id: "vrb_a2",
    section: "verbs",
    difficulty: "Advanced",
    prompt: 'Choose the most precise phrasal verb: "We had to _____ the flawed assumption before rewriting the thesis."',
    options: ["rule out", "give in", "look after", "run into"],
    correctIndex: 0,
    explanation: '"Rule out" means to eliminate as a possibility or invalid premise, fitting an analytical revision context.',
    microPraise: "Exact idiomatic precision."
  },
  // VOICES (6)
  {
    id: "voi_b1",
    section: "voices",
    difficulty: "Basic",
    prompt: 'Convert to passive voice: "The librarian arranged the journals neatly."',
    options: [
      "The journals are arranged neatly by the librarian.",
      "The journals were arranged neatly by the librarian.",
      "The journals had been arranged neatly by the librarian.",
      "The journals were arranging neatly by the librarian."
    ],
    correctIndex: 1,
    explanation: 'Simple past active ("arranged") transforms to simple past passive ("were arranged") to agree with the plural subject "journals."',
    microPraise: "Clean voice flip."
  },
  {
    id: "voi_b2",
    section: "voices",
    difficulty: "Basic",
    prompt: 'Convert to active voice: "The championship trophy was lifted by our debate team."',
    options: [
      "Our debate team lifts the championship trophy.",
      "Our debate team lifted the championship trophy.",
      "Our debate team has lifted the championship trophy.",
      "Our debate team was lifting the championship trophy."
    ],
    correctIndex: 1,
    explanation: 'Restore the agent ("our debate team") as subject and convert "was lifted" back to simple past active ("lifted").',
    microPraise: "Direct and energetic!"
  },
  {
    id: "voi_m1",
    section: "voices",
    difficulty: "Moderate",
    prompt: 'Select the accurate passive form: "Who composed this haunting violin sonata?"',
    options: [
      "By whom this haunting violin sonata was composed?",
      "By whom was this haunting violin sonata composed?",
      "Who was composed by this haunting violin sonata?",
      "By whom has this haunting violin sonata been composed?"
    ],
    correctIndex: 1,
    explanation: 'Interrogative passive keeps subject-auxiliary inversion ("was this... composed") after "By whom."',
    microPraise: "Flawless interrogative passive."
  },
  {
    id: "voi_m2",
    section: "voices",
    difficulty: "Moderate",
    prompt: 'Convert the imperative to passive voice: "Verify the citations before printing the final draft."',
    options: [
      "Let the citations be verified before printing the final draft.",
      "The citations are verified before printing the final draft.",
      "Let the citations verified before printing the final draft.",
      "The citations must have verified before printing the final draft."
    ],
    correctIndex: 0,
    explanation: 'Imperatives take the passive frame "Let + object + be + past participle."',
    microPraise: "Handled that imperative cleanly."
  },
  {
    id: "voi_a1",
    section: "voices",
    difficulty: "Advanced",
    prompt: 'Choose the best passive conversion: "People expect the senate to pass the education bill tonight."',
    options: [
      "The senate is expected to pass the education bill tonight.",
      "The senate was expected passing the education bill tonight.",
      "The education bill is expected for the senate pass tonight.",
      "It expected that the senate passes the education bill tonight."
    ],
    correctIndex: 0,
    explanation: 'With reporting verbs + infinitive objects, the idiomatic passive elevates the object to subject ("The senate is expected to pass...").',
    microPraise: "Academic-grade syntax!"
  },
  {
    id: "voi_a2",
    section: "voices",
    difficulty: "Advanced",
    prompt: 'Which active sentence accurately matches: "No stone should be left unturned by the investigators"?',
    options: [
      "The investigators should leave no stone unturned.",
      "The investigators must have left no stone unturned.",
      "The investigators leave no stone unturned.",
      "The investigators should have left no stone unturned."
    ],
    correctIndex: 0,
    explanation: 'Preserve the modal auxiliary "should" and present infinitive aspect when shifting back to active voice.',
    microPraise: "Modal precision unlocked."
  },
  // SENTENCE CORRECTION (6)
  {
    id: "cor_b1",
    section: "sentence_correction",
    difficulty: "Basic",
    prompt: "Choose the grammatically correct sentence:",
    options: [
      "Each of the students have submitted their badge.",
      "Each of the students has submitted his or her badge.",
      "Each of the student have submitted a badge.",
      "Each of the students were submitting a badge."
    ],
    correctIndex: 1,
    explanation: '"Each" is grammatically singular, requiring the singular verb "has submitted" and matching singular pronoun phrasing.',
    microPraise: "Crisp agreement control."
  },
  {
    id: "cor_b2",
    section: "sentence_correction",
    difficulty: "Basic",
    prompt: "Which option eliminates redundancy best?",
    options: [
      "Please revert back with your final reply soon.",
      "Please return back again to revise the paragraph.",
      "Please reply with your final decision by Friday.",
      "Please repeat again the exact same headline."
    ],
    correctIndex: 2,
    explanation: 'Phrases like "revert back," "final reply," and "repeat again" duplicate meaning; "reply with your final decision" is tight and exact.',
    microPraise: "Sharp editorial scissors!"
  },
  {
    id: "cor_m1",
    section: "sentence_correction",
    difficulty: "Moderate",
    prompt: "Select the sentence free from a misplaced modifier:",
    options: [
      "Walking through the quiet gallery, the oil paintings fascinated Elena.",
      "Covered in dusty linen, Maya discovered an antique atlas in the attic.",
      "Walking through the quiet gallery, Elena admired the oil paintings.",
      "Running late for the symposium, my briefcase spilled open on the steps."
    ],
    correctIndex: 2,
    explanation: 'The participial phrase "Walking through the quiet gallery" must sit directly before the person performing the action ("Elena").',
    microPraise: "Zero dangling modifiers!"
  },
  {
    id: "cor_m2",
    section: "sentence_correction",
    difficulty: "Moderate",
    prompt: "Identify the sentence demonstrating true parallel structure:",
    options: [
      "The workshop teaches outlining essays, how to trim filler, and revising aloud.",
      "The workshop teaches outlining essays, trimming filler, and revising aloud.",
      "The workshop teaches to outline essays, trimming filler, and loud revision.",
      "The workshop teaches outlining essays, trimming filler, and you revise aloud."
    ],
    correctIndex: 1,
    explanation: 'All three items share the gerund phrase form ("outlining... trimming... revising...") for balanced parallel rhythm.',
    microPraise: "Beautiful structural symmetry."
  },
  {
    id: "cor_a1",
    section: "sentence_correction",
    difficulty: "Advanced",
    prompt: "Choose the most idiomatic and grammatically accurate version:",
    options: [
      "Not only the keynote sparked debate, but it also reshaped campus policy.",
      "Not only did the keynote spark debate, but it also reshaped campus policy.",
      "Not only did the keynote sparked debate, but also reshaped campus policy.",
      "The keynote not only sparked debate, but also it did reshape policy."
    ],
    correctIndex: 1,
    explanation: 'Beginning a clause with the negative correlative "Not only" requires subject-auxiliary inversion ("did the keynote spark").',
    microPraise: "Master-level inversion."
  },
  {
    id: "cor_a2",
    section: "sentence_correction",
    difficulty: "Advanced",
    prompt: "Which comparison is logically and grammatically complete?",
    options: [
      "The prose of Woolf is more luminous than most twentieth-century novelists.",
      "The prose of Woolf is more luminous than that of most twentieth-century novelists.",
      "The prose of Woolf is more luminous compared with most twentieth-century novelists.",
      "The prose of Woolf is luminous than any other twentieth-century novelist."
    ],
    correctIndex: 1,
    explanation: 'To compare prose to prose (not prose to novelists), insert the demonstrative pronoun "that of" to prevent an illogical comparison.',
    microPraise: "Razor-sharp logic."
  },
  // DIRECT & INDIRECT SPEECH (6)
  {
    id: "sph_b1",
    section: "speeches",
    difficulty: "Basic",
    prompt: 'Convert to indirect speech: Rohan said, "I am revising my essay tonight."',
    options: [
      "Rohan said that he is revising his essay tonight.",
      "Rohan said that he was revising his essay that night.",
      "Rohan said that he revised his essay that night.",
      "Rohan told that he was revising his essay tonight."
    ],
    correctIndex: 1,
    explanation: 'With a past reporting verb ("said"), present continuous shifts to past continuous ("was revising") and "tonight" shifts to "that night."',
    microPraise: "Clean tense & time shift."
  },
  {
    id: "sph_b2",
    section: "speeches",
    difficulty: "Basic",
    prompt: 'Choose the right reported form: Ananya asked me, "Did you read the editorial?"',
    options: [
      "Ananya asked me if I had read the editorial.",
      "Ananya asked me did I read the editorial.",
      "Ananya asked me whether I read the editorial yesterday.",
      "Ananya asked me that if I had read the editorial."
    ],
    correctIndex: 0,
    explanation: 'Yes/no questions reported in the past use "if/whether" with statement word order and backshift simple past to past perfect ("had read").',
    microPraise: "Seamless reported question."
  },
  {
    id: "sph_m1",
    section: "speeches",
    difficulty: "Moderate",
    prompt: 'Convert accurately: The mentor said, "Water boils at 100 degrees Celsius at sea level."',
    options: [
      "The mentor said that water boiled at 100 degrees Celsius at sea level.",
      "The mentor said that water boils at 100 degrees Celsius at sea level.",
      "The mentor asked that water boils at 100 degrees Celsius at sea level.",
      "The mentor said water had boiled at 100 degrees Celsius at sea level."
    ],
    correctIndex: 1,
    explanation: "Universal scientific truths do not backshift in reported speech, even when the reporting verb is in the past tense.",
    microPraise: "Caught the universal-truth rule!"
  },
  {
    id: "sph_m2",
    section: "speeches",
    difficulty: "Moderate",
    prompt: 'Report the request politely: "Please lend me your grammar handbook for a day," Tara said to Vikram.',
    options: [
      "Tara requested Vikram to lend her his grammar handbook for a day.",
      "Tara ordered Vikram that lend her his grammar handbook for a day.",
      "Tara requested Vikram to lend me your grammar handbook for a day.",
      "Tara asked to Vikram that he lent her his grammar handbook."
    ],
    correctIndex: 0,
    explanation: 'Polite requests convert to "requested + object + to-infinitive" with both pronouns updated to match speaker and listener.',
    microPraise: "Accurate pronoun & mood shift."
  },
  {
    id: "sph_a1",
    section: "speeches",
    difficulty: "Advanced",
    prompt: 'Select the best indirect rendering: The critic exclaimed, "What an incisive critique she delivered!"',
    options: [
      "The critic asked what an incisive critique she had delivered.",
      "The critic exclaimed that she had delivered a remarkably incisive critique.",
      "The critic exclaimed what a very incisive critique she delivered.",
      "The critic said that she delivered what an incisive critique."
    ],
    correctIndex: 1,
    explanation: 'Exclamatory sentences lose their "what/how" question shape in indirect speech and convert into emphatic statements with backshifted tense.',
    microPraise: "Elegant indirect exclamation."
  },
  {
    id: "sph_a2",
    section: "speeches",
    difficulty: "Advanced",
    prompt: 'Choose the accurate direct speech for: "The chair proposed that they postpone the vote until the following week."',
    options: [
      'The chair said, "Let us postpone the vote until next week."',
      'The chair asked, "Can you postpone the vote until the following week?"',
      'The chair shouted, "Postpone the vote next week!"',
      'The chair said, "We had postponed the vote until next week."'
    ],
    correctIndex: 0,
    explanation: '"Proposed that they..." commonly reports a collaborative "Let us..." suggestion, and "the following week" reverts to "next week."',
    microPraise: "Reverse-engineered speech like a pro!"
  },
  // READING COMPREHENSION (9 — 3 per passage)
  {
    id: "rc_b1",
    section: "reading_comprehension",
    difficulty: "Basic",
    passageId: "rc_p_basic",
    prompt: "According to the passage, what helps a student start studying with less mental effort?",
    options: [
      "Waiting for a sudden burst of dramatic willpower",
      "Cramming for two uninterrupted hours before the exam",
      "Setting up a simple cue like an open notebook the night before",
      "Switching study topics every ten minutes"
    ],
    correctIndex: 2,
    explanation: "The first paragraph explicitly notes that placing an open notebook on the desk the night before lowers the energy needed to begin.",
    microPraise: "Close reading pays off."
  },
  {
    id: "rc_b2",
    section: "reading_comprehension",
    difficulty: "Basic",
    passageId: "rc_p_basic",
    prompt: "What is the main advantage of consistency highlighted in the second paragraph?",
    options: [
      "Completing all homework faster on a single day",
      "Building steady momentum across thirty days",
      "Avoiding reading altogether on weekends",
      "Memorizing whole chapters in one sitting"
    ],
    correctIndex: 1,
    explanation: 'The author contrasts single-day speed with "momentum across thirty days."',
    microPraise: "Right on the central claim."
  },
  {
    id: "rc_b3",
    section: "reading_comprehension",
    difficulty: "Basic",
    passageId: "rc_p_basic",
    prompt: 'In the context of the passage, the word "nudge" most closely means:',
    options: ["A gentle prompt", "A harsh punishment", "A sudden pause", "A complex rule"],
    correctIndex: 0,
    explanation: '"Environmental nudge" refers to a small, subtle cue that softly encourages action without force.',
    microPraise: "Strong contextual vocabulary!"
  },
  {
    id: "rc_m1",
    section: "reading_comprehension",
    difficulty: "Moderate",
    passageId: "rc_p_moderate",
    prompt: "Why does the author claim brevity demands rigorous editing?",
    options: [
      "Because readers only appreciate single-word answers",
      "Because writers must trim words that merely repeat what the noun implies",
      "Because longer texts never contain complex evidence",
      "Because formal journals enforce strict adjective limits"
    ],
    correctIndex: 1,
    explanation: "The passage explains that concise prose forces writers to test every adjective and prune redundant clauses.",
    microPraise: "Sharp comprehension of cause."
  },
  {
    id: "rc_m2",
    section: "reading_comprehension",
    difficulty: "Moderate",
    passageId: "rc_p_moderate",
    prompt: "Which tone best characterizes the passage?",
    options: ["Sarcastic and dismissive", "Measured and analytical", "Urgent and alarmed", "Sentimental and nostalgic"],
    correctIndex: 1,
    explanation: "The author balances praise for conciseness with explicit respect for nuance, maintaining a calm, analytical voice.",
    microPraise: "Tuned right into authorial tone."
  },
  {
    id: "rc_m3",
    section: "reading_comprehension",
    difficulty: "Moderate",
    passageId: "rc_p_moderate",
    prompt: 'What can be inferred about a "complex claim" from the second paragraph?',
    options: [
      "It should always be simplified into a slogan.",
      "It cannot be expressed clearly in writing.",
      "It may legitimately require more space to handle counterarguments.",
      "It loses credibility when written in complete sentences."
    ],
    correctIndex: 2,
    explanation: "The author notes that a complex claim deserves space to acknowledge counterarguments and specify conditions.",
    microPraise: "Clean inference without overreaching."
  },
  {
    id: "rc_a1",
    section: "reading_comprehension",
    difficulty: "Advanced",
    passageId: "rc_p_advanced",
    prompt: 'By calling English a "palimpsest," the author emphasizes that the language:',
    options: [
      "Has stayed unchanged since its oldest manuscripts",
      "Preserves layered traces of successive historical influences",
      "Should be translated back into Old Norse",
      "Lacks any coherent grammatical framework"
    ],
    correctIndex: 1,
    explanation: "A palimpsest is a manuscript written over earlier visible text; here it captures English\u2019s layered history of borrowing and adaptation.",
    microPraise: "Rich literary-metaphor mastery!"
  },
  {
    id: "rc_a2",
    section: "reading_comprehension",
    difficulty: "Advanced",
    passageId: "rc_p_advanced",
    prompt: "Which position would the author most likely endorse?",
    options: [
      "All grammatical rules should be discarded to welcome novelty.",
      "Contemporary usage must freeze strictly to nineteenth-century manuals.",
      "Linguistic changes should be judged by whether they sharpen or blur expression.",
      "Scientific writing benefits from deliberate ambiguity."
    ],
    correctIndex: 2,
    explanation: 'The final paragraph advocates "discernment rather than nostalgia," separating shifts that erode precision from those that enrich expression.',
    microPraise: "Authorial-stance precision!"
  },
  {
    id: "rc_a3",
    section: "reading_comprehension",
    difficulty: "Advanced",
    passageId: "rc_p_advanced",
    prompt: 'The phrase "rigid embalming" in the final sentence primarily suggests:',
    options: [
      "Preserving a language artificially at the cost of its vitality",
      "Teaching spelling systematically to younger readers",
      "Documenting endangered dialects in audio archives",
      "Translating legal statutes into plain prose"
    ],
    correctIndex: 0,
    explanation: 'Paired against "reckless drift," "rigid embalming" evokes keeping a living tongue lifelessly frozen in time.',
    microPraise: "Astute rhetorical reading!"
  }
];
var ESSAY_PROMPTS = [
  {
    id: "ess_basic",
    difficulty: "Basic",
    title: "Small Daily Habits & Confidence",
    prompt: "Describe one small daily habit (reading, journaling, speaking aloud, or vocabulary review) that helps students build stronger English communication. Explain how it works and give one concrete example.",
    minWords: 70,
    recommendedWords: 120,
    rubricFocus: [
      "Clear topic sentence naming the habit",
      "Two logical supporting reasons",
      "One specific everyday example"
    ],
    sampleKeywords: ["habit", "daily", "practice", "confidence", "reading", "vocabulary", "example", "consistent", "improve", "communication"]
  },
  {
    id: "ess_moderate",
    difficulty: "Moderate",
    title: "Digital Brevity vs. Clear Expression",
    prompt: "Text messages and short videos encourage fast, compressed writing. Does digital brevity strengthen our ability to express ideas clearly, or does it weaken deep reasoning? Take a balanced position with clear evidence.",
    minWords: 90,
    recommendedWords: 150,
    rubricFocus: [
      "Defensible thesis addressing both sides",
      "Smooth transition words between paragraphs",
      "Precise verbs and varied sentence length"
    ],
    sampleKeywords: ["clarity", "brevity", "digital", "writing", "reasoning", "nuance", "audience", "however", "communication", "context", "depth"]
  },
  {
    id: "ess_advanced",
    difficulty: "Advanced",
    title: "Preserving Standards in a Living Language",
    prompt: "Should universities uphold strict traditional grammar standards across disciplines, or adapt rubrics to reflect evolving global English usage? Construct a persuasive argument that anticipates and refutes one counterargument.",
    minWords: 110,
    recommendedWords: 180,
    rubricFocus: [
      "Analytical thesis distinguishing context and purpose",
      "Explicit counterargument and rebuttal",
      "Sophisticated diction and cohesive paragraphing"
    ],
    sampleKeywords: ["grammar", "standards", "language", "precision", "evolving", "global", "intelligibility", "counterargument", "academic", "convention", "expression"]
  }
];
var DAILY_RIDDLES = [
  {
    id: "rid_1",
    category: "Verb Myth-Buster",
    teaser: "Even fluent writers stumble on this one.",
    sentence: '"Ten kilometers _____ a long walk before breakfast."',
    options: ["are", "is", "were", "have been"],
    correctIndex: 1,
    revealNote: 'Singular "is" wins! Distances, sums of money, and periods of time act as one single unit.',
    curiosityFact: 'Plural look-alikes like "Five years" or "Two hundred rupees" usually take a singular verb when viewed as a total amount.'
  },
  {
    id: "rid_2",
    category: "Subjunctive Surprise",
    teaser: "Spot the quiet mood shift hiding in plain sight.",
    sentence: '"I wish I _____ more attentive during the lecture yesterday."',
    options: ["was", "were", "had been", "have been"],
    correctIndex: 2,
    revealNote: '"Had been" is exact \u2014 wishes about the past jump back to past perfect.',
    curiosityFact: 'Use "were" for present unreal wishes ("I wish I were taller") and "had been" for past regrets.'
  },
  {
    id: "rid_3",
    category: "Preposition Trap",
    teaser: "Most emails still get this idiom slightly wrong.",
    sentence: '"The revised schedule is superior _____ the earlier proposal."',
    options: ["than", "to", "over", "from"],
    correctIndex: 1,
    revealNote: 'Latin-origin comparatives (superior, inferior, senior, junior, prior) always take "to" \u2014 never "than"!',
    curiosityFact: 'Watch for the "-ior" ending: it signals a quiet Latin comparative that rejects "than."'
  },
  {
    id: "rid_4",
    category: "Voice Twist",
    teaser: "Can you spot the active disguise?",
    sentence: "Which verb below CANNOT normally form a passive sentence?",
    options: ["analyze", "arrange", "arrive", "approve"],
    correctIndex: 2,
    revealNote: '"Arrive" is intransitive \u2014 it takes no direct object, so there is nothing to promote into a passive subject.',
    curiosityFact: 'Quick test: if you can\u2019t ask "verb what?" or "verb whom?", the verb resists passive voice.'
  },
  {
    id: "rid_5",
    category: "Pronoun Precision",
    teaser: "A subtle clarity upgrade examiners love.",
    sentence: '"Between you and _____, that metaphor stole the entire essay."',
    options: ["I", "me", "myself", "mine"],
    correctIndex: 1,
    revealNote: '"Me" is correct because prepositions ("between") always require the object case.',
    curiosityFact: 'People often overcorrect to "between you and I" \u2014 testing just the single pronoun ("between me") reveals the answer instantly.'
  },
  {
    id: "rid_6",
    category: "Punctuation & Clause",
    teaser: "One comma changes the entire meaning.",
    sentence: 'Which word correctly completes: "None of the data _____ corrupted during transfer." (formal singular usage)',
    options: ["is", "are", "were", "have been"],
    correctIndex: 0,
    revealNote: 'In academic prose treating "data" as an uncountable mass noun, "is" keeps the sentence unified and exact.',
    curiosityFact: '"Data" started life as the Latin plural of "datum," though modern publishing increasingly treats it as singular for readability.'
  },
  {
    id: "rid_7",
    category: "Reported Speech Curiosity",
    teaser: "When does tense NOT shift backward?",
    sentence: 'He whispered, "Honesty always outlives gossip." \u2192 In indirect speech, "outlives" becomes:',
    options: ["outlived", "had outlived", "outlives", "would outlive"],
    correctIndex: 2,
    revealNote: "Proverbs and timeless truths stay in the present simple \u2014 keeping the universal punch alive.",
    curiosityFact: "English treats permanent facts as still true at the moment of reporting, overriding the usual backshift rule."
  }
];
var QUESTION_MAP = Object.fromEntries(
  MCQ_QUESTIONS.map((q) => [q.id, q])
);
var PASSAGE_MAP = Object.fromEntries(
  READING_PASSAGES.map((p) => [p.id, p])
);
var ESSAY_PROMPT_MAP = Object.fromEntries(
  ESSAY_PROMPTS.map((p) => [p.id, p])
);

// src/utils/essayEvaluator.ts
var TRANSITION_MARKERS = [
  "however",
  "therefore",
  "furthermore",
  "moreover",
  "consequently",
  "nevertheless",
  "meanwhile",
  "although",
  "whereas",
  "similarly",
  "conversely",
  "ultimately",
  "specifically",
  "for instance",
  "for example",
  "in contrast",
  "as a result",
  "in addition",
  "on the other hand",
  "in conclusion",
  "nonetheless",
  "accordingly",
  "indeed",
  "thus",
  "because",
  "while",
  "despite"
];
var STOP_WORDS = /* @__PURE__ */ new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "with",
  "by",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "it",
  "this",
  "that",
  "these",
  "those",
  "as",
  "from",
  "they",
  "their",
  "them",
  "we",
  "our",
  "you",
  "your",
  "he",
  "she",
  "his",
  "her",
  "its",
  "has",
  "have",
  "had",
  "do",
  "does",
  "did",
  "will",
  "would",
  "can",
  "could",
  "should",
  "may",
  "might"
]);
function analyzeEssayStats(text) {
  const cleaned = text.trim();
  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const sentences = cleaned ? cleaned.split(/[.!?]+/).map((s) => s.trim()).filter((s) => s.length > 2) : [];
  const sentenceCount = sentences.length;
  const paragraphs = cleaned ? cleaned.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 0) : [];
  const paragraphCount = paragraphs.length;
  const normalizedWords = words.map((w) => w.toLowerCase().replace(/[^a-z']/g, "")).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  const uniqueContent = new Set(normalizedWords);
  const uniqueWordRatio = normalizedWords.length > 0 ? Math.round(uniqueContent.size / normalizedWords.length * 100) / 100 : 0;
  const lower = cleaned.toLowerCase();
  const transitionsFound = TRANSITION_MARKERS.filter((marker) => {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    return regex.test(lower);
  });
  const avgWordsPerSentence = sentenceCount > 0 ? wordCount / sentenceCount : 0;
  return {
    wordCount,
    sentenceCount,
    paragraphCount,
    uniqueWordRatio,
    transitionsFound,
    transitionCount: transitionsFound.length,
    avgWordsPerSentence,
    normalizedWords
  };
}
function evaluateEssay(prompt, rawText) {
  const text = rawText.trim().slice(0, 8e3);
  const stats = analyzeEssayStats(text);
  if (stats.wordCount === 0) {
    return {
      promptId: prompt.id,
      text: "",
      wordCount: 0,
      sentenceCount: 0,
      paragraphCount: 0,
      uniqueWordRatio: 0,
      transitionCount: 0,
      transitionsFound: [],
      autoScore: 0,
      finalScore: 0,
      criteria: [
        { name: "Structure & Length", score: 0, maxScore: 25, note: "No essay response submitted." },
        { name: "Coherence & Flow", score: 0, maxScore: 25, note: "Add transition markers to guide the reader." },
        { name: "Lexical Richness", score: 0, maxScore: 25, note: "No vocabulary recorded." },
        { name: "Task Relevance", score: 0, maxScore: 25, note: "Address the central prompt directly." }
      ],
      appreciationNote: "Skip noted \u2014 you can revisit essay writing anytime to unlock your full rhetorical score.",
      improvementTip: `Aim for at least ${prompt.minWords} words structured across 2 to 3 focused paragraphs.`
    };
  }
  const lengthRatio = Math.min(1, stats.wordCount / prompt.recommendedWords);
  let structureScore = Math.round(lengthRatio * 17);
  if (stats.paragraphCount >= 3) structureScore += 8;
  else if (stats.paragraphCount === 2) structureScore += 5;
  else if (stats.sentenceCount >= 4) structureScore += 3;
  structureScore = Math.min(25, structureScore);
  const structureNote = stats.wordCount >= prompt.recommendedWords && stats.paragraphCount >= 3 ? `Strong multi-paragraph architecture (${stats.wordCount} words across ${stats.paragraphCount} paragraphs).` : stats.wordCount >= prompt.minWords ? `Meets target length (${stats.wordCount} words). Break into 3 clear paragraphs for sharper framing.` : `Brief response (${stats.wordCount}/${prompt.minWords} minimum words). Expand with a concrete example.`;
  const connectorPoints = Math.min(15, stats.transitionCount * 4);
  const rhythmPoints = stats.avgWordsPerSentence >= 11 && stats.avgWordsPerSentence <= 24 ? 10 : stats.avgWordsPerSentence >= 7 ? 6 : 3;
  const coherenceScore = Math.min(25, connectorPoints + rhythmPoints);
  const coherenceNote = stats.transitionCount >= 3 ? `Fluid logical signposting using connectors such as ${stats.transitionsFound.slice(0, 3).join(", ")}.` : stats.transitionCount >= 1 ? `Good initial flow (${stats.transitionsFound.join(", ")}). Add contrast or synthesis transitions.` : 'Consider weaving in markers like "however", "for example", and "therefore" to tighten flow.';
  const diversityPts = Math.round(Math.min(1, stats.uniqueWordRatio / 0.72) * 18);
  const longWords = stats.normalizedWords.filter((w) => w.length >= 7).length;
  const precisionPts = Math.min(7, Math.round(longWords / Math.max(1, stats.wordCount) * 35));
  const lexicalScore = Math.min(25, diversityPts + precisionPts);
  const lexicalNote = stats.uniqueWordRatio >= 0.68 ? `Distinctive vocabulary range (${Math.round(stats.uniqueWordRatio * 100)}% unique content words).` : `Solid clarity (${Math.round(stats.uniqueWordRatio * 100)}% unique content words). Swap repeated verbs for sharper alternatives.`;
  const lower = text.toLowerCase();
  const matchedKeywords = prompt.sampleKeywords.filter(
    (kw) => lower.includes(kw.toLowerCase())
  );
  const kwRatio = Math.min(1, matchedKeywords.length / Math.max(2, Math.ceil(prompt.sampleKeywords.length * 0.45)));
  const capitalStartBonus = /^[A-Z"']/.test(text) ? 3 : 0;
  const endingPunctuationBonus = /[.!?]$/.test(text) ? 3 : 0;
  const relevanceScore = Math.min(
    25,
    Math.round(kwRatio * 19) + capitalStartBonus + endingPunctuationBonus
  );
  const relevanceNote = matchedKeywords.length >= 3 ? `Directly engaged the prompt themes (${matchedKeywords.slice(0, 4).join(", ")}).` : matchedKeywords.length >= 1 ? `Touched on relevant themes (${matchedKeywords.join(", ")}). Deepen your core thesis with one more angle.` : "Anchor your opening sentence explicitly around the prompt question for stronger focus.";
  const autoScore = Math.min(
    100,
    structureScore + coherenceScore + lexicalScore + relevanceScore
  );
  const appreciationNote = autoScore >= 85 ? "Compelling prose! Your argument moves cleanly from premise to conclusion with crisp diction." : autoScore >= 70 ? "Well-structured response with clear reasoning and purposeful vocabulary." : autoScore >= 50 ? "Encouraging draft! Your core idea comes through clearly and is ready to polish." : "Great start putting ideas on the page \u2014 expanding your supporting example will elevate this fast.";
  const weakest = [
    { label: "Structure & Length", score: structureScore, tip: `Expand toward ${prompt.recommendedWords} words using introduction, body, and closing paragraphs.` },
    { label: "Coherence & Flow", score: coherenceScore, tip: 'Add 2\u20133 logical transitions ("however", "consequently", "for instance") between sentences.' },
    { label: "Lexical Richness", score: lexicalScore, tip: "Vary repeated words with more precise verbs and domain nouns." },
    { label: "Task Relevance", score: relevanceScore, tip: "Echo key prompt concepts in your thesis and concluding line." }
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
      { name: "Structure & Length", score: structureScore, maxScore: 25, note: structureNote },
      { name: "Coherence & Flow", score: coherenceScore, maxScore: 25, note: coherenceNote },
      { name: "Lexical Richness", score: lexicalScore, maxScore: 25, note: lexicalNote },
      { name: "Task Relevance", score: relevanceScore, maxScore: 25, note: relevanceNote }
    ],
    appreciationNote,
    improvementTip: weakest.tip
  };
}

// src/utils/rewards.ts
import confetti from "canvas-confetti";
function computeBadgeAndPraise(score, peakCombo) {
  if (score >= 90) {
    return {
      badgeTitle: "Grandmaster Lexicographer",
      appreciationHeadline: "Exceptional verbal command",
      appreciationMessage: peakCombo >= 4 ? `Outstanding poise across grammar, nuance, and structure \u2014 with a ${peakCombo}-question winning streak!` : "Rare precision across tenses, syntax, voice, and comprehension. Your command of language stood out today."
    };
  }
  if (score >= 78) {
    return {
      badgeTitle: "Rhetoric Virtuoso",
      appreciationHeadline: "Sharp, confident performance",
      appreciationMessage: "You caught subtle grammatical distinctions that trip up most test-takers. One more round puts you in the top tier."
    };
  }
  if (score >= 62) {
    return {
      badgeTitle: "Sharp Grammarian",
      appreciationHeadline: "Strong momentum and insight",
      appreciationMessage: "Your core fundamentals are clicking cleanly. Review the highlighted explanations below to claim an extra 15+ points fast."
    };
  }
  if (score >= 45) {
    return {
      badgeTitle: "Rising Wordsmith",
      appreciationHeadline: "Solid foundation in motion",
      appreciationMessage: "Every attempt sharpens your instinct for sentence rhythm. Focus on your lowest section first \u2014 quick wins await tomorrow."
    };
  }
  return {
    badgeTitle: "Curious Challenger",
    appreciationHeadline: "Strong start on your daily habit",
    appreciationMessage: "Showing up is half the mastery. Walk through each explanation card below \u2014 seeing the pattern once locks it in."
  };
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var DATA_DIR = path.resolve(__dirname, "data");
var DB_FILE = path.join(DATA_DIR, "portal-db.json");
function getAllQuestions(db) {
  return [...db.customQuestions, ...MCQ_QUESTIONS];
}
function getAllPassages(db) {
  return [...db.customPassages, ...READING_PASSAGES];
}
function getAllEssays(db) {
  return [...db.customEssays, ...ESSAY_PROMPTS];
}
function buildSectionQuestionIds(sectionKey, difficulty, maxPerSection, allQuestions = MCQ_QUESTIONS) {
  const pool = allQuestions.filter((q) => q.section === sectionKey);
  if (difficulty === "Mixed") {
    const selected = maxPerSection ? pool.slice(0, maxPerSection) : pool;
    return selected.map((q) => q.id);
  }
  const exact = pool.filter((q) => q.difficulty === difficulty);
  if (maxPerSection && exact.length > maxPerSection) {
    return exact.slice(0, maxPerSection).map((q) => q.id);
  }
  return exact.map((q) => q.id);
}
function buildStarterTests() {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const dailySections = [
    {
      key: "parts_of_speech",
      label: "Parts of Speech",
      durationSeconds: 150,
      questionIds: ["pos_b1", "pos_m1"]
    },
    {
      key: "tenses",
      label: "Tenses & Aspect",
      durationSeconds: 150,
      questionIds: ["ten_b1", "ten_m1"]
    },
    {
      key: "verbs",
      label: "Verbs & Agreement",
      durationSeconds: 150,
      questionIds: ["vrb_b1", "vrb_m1"]
    },
    {
      key: "sentence_correction",
      label: "Sentence Correction",
      durationSeconds: 180,
      questionIds: ["cor_b2", "cor_m1"]
    }
  ];
  const basicSections = [
    {
      key: "parts_of_speech",
      label: "Parts of Speech",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("parts_of_speech", "Basic")
    },
    {
      key: "tenses",
      label: "Tenses & Aspect",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("tenses", "Basic")
    },
    {
      key: "verbs",
      label: "Verbs & Agreement",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("verbs", "Basic")
    },
    {
      key: "voices",
      label: "Active & Passive Voice",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("voices", "Basic")
    },
    {
      key: "speeches",
      label: "Direct & Indirect Speech",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("speeches", "Basic")
    },
    {
      key: "reading_comprehension",
      label: "Reading Comprehension",
      durationSeconds: 300,
      questionIds: buildSectionQuestionIds("reading_comprehension", "Basic")
    },
    {
      key: "essay_writing",
      label: "Essay Writing",
      durationSeconds: 420,
      questionIds: [],
      essayPromptId: "ess_basic"
    }
  ];
  const moderateSections = [
    {
      key: "parts_of_speech",
      label: "Parts of Speech",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("parts_of_speech", "Moderate")
    },
    {
      key: "tenses",
      label: "Tenses & Aspect",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("tenses", "Moderate")
    },
    {
      key: "verbs",
      label: "Verbs & Agreement",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("verbs", "Moderate")
    },
    {
      key: "voices",
      label: "Active & Passive Voice",
      durationSeconds: 210,
      questionIds: buildSectionQuestionIds("voices", "Moderate")
    },
    {
      key: "sentence_correction",
      label: "Sentence Correction",
      durationSeconds: 240,
      questionIds: buildSectionQuestionIds("sentence_correction", "Moderate")
    },
    {
      key: "speeches",
      label: "Direct & Indirect Speech",
      durationSeconds: 210,
      questionIds: buildSectionQuestionIds("speeches", "Moderate")
    },
    {
      key: "reading_comprehension",
      label: "Reading Comprehension",
      durationSeconds: 360,
      questionIds: buildSectionQuestionIds("reading_comprehension", "Moderate")
    },
    {
      key: "essay_writing",
      label: "Essay Writing",
      durationSeconds: 540,
      questionIds: [],
      essayPromptId: "ess_moderate"
    }
  ];
  const advancedSections = [
    {
      key: "parts_of_speech",
      label: "Parts of Speech",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("parts_of_speech", "Advanced")
    },
    {
      key: "tenses",
      label: "Tenses & Aspect",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("tenses", "Advanced")
    },
    {
      key: "verbs",
      label: "Verbs & Agreement",
      durationSeconds: 180,
      questionIds: buildSectionQuestionIds("verbs", "Advanced")
    },
    {
      key: "voices",
      label: "Active & Passive Voice",
      durationSeconds: 210,
      questionIds: buildSectionQuestionIds("voices", "Advanced")
    },
    {
      key: "sentence_correction",
      label: "Sentence Correction",
      durationSeconds: 240,
      questionIds: buildSectionQuestionIds("sentence_correction", "Advanced")
    },
    {
      key: "speeches",
      label: "Direct & Indirect Speech",
      durationSeconds: 210,
      questionIds: buildSectionQuestionIds("speeches", "Advanced")
    },
    {
      key: "reading_comprehension",
      label: "Reading Comprehension",
      durationSeconds: 420,
      questionIds: buildSectionQuestionIds("reading_comprehension", "Advanced")
    },
    {
      key: "essay_writing",
      label: "Essay Writing",
      durationSeconds: 600,
      questionIds: [],
      essayPromptId: "ess_advanced"
    }
  ];
  const summarize = (sections) => ({
    totalQuestions: sections.reduce(
      (sum, s) => sum + s.questionIds.length + (s.essayPromptId ? 1 : 0),
      0
    ),
    totalMinutes: Math.max(
      1,
      Math.round(sections.reduce((sum, s) => sum + s.durationSeconds, 0) / 60)
    )
  });
  return [
    {
      id: "test_daily_sprint",
      code: "SPR101",
      title: "Daily Verbal Warm-Up Sprint",
      description: "A crisp 10-minute timed sprint mixing Basic and Moderate grammar essentials to spark your daily streak.",
      difficulty: "Mixed",
      createdBy: "Faculty Desk",
      teacherNote: "Complete in one sitting to unlock your daily combo multiplier.",
      createdAt: now,
      isDailyChallenge: true,
      sections: dailySections,
      ...summarize(dailySections)
    },
    {
      id: "test_basic_track",
      code: "BAS204",
      title: "Foundations of Verbal Ability",
      description: "Full Basic-level assessment across parts of speech, tenses, verbs, voices, speech, reading comprehension, and essay writing.",
      difficulty: "Basic",
      createdBy: "Faculty Desk",
      teacherNote: "Focus on accuracy over speed \u2014 read every option before confirming.",
      createdAt: now,
      sections: basicSections,
      ...summarize(basicSections)
    },
    {
      id: "test_moderate_track",
      code: "MOD510",
      title: "Placement Readiness Mock",
      description: "Moderate-tier diagnostic featuring conditionals, parallel structure, passive transformations, analytical reading, and persuasive writing.",
      difficulty: "Moderate",
      createdBy: "Faculty Desk",
      teacherNote: "Section timers auto-advance when time expires.",
      createdAt: now,
      sections: moderateSections,
      ...summarize(moderateSections)
    },
    {
      id: "test_advanced_track",
      code: "ADV809",
      title: "Mastery Rhetoric & Syntax Challenge",
      description: "Advanced track testing cleft syntax, mandative subjunctives, inversion, nuanced inference, and argumentative essay craft.",
      difficulty: "Advanced",
      createdBy: "Faculty Desk",
      teacherNote: "Designed to stretch top performers and sharpen exam poise.",
      createdAt: now,
      sections: advancedSections,
      ...summarize(advancedSections)
    }
  ];
}
function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seeded = {
      tests: buildStarterTests(),
      submissions: [],
      customQuestions: [],
      customPassages: [],
      customEssays: []
    };
    writeDb(seeded);
    return seeded;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.tests) || !Array.isArray(parsed.submissions)) {
      throw new Error("Malformed db");
    }
    return {
      tests: parsed.tests,
      submissions: parsed.submissions,
      customQuestions: Array.isArray(parsed.customQuestions) ? parsed.customQuestions : [],
      customPassages: Array.isArray(parsed.customPassages) ? parsed.customPassages : [],
      customEssays: Array.isArray(parsed.customEssays) ? parsed.customEssays : []
    };
  } catch {
    const seeded = {
      tests: buildStarterTests(),
      submissions: [],
      customQuestions: [],
      customPassages: [],
      customEssays: []
    };
    writeDb(seeded);
    return seeded;
  }
}
function writeDb(db) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf-8");
  fs.renameSync(tmpFile, DB_FILE);
}
function generateJoinCode(existingCodes) {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = "";
    for (let i = 0; i < 3; i++) {
      code += letters[Math.floor(Math.random() * letters.length)];
    }
    for (let i = 0; i < 3; i++) {
      code += digits[Math.floor(Math.random() * digits.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `VX${Math.floor(1e3 + Math.random() * 8999)}`;
}
function sanitizeText(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}
function computeTestStats(test, submissions) {
  const matches = submissions.filter((s) => s.testId === test.id);
  const avgScore = matches.length > 0 ? Math.round(matches.reduce((sum, s) => sum + s.overallScore, 0) / matches.length) : void 0;
  return {
    ...test,
    submissionCount: matches.length,
    avgScore
  };
}
function buildLeaderboard(submissions, filters) {
  let list = [...submissions];
  if (filters.code) {
    const codeUpper = filters.code.trim().toUpperCase();
    list = list.filter((s) => s.testCode.toUpperCase() === codeUpper);
  }
  if (filters.difficulty && filters.difficulty !== "All") {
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
    submittedAt: s.submittedAt
  }));
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  ensureDb();
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.get("/api/daily-challenge", (_req, res) => {
    const db = ensureDb();
    const today = /* @__PURE__ */ new Date();
    const dayIndex = Math.floor(
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / (1e3 * 60 * 60 * 24)
    ) % DAILY_RIDDLES.length;
    const riddle = DAILY_RIDDLES[Math.abs(dayIndex)];
    const dailyTest = db.tests.find((t) => t.isDailyChallenge) || db.tests[0];
    res.json({
      dateKey: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`,
      riddle,
      dailyTest: dailyTest ? computeTestStats(dailyTest, db.submissions) : null,
      tomorrowTeaser: DAILY_RIDDLES[(Math.abs(dayIndex) + 1) % DAILY_RIDDLES.length].category
    });
  });
  app.get("/api/tests", (_req, res) => {
    const db = ensureDb();
    const tests = db.tests.map((t) => computeTestStats(t, db.submissions));
    res.json({ tests });
  });
  app.get("/api/questions", (_req, res) => {
    const db = ensureDb();
    res.json({
      questions: getAllQuestions(db),
      passages: getAllPassages(db),
      essays: getAllEssays(db),
      customQuestionIds: db.customQuestions.map((q) => q.id),
      customEssayIds: db.customEssays.map((e) => e.id)
    });
  });
  const validMcqSections = [
    "parts_of_speech",
    "tenses",
    "verbs",
    "voices",
    "sentence_correction",
    "speeches",
    "reading_comprehension"
  ];
  const validDifficultiesStrict = ["Basic", "Moderate", "Advanced"];
  app.post("/api/questions", (req, res) => {
    const body = req.body || {};
    const section = sanitizeText(body.section, 40);
    const difficulty = sanitizeText(body.difficulty, 20);
    const prompt = sanitizeText(body.prompt, 600);
    const explanation = sanitizeText(body.explanation, 500) || "Review the highlighted rule for this question.";
    const microPraise = sanitizeText(body.microPraise, 120) || "Sharp grammatical instinct!";
    const rawOptions = Array.isArray(body.options) ? body.options : [];
    const options = rawOptions.map((o) => sanitizeText(o, 260));
    const correctIndex = Number(body.correctIndex);
    if (!validMcqSections.includes(section)) {
      res.status(400).json({ error: "Choose a valid verbal ability section." });
      return;
    }
    if (!validDifficultiesStrict.includes(difficulty)) {
      res.status(400).json({ error: "Difficulty must be Basic, Moderate, or Advanced." });
      return;
    }
    if (!prompt || prompt.length < 6) {
      res.status(400).json({ error: "Question prompt must be at least 6 characters." });
      return;
    }
    if (options.length !== 4 || options.some((o) => o.length === 0)) {
      res.status(400).json({ error: "Provide all 4 answer options (A, B, C, and D)." });
      return;
    }
    if (![0, 1, 2, 3].includes(correctIndex)) {
      res.status(400).json({ error: "Select the correct option (A, B, C, or D)." });
      return;
    }
    const db = ensureDb();
    let passageId;
    if (section === "reading_comprehension") {
      const existingPid = sanitizeText(body.passageId, 64);
      const newPassageTitle = sanitizeText(body.newPassageTitle, 120);
      const newPassageBody = sanitizeText(body.newPassageBody, 3500);
      if (newPassageTitle && newPassageBody) {
        const createdPassage = {
          id: `rc_p_${crypto.randomBytes(4).toString("hex")}`,
          title: newPassageTitle,
          difficulty,
          sourceNote: "Instructor passage",
          body: newPassageBody.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
        };
        db.customPassages.unshift(createdPassage);
        passageId = createdPassage.id;
      } else if (existingPid) {
        passageId = existingPid;
      }
    }
    const created = {
      id: `cq_${crypto.randomBytes(4).toString("hex")}`,
      section,
      difficulty,
      prompt,
      passageId,
      options: [options[0], options[1], options[2], options[3]],
      correctIndex,
      explanation,
      microPraise
    };
    db.customQuestions.unshift(created);
    writeDb(db);
    res.status(201).json({
      question: created,
      passages: getAllPassages(db)
    });
  });
  app.post("/api/questions/bulk", (req, res) => {
    const list = Array.isArray(req.body?.questions) ? req.body.questions : [];
    if (list.length === 0) {
      res.status(400).json({ error: "No questions supplied in upload batch." });
      return;
    }
    if (list.length > 200) {
      res.status(400).json({ error: "Upload up to 200 questions per batch." });
      return;
    }
    const db = ensureDb();
    const added = [];
    const errors = [];
    list.forEach((item, idx) => {
      const section = sanitizeText(item?.section, 40);
      const difficulty = sanitizeText(item?.difficulty, 20);
      const prompt = sanitizeText(item?.prompt, 600);
      const explanation = sanitizeText(item?.explanation, 500) || "Review the highlighted rule for this question.";
      const microPraise = sanitizeText(item?.microPraise, 120) || "Strong catch!";
      const rawOptions = Array.isArray(item?.options) ? item.options : [];
      const options = rawOptions.map((o) => sanitizeText(o, 260));
      const correctIndex = Number(item?.correctIndex);
      if (!validMcqSections.includes(section) || !validDifficultiesStrict.includes(difficulty) || prompt.length < 5 || options.length !== 4 || options.some((o) => o.length === 0) || ![0, 1, 2, 3].includes(correctIndex)) {
        errors.push(`Item ${idx + 1} skipped due to invalid fields.`);
        return;
      }
      const q = {
        id: `cq_${crypto.randomBytes(4).toString("hex")}`,
        section,
        difficulty,
        prompt,
        options: [options[0], options[1], options[2], options[3]],
        correctIndex,
        explanation,
        microPraise
      };
      added.push(q);
    });
    if (added.length === 0) {
      res.status(400).json({ error: "None of the uploaded questions passed validation.", errors });
      return;
    }
    db.customQuestions = [...added, ...db.customQuestions];
    writeDb(db);
    res.status(201).json({
      addedCount: added.length,
      skippedCount: errors.length,
      errors,
      questions: added
    });
  });
  app.delete("/api/questions/:id", (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const db = ensureDb();
    const idx = db.customQuestions.findIndex((q) => q.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Custom question not found (built-in questions cannot be deleted)." });
      return;
    }
    db.customQuestions.splice(idx, 1);
    writeDb(db);
    res.json({ deleted: true });
  });
  app.post("/api/essays", (req, res) => {
    const body = req.body || {};
    const title = sanitizeText(body.title, 120);
    const prompt = sanitizeText(body.prompt, 1200);
    const difficulty = sanitizeText(body.difficulty, 20);
    const minWords = Math.min(400, Math.max(30, Number(body.minWords) || 80));
    const recommendedWords = Math.max(minWords + 20, Math.min(600, Number(body.recommendedWords) || 140));
    const keywordsRaw = sanitizeText(body.sampleKeywords, 400);
    const sampleKeywords = keywordsRaw ? keywordsRaw.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean).slice(0, 20) : ["thesis", "example", "however", "clarity", "therefore", "reason"];
    if (!validDifficultiesStrict.includes(difficulty) || title.length < 4 || prompt.length < 15) {
      res.status(400).json({ error: "Provide a valid difficulty, title, and essay prompt." });
      return;
    }
    const db = ensureDb();
    const created = {
      id: `ess_c_${crypto.randomBytes(4).toString("hex")}`,
      difficulty,
      title,
      prompt,
      minWords,
      recommendedWords,
      rubricFocus: [
        "Clear opening thesis answering the prompt",
        "Smooth paragraph transitions and supporting evidence",
        "Precise diction and varied sentence structure"
      ],
      sampleKeywords
    };
    db.customEssays.unshift(created);
    writeDb(db);
    res.status(201).json({ essay: created });
  });
  app.get("/api/tests/generate-code", (_req, res) => {
    const db = ensureDb();
    const existingCodes = new Set(db.tests.map((t) => t.code.toUpperCase()));
    res.json({ code: generateJoinCode(existingCodes) });
  });
  app.get("/api/tests/by-code/:code", (req, res) => {
    const code = sanitizeText(req.params.code, 16).toUpperCase();
    if (!code || !/^[A-Z0-9-]{3,16}$/.test(code)) {
      res.status(400).json({ error: "Enter a valid test code (letters and numbers)." });
      return;
    }
    const db = ensureDb();
    const test = db.tests.find((t) => t.code.toUpperCase() === code);
    if (!test) {
      res.status(404).json({
        error: `No test found with code "${code}". If your instructor just created this test, ask them to share the full Direct Student Link.`
      });
      return;
    }
    res.json({ test: computeTestStats(test, db.submissions) });
  });
  function hydratePortableBundleIntoDb(db, bundle) {
    if (!bundle || typeof bundle !== "object") {
      return { test: null, hydrated: false, error: "Invalid shared assessment link data." };
    }
    const rawTest = bundle.test || {};
    const code = sanitizeText(rawTest.code, 16).toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const title = sanitizeText(rawTest.title, 90);
    if (!code || code.length < 3 || !title || title.length < 3) {
      return { test: null, hydrated: false, error: "Invalid shared assessment link data." };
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
        const difficulty2 = sanitizeText(item?.difficulty, 20);
        const bodyArr = Array.isArray(item?.body) ? item.body.map((b) => sanitizeText(b, 2e3)).filter(Boolean).slice(0, 12) : [];
        if (id && id.startsWith("rc_p_") && !existingPassages.has(id) && pTitle && bodyArr.length > 0 && validDifficultiesStrict.includes(difficulty2)) {
          db.customPassages.unshift({
            id,
            title: pTitle,
            difficulty: difficulty2,
            sourceNote: sanitizeText(item?.sourceNote, 80) || "Instructor passage",
            body: bodyArr
          });
          existingPassages.add(id);
        }
      }
    }
    if (Array.isArray(bundle.customQuestions)) {
      const existingQIds = new Set(getAllQuestions(db).map((q) => q.id));
      for (const item of bundle.customQuestions.slice(0, 50)) {
        const id = sanitizeText(item?.id, 64);
        const section = sanitizeText(item?.section, 40);
        const difficulty2 = sanitizeText(item?.difficulty, 20);
        const prompt = sanitizeText(item?.prompt, 600);
        const options = Array.isArray(item?.options) ? item.options.map((o) => sanitizeText(o, 260)) : [];
        const correctIndex = Number(item?.correctIndex);
        if (id && id.startsWith("cq_") && !existingQIds.has(id) && validMcqSections.includes(section) && validDifficultiesStrict.includes(difficulty2) && prompt.length >= 4 && options.length === 4 && options.every((o) => o.length > 0) && [0, 1, 2, 3].includes(correctIndex)) {
          db.customQuestions.unshift({
            id,
            section,
            difficulty: difficulty2,
            prompt,
            passageId: sanitizeText(item?.passageId, 64) || void 0,
            options: [options[0], options[1], options[2], options[3]],
            correctIndex,
            explanation: sanitizeText(item?.explanation, 500) || "Review the highlighted rule for this question.",
            microPraise: sanitizeText(item?.microPraise, 120) || "Sharp grammatical instinct!"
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
        const difficulty2 = sanitizeText(item?.difficulty, 20);
        if (id && id.startsWith("ess_c_") && !existingEssayIds.has(id) && eTitle && prompt && validDifficultiesStrict.includes(difficulty2)) {
          const minWords = Math.min(400, Math.max(30, Number(item?.minWords) || 80));
          db.customEssays.unshift({
            id,
            difficulty: difficulty2,
            title: eTitle,
            prompt,
            minWords,
            recommendedWords: Math.max(minWords + 20, Math.min(600, Number(item?.recommendedWords) || 140)),
            rubricFocus: Array.isArray(item?.rubricFocus) ? item.rubricFocus.map((r) => sanitizeText(r, 160)).filter(Boolean).slice(0, 5) : ["Clear opening thesis answering the prompt"],
            sampleKeywords: Array.isArray(item?.sampleKeywords) ? item.sampleKeywords.map((k) => sanitizeText(k, 40)).filter(Boolean).slice(0, 20) : ["thesis", "example", "therefore"]
          });
          existingEssayIds.add(id);
        }
      }
    }
    const questionIdsSet = new Set(getAllQuestions(db).map((q) => q.id));
    const essayIdsSet = new Set(getAllEssays(db).map((e) => e.id));
    const rawSections = Array.isArray(rawTest.sections) ? rawTest.sections : [];
    const sections = [];
    for (const sec of rawSections.slice(0, 10)) {
      const key = sec?.key;
      const meta = SECTION_MAP[key];
      if (!meta) continue;
      const durationSeconds = Math.min(
        7200,
        Math.max(60, Math.round(Number(sec?.durationSeconds) || meta.defaultMinutes * 60))
      );
      if (key === "essay_writing") {
        const epId = sanitizeText(sec?.essayPromptId, 64);
        const validEpId = essayIdsSet.has(epId) ? epId : ESSAY_PROMPTS[0].id;
        sections.push({
          key: "essay_writing",
          label: meta.label,
          durationSeconds,
          questionIds: [],
          essayPromptId: validEpId
        });
      } else {
        const qIds = Array.isArray(sec?.questionIds) ? sec.questionIds.map((qId) => sanitizeText(qId, 64)).filter((qId) => questionIdsSet.has(qId)).slice(0, 200) : [];
        if (qIds.length > 0) {
          sections.push({
            key,
            label: meta.label,
            durationSeconds,
            questionIds: qIds
          });
        }
      }
    }
    if (sections.length === 0) {
      return {
        test: null,
        hydrated: false,
        error: "Shared assessment link does not contain valid questions."
      };
    }
    const validDifficulties = ["Basic", "Moderate", "Advanced", "Mixed"];
    const diffRaw = sanitizeText(rawTest.difficulty, 20);
    const difficulty = validDifficulties.includes(diffRaw) ? diffRaw : "Mixed";
    const hydratedTest = {
      id: sanitizeText(rawTest.id, 64) || `test_${crypto.randomBytes(4).toString("hex")}`,
      code,
      title,
      description: sanitizeText(rawTest.description, 320) || `${difficulty} verbal ability assessment covering ${sections.map((s) => s.label).join(", ")}.`,
      difficulty,
      createdBy: sanitizeText(rawTest.createdBy, 60) || "Instructor",
      teacherNote: sanitizeText(rawTest.teacherNote, 240) || void 0,
      createdAt: sanitizeText(rawTest.createdAt, 40) || (/* @__PURE__ */ new Date()).toISOString(),
      isDailyChallenge: false,
      sections,
      totalQuestions: sections.reduce(
        (sum, s) => sum + s.questionIds.length + (s.essayPromptId ? 1 : 0),
        0
      ),
      totalMinutes: Math.max(
        1,
        Math.round(sections.reduce((sum, s) => sum + s.durationSeconds, 0) / 60)
      )
    };
    db.tests.unshift(hydratedTest);
    writeDb(db);
    return { test: hydratedTest, hydrated: true };
  }
  app.post("/api/tests/hydrate", (req, res) => {
    const db = ensureDb();
    const result = hydratePortableBundleIntoDb(db, req.body);
    if (!result.test) {
      res.status(400).json({ error: result.error || "Invalid shared assessment link data." });
      return;
    }
    res.status(result.hydrated ? 201 : 200).json({
      test: computeTestStats(result.test, db.submissions),
      hydrated: result.hydrated,
      questions: getAllQuestions(db),
      passages: getAllPassages(db),
      essays: getAllEssays(db),
      customQuestionIds: db.customQuestions.map((q) => q.id)
    });
  });
  app.post("/api/tests", (req, res) => {
    const body = req.body || {};
    const title = sanitizeText(body.title, 90);
    const description = sanitizeText(body.description, 320);
    const createdBy = sanitizeText(body.createdBy, 60) || "Instructor";
    const teacherNote = sanitizeText(body.teacherNote, 240);
    const difficultyRaw = sanitizeText(body.difficulty, 20);
    const validDifficulties = ["Basic", "Moderate", "Advanced", "Mixed"];
    const difficulty = validDifficulties.includes(
      difficultyRaw
    ) ? difficultyRaw : "Mixed";
    if (!title || title.length < 3) {
      res.status(400).json({ error: "Test title must be at least 3 characters." });
      return;
    }
    const sectionConfigsInput = Array.isArray(body.sections) ? body.sections : [];
    if (sectionConfigsInput.length === 0) {
      res.status(400).json({ error: "Select at least one verbal ability section." });
      return;
    }
    const db = ensureDb();
    const allQuestions = getAllQuestions(db);
    const allEssays = getAllEssays(db);
    const rawOverallLimit = Number(body.questionLimit);
    const overallQuestionLimit = Number.isFinite(rawOverallLimit) && rawOverallLimit >= 1 ? Math.min(200, Math.round(rawOverallLimit)) : null;
    const sections = [];
    for (const item of sectionConfigsInput) {
      const key = item?.key;
      const meta = SECTION_MAP[key];
      if (!meta) continue;
      const minutes = Math.min(120, Math.max(1, Number(item.minutes) || meta.defaultMinutes));
      if (key === "essay_writing") {
        const promptDifficulty = difficulty === "Mixed" ? "Moderate" : difficulty;
        const requestedPrompt = allEssays.find((e) => e.id === item.essayPromptId) || allEssays.find((p) => p.difficulty === promptDifficulty) || allEssays[0];
        sections.push({
          key: "essay_writing",
          label: meta.label,
          durationSeconds: Math.round(minutes * 60),
          questionIds: [],
          essayPromptId: requestedPrompt.id
        });
      } else {
        const desiredCount = Math.min(200, Math.max(1, Number(item.questionCount) || 2));
        const qIds = buildSectionQuestionIds(key, difficulty, desiredCount, allQuestions);
        if (qIds.length > 0) {
          sections.push({
            key,
            label: meta.label,
            durationSeconds: Math.round(minutes * 60),
            questionIds: qIds
          });
        }
      }
    }
    if (overallQuestionLimit !== null) {
      const mcqSections = sections.filter((s) => s.key !== "essay_writing");
      let totalMcq = mcqSections.reduce((sum, s) => sum + s.questionIds.length, 0);
      while (totalMcq > overallQuestionLimit) {
        const largest = mcqSections.filter((s) => s.questionIds.length > 0).sort((a, b) => b.questionIds.length - a.questionIds.length)[0];
        if (!largest) break;
        largest.questionIds.pop();
        totalMcq -= 1;
      }
      for (let i = sections.length - 1; i >= 0; i--) {
        if (sections[i].key !== "essay_writing" && sections[i].questionIds.length === 0) {
          sections.splice(i, 1);
        }
      }
    }
    if (sections.length === 0) {
      res.status(400).json({ error: "No valid questions matched your selected sections." });
      return;
    }
    const existingCodes = new Set(db.tests.map((t) => t.code.toUpperCase()));
    const useAutoCode = Boolean(body.autoCode);
    const customCodeRaw = sanitizeText(body.customCode, 10).toUpperCase().replace(/[^A-Z0-9]/g, "");
    const code = !useAutoCode && customCodeRaw.length >= 4 && !existingCodes.has(customCodeRaw) ? customCodeRaw : generateJoinCode(existingCodes);
    const totalQuestions = sections.reduce(
      (sum, s) => sum + s.questionIds.length + (s.essayPromptId ? 1 : 0),
      0
    );
    const totalMinutes = Math.max(
      1,
      Math.round(sections.reduce((sum, s) => sum + s.durationSeconds, 0) / 60)
    );
    const newTest = {
      id: `test_${crypto.randomBytes(4).toString("hex")}`,
      code,
      title,
      description: description || `${difficulty} verbal ability assessment covering ${sections.map((s) => s.label).join(", ")}.`,
      difficulty,
      createdBy,
      teacherNote: teacherNote || void 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      isDailyChallenge: false,
      sections,
      totalQuestions,
      totalMinutes
    };
    db.tests.unshift(newTest);
    writeDb(db);
    res.status(201).json({ test: computeTestStats(newTest, db.submissions) });
  });
  app.delete("/api/tests/:id", (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const db = ensureDb();
    const idx = db.tests.findIndex((t) => t.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Test not found." });
      return;
    }
    db.tests.splice(idx, 1);
    writeDb(db);
    res.json({ deleted: true });
  });
  app.post("/api/submissions", (req, res) => {
    const body = req.body || {};
    const testId = sanitizeText(body.testId, 64);
    const studentName = sanitizeText(body.studentName, 80);
    const studentEmail = sanitizeText(body.studentEmail, 120);
    const rollNumber = sanitizeText(body.vhNumber || body.rollNumber, 40).toUpperCase();
    const department = sanitizeText(body.department, 60);
    if (!studentName || studentName.length < 2) {
      res.status(400).json({ error: "Please enter your full name before submitting." });
      return;
    }
    if (!rollNumber || rollNumber.length < 2) {
      res.status(400).json({ error: "Please enter your VH number before submitting." });
      return;
    }
    if (!department || department.length < 2) {
      res.status(400).json({ error: "Please enter your department before submitting." });
      return;
    }
    if (studentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail)) {
      res.status(400).json({ error: "Please enter a valid mail ID before submitting." });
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
      res.status(404).json({ error: "Assessment not found." });
      return;
    }
    const answersInput = body.answers && typeof body.answers === "object" ? body.answers : {};
    const flagsInput = body.flags && typeof body.flags === "object" ? body.flags : {};
    const qTimingsInput = body.questionTimings && typeof body.questionTimings === "object" ? body.questionTimings : {};
    const secTimingsInput = body.sectionTimings && typeof body.sectionTimings === "object" ? body.sectionTimings : {};
    const essayText = sanitizeText(body.essayText, 8e3);
    const peakComboInput = Math.max(0, Math.min(50, Number(body.peakCombo) || 0));
    const responses = [];
    const sectionResults = [];
    const difficultyBuckets = {
      Basic: { correct: 0, total: 0 },
      Moderate: { correct: 0, total: 0 },
      Advanced: { correct: 0, total: 0 }
    };
    let mcqCorrect = 0;
    let mcqTotal = 0;
    let computedCombo = 0;
    let computedPeakCombo = 0;
    let essayEvaluation = null;
    const questionLookup = Object.fromEntries(
      getAllQuestions(db).map((q) => [q.id, q])
    );
    const essayLookup = Object.fromEntries(
      getAllEssays(db).map((e) => [e.id, e])
    );
    for (const section of test.sections) {
      const secTime = Math.max(0, Math.min(7200, Math.round(Number(secTimingsInput[section.key]) || 0)));
      if (section.key === "essay_writing" && section.essayPromptId) {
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
            allocatedSeconds: section.durationSeconds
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
        const selectedIndex = typeof rawAns === "number" && rawAns >= 0 && rawAns <= 3 ? rawAns : null;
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
          timeSpentSeconds: timeSpent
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
          accuracy: Math.round(secCorrect / secTotal * 100),
          timeSpentSeconds: secTime,
          allocatedSeconds: section.durationSeconds
        });
      }
    }
    const mcqAccuracy = mcqTotal > 0 ? Math.round(mcqCorrect / mcqTotal * 100) : 0;
    const essayScore = essayEvaluation ? essayEvaluation.finalScore : null;
    const overallScore = essayScore !== null ? mcqTotal > 0 ? Math.round(mcqAccuracy * 0.75 + essayScore * 0.25) : essayScore : mcqAccuracy;
    const totalTimeSeconds = Math.max(
      1,
      sectionResults.reduce((sum, s) => sum + s.timeSpentSeconds, 0) || Math.round(Number(body.totalTimeSeconds) || 0)
    );
    const avgSecondsPerQuestion = mcqTotal > 0 ? Math.round(totalTimeSeconds / mcqTotal) : totalTimeSeconds;
    const peakCombo = Math.max(computedPeakCombo, peakComboInput);
    const xpEarned = overallScore * 2 + peakCombo * 12 + (essayEvaluation && essayEvaluation.wordCount >= 70 ? 35 : 0) + (test.isDailyChallenge ? 40 : 20);
    const { badgeTitle, appreciationHeadline, appreciationMessage } = computeBadgeAndPraise(overallScore, peakCombo);
    const difficultyResults = ["Basic", "Moderate", "Advanced"].filter((d) => difficultyBuckets[d].total > 0).map((d) => ({
      difficulty: d,
      correct: difficultyBuckets[d].correct,
      total: difficultyBuckets[d].total,
      accuracy: Math.round(
        difficultyBuckets[d].correct / difficultyBuckets[d].total * 100
      )
    }));
    const submission = {
      id: `sub_${crypto.randomBytes(5).toString("hex")}`,
      testId: test.id,
      testCode: test.code,
      testTitle: test.title,
      studentName,
      studentEmail,
      rollNumber,
      department,
      difficulty: test.difficulty,
      submittedAt: (/* @__PURE__ */ new Date()).toISOString(),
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
      essay: essayEvaluation
    };
    db.submissions.unshift(submission);
    writeDb(db);
    const testBoard = buildLeaderboard(db.submissions, { code: test.code, limit: 200 });
    const rankIndex = testBoard.findIndex((entry) => entry.submissionId === submission.id);
    res.status(201).json({
      submission: {
        ...submission,
        rank: rankIndex >= 0 ? rankIndex + 1 : 1,
        totalParticipants: testBoard.length
      },
      cohortAverages: computeCohortSectionAverages(
        db.submissions.filter((s) => s.testId === test.id)
      )
    });
  });
  app.get("/api/submissions", (req, res) => {
    const db = ensureDb();
    const code = sanitizeText(req.query.code, 16).toUpperCase();
    const testId = sanitizeText(req.query.testId, 64);
    let items = [...db.submissions];
    if (code) items = items.filter((s) => s.testCode.toUpperCase() === code);
    if (testId) items = items.filter((s) => s.testId === testId);
    res.json({ submissions: items });
  });
  app.post("/api/submissions/:id/feedback", (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const feedback = sanitizeText(req.body?.teacherFeedback, 800);
    const rawOverride = req.body?.teacherEssayOverride;
    const db = ensureDb();
    const sub = db.submissions.find((s) => s.id === id);
    if (!sub) {
      res.status(404).json({ error: "Submission not found." });
      return;
    }
    sub.teacherFeedback = feedback || void 0;
    if (sub.essay && typeof rawOverride === "number" && !Number.isNaN(rawOverride)) {
      const clamped = Math.max(0, Math.min(100, Math.round(rawOverride)));
      sub.teacherEssayOverride = clamped;
      sub.essay.finalScore = clamped;
      sub.essayScore = clamped;
      sub.overallScore = sub.mcqTotal > 0 ? Math.round(sub.mcqAccuracy * 0.75 + clamped * 0.25) : clamped;
      const essaySec = sub.sectionResults.find((s) => s.key === "essay_writing");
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
  app.get("/api/leaderboard", (req, res) => {
    const db = ensureDb();
    const code = sanitizeText(req.query.code, 16);
    const difficulty = sanitizeText(req.query.difficulty, 20);
    const limit = Number(req.query.limit) || 30;
    res.json({
      entries: buildLeaderboard(db.submissions, { code, difficulty, limit }),
      totalSubmissions: db.submissions.length
    });
  });
  function computeCohortSectionAverages(subs) {
    const map = {};
    for (const sub of subs) {
      for (const sec of sub.sectionResults) {
        if (!map[sec.key]) map[sec.key] = { sum: 0, count: 0 };
        map[sec.key].sum += sec.accuracy;
        map[sec.key].count += 1;
      }
    }
    const result = {};
    for (const [k, v] of Object.entries(map)) {
      result[k] = Math.round(v.sum / v.count);
    }
    return result;
  }
  const isProd = process.env.NODE_ENV === "production" || path.basename(__filename) === "server.js";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
  const PORT = Number(process.env.PORT) || 3e3;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Verbal Ability server listening on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
