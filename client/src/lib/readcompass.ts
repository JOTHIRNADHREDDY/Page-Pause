export type ReadingExperience = "beginner" | "casual" | "regular" | "experienced";

export type ReadingStatus = "want_to_read" | "reading" | "paused" | "finished";

export const READING_STATUS_LABELS: Record<ReadingStatus, string> = {
  want_to_read: "Want to read",
  reading: "Reading",
  paused: "Paused",
  finished: "Finished",
};

export type DNAEvidenceItem = {
  id: string;
  category: "curiosity" | "motivation" | "style" | "barrier" | "emotion" | "aspiration";
  value: string;
  quote: string;
  status: "confirmed" | "uncertain" | "rejected";
  source: "discovery" | "audition" | "reflection" | "manual";
  updatedAt: string;
};

export type DNARevision = {
  version: number;
  at: string;
  source: "discovery" | "manual" | "audition" | "portrait";
  summary: string;
  added: string[];
  changed: string[];
  removed: string[];
};

export type ReadingDNA = {
  readingIdentity: string;
  note: string;
  interests: string[];
  motivations: string[];
  emotions?: string[];
  aspirations?: string[];
  preferredStyle: string;
  readingExperience: ReadingExperience;
  dailyReadingMinutes: number;
  preferredLanguage: string;
  bookLanguage?: string;
  readingBarriers: string[];
  tonePreference: string;
  readingStyle: string;
  firstStep: string;
  searchQueries: string[];
  evidence?: DNAEvidenceItem[];
  revisions?: DNARevision[];
  version: number;
  updatedAt: string;
};

export type AuditionFeedbackEntry = {
  bookId: string;
  reaction: string;
  topicFit?: "match" | "neutral" | "mismatch";
  styleFit?: "match" | "neutral" | "mismatch";
  difficultyFit?: "too_easy" | "just_right" | "too_hard";
  note?: string;
  updatedAt: string;
};

export type Answer = { question: string; answer: string };
export type RecallQuestion = {
  prompt: string;
  hint: string;
};
export type EvidenceCheck = {
  correct: string[];
  missing: string[];
  misunderstandings?: string[];
  extractedInsight?: string;
  nuance: string;
  followUp: string;
  groundedIn: string;
  sourceAvailable?: boolean;
  sourceWarning?: string | null;
  dnaHint?: { interest?: string; barrier?: string } | null;
};

export type Reflection = {
  id: string;
  text: string;
  bookId?: string;
  sourceType?: "typed" | "dictate" | "document_ai";
  extractedInsight?: string;
  linkedActionId?: string;
  createdAt: string;
  recallQuestions?: RecallQuestion[];
  realLifePrompt?: string;
  recallModel?: string;
  reviewIntervalDays?: number;
  nextReviewAt?: string;
  firstAttempt?: string;
  evidenceCheck?: EvidenceCheck;
  secondAttempt?: string;
};
export type ReadingSession = {
  id: string;
  minutes: number;
  bookId: string;
  createdAt: string;
};
export type RankedFactorBreakdown = {
  interests: number;
  goals: number;
  style: number;
  difficulty: number;
  emotion: number;
  time: number;
  exploration: number;
};

export type Book = {
  id: string;
  title: string;
  author: string;
  isbn: string;
  year: string;
  shelf: string;
  description: string;
  resonates: string;
  experience: string;
  complexity: string;
  form: string;
  caveat: string;
  question: string;
  palette: string;
  source?: "curated" | "openlibrary" | "google_books";
  coverUrl?: string;
  openLibraryUrl?: string;
  googleBooksUrl?: string;
  previewUrl?: string;
  previewAuthorized?: boolean;
  pages?: number;
  selectionRole?: "primary" | "alternative" | "exploration";
  estimatedDays?: number;
  pagesIsEstimate?: boolean;
  rankFactors?: RankedFactorBreakdown;
  matchReason?: string;
};
export type RejectedBookEntry = {
  bookId: string;
  title: string;
  author: string;
  reason: string;
  at: string;
};
export type ReadingPlan = {
  bookId: string;
  totalPages: number;
  pagesCompleted: number;
  dailyPages: number;
  missedDays: number;
  originalDays: number;
  mode: "extend" | "pace_up";
  updatedAt: string;
};
export type ActionTask = {
  id: string;
  title: string;
  sourceBook: string;
  whyItMatters: string;
  trigger?: string;
  timeframe: string;
  estimatedMinutes?: number;
  effort: "tiny" | "small" | "focused";
  done: boolean;
  learnedNote?: string;
  createdAt: string;
};

export type NotPrioritizedBook = {
  id: string;
  title: string;
  author: string;
  source?: string;
  reason: string;
};

export type DemoState = {
  answers: Answer[];
  profileComplete: boolean;
  interestTags: string[];
  portraitNote: string;
  portraitTitle?: string;
  readingStyle?: string;
  firstStep?: string;
  searchQueries?: string[];
  portraitGeneratedByAI?: boolean;
  readingDNA?: ReadingDNA;
  discoveredBooks?: Book[];
  notPrioritizedBooks?: NotPrioritizedBook[];
  rejectedBookIds?: string[];
  rejectedHistory?: RejectedBookEntry[];
  readingPlan?: ReadingPlan;
  savedBookIds: string[];
  libraryStatus: Record<string, ReadingStatus>;
  currentBookId: string;
  readingProgress: number;
  dailyGoalMinutes: number;
  dailyMinutes: number;
  dayKey: string;
  sessions: ReadingSession[];
  reflections: Reflection[];
  actionTasks?: ActionTask[];
  feedback: Record<string, string>;
  auditionFeedback: Record<string, AuditionFeedbackEntry>;
  remindersEnabled: boolean;
  warmMode: boolean;
};

export const STORAGE_KEY = "readcompass-demo-v1";

export const books: Book[] = [
  {
    id: "braiding-sweetgrass",
    title: "Braiding Sweetgrass",
    author: "Robin Wall Kimmerer",
    isbn: "9781571313560",
    year: "2013",
    shelf: "For the questions you haven't asked yet",
    description: "A botanist and member of the Citizen Potawatomi Nation weaves scientific knowledge with Indigenous teachings to explore our relationship with the living world.",
    resonates: "A gentle meeting point between ecology, belonging, and the ways we learn to notice. It may connect with your curiosity about how the natural world and human life shape one another.",
    experience: "Lyrical essays that invite pauses. More like a series of walks and conversations than a textbook.",
    complexity: "Accessible, reflective prose; best taken one essay at a time.",
    form: "Narrative · reflective · nature writing",
    caveat: "Some chapters are spacious and meditative rather than quick or step-by-step. The book includes cultural and scientific ideas worth meeting with care.",
    question: "What might change if gratitude were a way of seeing, not only a feeling?",
    palette: "#75826b",
  },
  {
    id: "creative-act",
    title: "The Creative Act",
    author: "Rick Rubin",
    isbn: "9780593652886",
    year: "2023",
    shelf: "For the things you want to make",
    description: "A collection of short reflections on attention, practice, and the conditions that help creative work emerge.",
    resonates: "If you often wonder how an idea becomes something real, this offers a wide set of lenses rather than a single formula.",
    experience: "Brief, self-contained meditations. Easy to dip into and return to when a thought catches your attention.",
    complexity: "Very approachable; the ideas are concise, though some are intentionally open-ended.",
    form: "Practical · reflective · aphoristic",
    caveat: "It is not a workbook or a step-by-step craft manual. Readers looking for evidence-heavy instruction may want a more specific guide.",
    question: "What do you notice when you make something without needing it to be finished?",
    palette: "#a47b5a",
  },
  {
    id: "hidden-life-of-trees",
    title: "The Hidden Life of Trees",
    author: "Peter Wohlleben",
    isbn: "9781771642484",
    year: "2015",
    shelf: "A little outside your usual world",
    description: "A forester shares observations and research about how trees live, communicate, and depend on their forest communities.",
    resonates: "A natural next step if a question about the unseen life around us feels more inviting than a list of facts about plants.",
    experience: "Story-led popular science, with approachable explanations and vivid woodland scenes.",
    complexity: "Accessible popular science; some claims have been debated, so readers may enjoy pairing it with other sources.",
    form: "Narrative · popular science",
    caveat: "The author uses memorable, sometimes anthropomorphic language. Some interpretations are contested; treat it as a doorway to further exploration.",
    question: "What does it mean to belong to a community when you can't move?",
    palette: "#4c6450",
  },
  {
    id: "four-thousand-weeks",
    title: "Four Thousand Weeks",
    author: "Oliver Burkeman",
    isbn: "9780374159122",
    year: "2021",
    shelf: "For the person you are becoming",
    description: "A humane exploration of time, attention, and the freedom that can come from accepting our limits.",
    resonates: "If you want reading to feel less like another task, this asks what deserves your attention and what can be left unfinished.",
    experience: "Witty, humane essays that blend philosophy, psychology, and everyday examples.",
    complexity: "Accessible with philosophical detours; thoughtful rather than technical.",
    form: "Practical · philosophical · narrative",
    caveat: "It questions optimization rather than providing a productivity system. That may feel refreshing—or less actionable than you expect.",
    question: "What would you choose if you stopped waiting to have enough time?",
    palette: "#c48b55",
  },
  {
    id: "art-of-noticing",
    title: "The Art of Noticing",
    author: "Rob Walker",
    isbn: "9780525521259",
    coverUrl: "https://books.google.com/books/content?id=E61oDwAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api",
    year: "2019",
    shelf: "For the ideas that keep you curious",
    description: "A playful invitation to pay closer attention to ordinary places, overlooked details, and the stories we tell ourselves.",
    resonates: "A light, hands-on way to explore curiosity in small moments, especially if long reading sessions feel like a barrier.",
    experience: "Short prompts and invitations that turn a walk or a waiting moment into an observation practice.",
    complexity: "Very approachable; designed to be opened at random.",
    form: "Practical · playful · reflective",
    caveat: "This is an invitation to notice, not a deep-dive on one topic. It works best when you try a prompt in your own surroundings.",
    question: "What becomes visible when you give one ordinary thing your full attention?",
    palette: "#7d8b75",
  },
];

const todayKey = () => new Date().toLocaleDateString("en-CA");

export function createDefaultReadingDNA(): ReadingDNA {
  return {
    readingIdentity: "The Curious Reader",
    note: "You seem drawn to the places where an idea meets real life. We can keep following that thread—or change direction whenever you like.",
    interests: ["People & connection", "Ideas becoming action", "The natural world"],
    motivations: ["Follow genuine curiosity"],
    preferredStyle: "practical storytelling",
    readingExperience: "casual",
    dailyReadingMinutes: 10,
    preferredLanguage: "en-IN",
    readingBarriers: [],
    tonePreference: "calm and reflective",
    readingStyle: "Start with approachable chapters and leave room to pause.",
    firstStep: "Try a few quiet pages at a time, with no pace to chase.",
    searchQueries: ["nature essays", "creative process"],
    version: 1,
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialState(): DemoState {
  const dna = createDefaultReadingDNA();
  return {
    answers: [],
    profileComplete: false,
    interestTags: dna.interests,
    portraitNote: dna.note,
    readingDNA: dna,
    savedBookIds: [],
    libraryStatus: {},
    currentBookId: books[0].id,
    readingProgress: 18,
    dailyGoalMinutes: 10,
    dailyMinutes: 0,
    dayKey: todayKey(),
    sessions: [],
    reflections: [],
    actionTasks: [],
    feedback: {},
    auditionFeedback: {},
    remindersEnabled: false,
    warmMode: false,
  };
}

export function getActiveReadingDNA(state: DemoState): ReadingDNA {
  const base = createDefaultReadingDNA();
  if (state.readingDNA) {
    return {
      ...base,
      ...state.readingDNA,
      interests: state.interestTags.length ? state.interestTags : state.readingDNA.interests,
      note: state.portraitNote || state.readingDNA.note,
    };
  }
  return {
    ...base,
    readingIdentity: state.portraitTitle || base.readingIdentity,
    note: state.portraitNote || base.note,
    interests: state.interestTags.length ? state.interestTags : base.interests,
    readingStyle: state.readingStyle || base.readingStyle,
    firstStep: state.firstStep || base.firstStep,
    searchQueries: state.searchQueries?.length ? state.searchQueries : base.searchQueries,
    dailyReadingMinutes: state.dailyGoalMinutes || base.dailyReadingMinutes,
  };
}

export function loadDemoState(): DemoState {
  const initial = createInitialState();
  if (typeof window === "undefined") return initial;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    const merged = { ...initial, ...parsed };
    if (merged.dayKey !== todayKey()) {
      merged.dayKey = todayKey();
      merged.dailyMinutes = 0;
    }
    return merged;
  } catch {
    return initial;
  }
}

export function saveDemoState(state: DemoState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The experience remains usable if browser storage is unavailable.
  }
}

export function bookById(id: string, extraBooks: Book[] = []): Book {
  return [...books, ...extraBooks].find((book) => book.id === id) ?? books[0];
}

export function getAdaptiveQuestion(firstAnswer: string): string {
  const value = firstAnswer.toLowerCase();
  if (/tree|plant|nature|climate|ocean|animal|earth|garden|forest/.test(value)) {
    return "When you spend time with the natural world, what do you find yourself noticing?";
  }
  if (/build|make|create|design|idea|invent|work|craft/.test(value)) {
    return "When an idea starts to take shape, which part makes you most curious?";
  }
  if (/people|friend|family|history|culture|society|community|love/.test(value)) {
    return "Which human story or moment has stayed with you longer than you expected?";
  }
  return "What made that question feel important to you, right now?";
}

export const mockServices = {
  /** Clearly simulated local delay; replace with FastAPI discovery endpoint later. */
  async acknowledgeDiscoveryTurn(): Promise<void> {
    await new Promise((resolve) => window.setTimeout(resolve, 280));
  },
  /** Demo content only: this does not call a live book retrieval or ranking API. */
  async getBookShelf(): Promise<Book[]> {
    await new Promise((resolve) => window.setTimeout(resolve, 180));
    return books;
  },
  /** Voice/Sarvam remains an integration boundary; no browser recording is started. */
  voiceAvailability: "not-connected" as const,
};

export const futureServiceContracts = {
  discovery: { method: "POST", path: "/api/discovery/turns" },
  readingProfile: { method: "POST", path: "/api/reading-profile" },
  books: { method: "GET", path: "/api/books/collections" },
  auditionFeedback: { method: "POST", path: "/api/auditions/feedback" },
  library: { method: "GET", path: "/api/library" },
  readingSessions: { method: "POST", path: "/api/reading-sessions" },
  reflections: { method: "POST", path: "/api/reflections" },
  speechToText: { method: "POST", path: "/api/speech/transcriptions" },
  textToSpeech: { method: "POST", path: "/api/speech/synthesis" },
  languageModel: { method: "POST", path: "/api/assistant/responses" },
} as const;

export const auditionReactions = [
  "I want to continue",
  "It made me think",
  "It felt comfortable",
  "I enjoyed the writing",
  "The topic interests me, not the style",
  "It felt too difficult",
  "Not for me right now",
];
