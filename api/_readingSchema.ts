export type ReadingExperience = "beginner" | "casual" | "regular" | "experienced";

export type ReadingDNA = {
  readingIdentity: string;
  note: string;
  interests: string[];
  motivations: string[];
  preferredStyle: string;
  readingExperience: ReadingExperience;
  dailyReadingMinutes: number;
  preferredLanguage: string;
  readingBarriers: string[];
  tonePreference: string;
  readingStyle: string;
  firstStep: string;
  searchQueries: string[];
  version: number;
  updatedAt: string;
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

export const RANKING_WEIGHTS = {
  interests: 0.25,
  goals: 0.20,
  style: 0.15,
  difficulty: 0.15,
  emotion: 0.10,
  time: 0.10,
  exploration: 0.05,
} as const;

export type CatalogueBook = {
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
  pages?: number;
  topics: string[];
  difficultyLevel: ReadingExperience;
  toneTags: string[];
  source: "curated" | "google_books" | "openlibrary";
  coverUrl?: string;
  previewUrl?: string;
  previewAuthorized?: boolean;
  openLibraryUrl?: string;
  googleBooksUrl?: string;
  rankFactors?: RankedFactorBreakdown;
  matchReason?: string;
  selectionRole?: "primary" | "alternative" | "exploration";
  estimatedDays?: number;
  pagesIsEstimate?: boolean;
};

export const VERIFIED_FALLBACK_CATALOGUE: CatalogueBook[] = [
  {
    id: "braiding-sweetgrass",
    title: "Braiding Sweetgrass",
    author: "Robin Wall Kimmerer",
    isbn: "9781571313560",
    year: "2013",
    shelf: "For the questions you haven't asked yet",
    description:
      "A botanist and member of the Citizen Potawatomi Nation weaves scientific knowledge with Indigenous teachings to explore our relationship with the living world.",
    resonates:
      "A gentle meeting point between ecology, belonging, and the ways we learn to notice.",
    experience:
      "Lyrical essays that invite pauses. More like a series of walks and conversations than a textbook.",
    complexity: "Accessible, reflective prose; best taken one essay at a time.",
    form: "Narrative · reflective · nature writing",
    caveat:
      "Some chapters are spacious and meditative rather than quick or step-by-step.",
    question: "What might change if gratitude were a way of seeing, not only a feeling?",
    palette: "#75826b",
    pages: 390,
    topics: ["nature", "ecology", "forests", "science", "community", "gratitude", "essays", "plants"],
    difficultyLevel: "casual",
    toneTags: ["reflective", "warm", "lyrical", "calm", "storytelling"],
    source: "curated",
    openLibraryUrl: "https://openlibrary.org/isbn/9781571313560",
    previewUrl: "https://openlibrary.org/isbn/9781571313560",
    previewAuthorized: true,
  },
  {
    id: "creative-act",
    title: "The Creative Act",
    author: "Rick Rubin",
    isbn: "9780593652886",
    year: "2023",
    shelf: "For the things you want to make",
    description:
      "A collection of short reflections on attention, practice, and the conditions that help creative work emerge.",
    resonates:
      "Offers a wide set of lenses on how an idea becomes something real, rather than a single rigid formula.",
    experience:
      "Brief, self-contained meditations. Easy to dip into and return to when a thought catches your attention.",
    complexity: "Very approachable; concise chapters, open-ended ideas.",
    form: "Practical · reflective · aphoristic",
    caveat:
      "Not a workbook or step-by-step manual. Readers wanting evidence-heavy instruction may prefer a craft guide.",
    question: "What do you notice when you make something without needing it to be finished?",
    palette: "#a47b5a",
    pages: 432,
    topics: ["creativity", "making", "art", "design", "ideas", "build", "innovation", "focus"],
    difficultyLevel: "beginner",
    toneTags: ["calm", "reflective", "practical", "short", "inspiring"],
    source: "curated",
    openLibraryUrl: "https://openlibrary.org/isbn/9780593652886",
    previewUrl: "https://openlibrary.org/isbn/9780593652886",
    previewAuthorized: true,
  },
  {
    id: "hidden-life-of-trees",
    title: "The Hidden Life of Trees",
    author: "Peter Wohlleben",
    isbn: "9781771642484",
    year: "2015",
    shelf: "A little outside your usual world",
    description:
      "A forester shares observations and research about how trees live, communicate, and depend on their forest communities.",
    resonates:
      "A natural next step if questions about the unseen life around us feel more inviting than dry plant facts.",
    experience:
      "Story-led popular science, with approachable explanations and vivid woodland scenes.",
    complexity: "Accessible popular science; some interpretations are debated.",
    form: "Narrative · popular science",
    caveat:
      "Uses memorable anthropomorphic language; readers interested in strict ecology can pair it with academic sources.",
    question: "What does it mean to belong to a community when you can't move?",
    palette: "#4c6450",
    pages: 288,
    topics: ["trees", "forests", "nature", "science", "ecology", "biology", "communication", "community"],
    difficultyLevel: "beginner",
    toneTags: ["curious", "storytelling", "warm", "accessible", "wonder"],
    source: "curated",
    openLibraryUrl: "https://openlibrary.org/isbn/9781771642484",
    previewUrl: "https://openlibrary.org/isbn/9781771642484",
    previewAuthorized: true,
  },
  {
    id: "four-thousand-weeks",
    title: "Four Thousand Weeks",
    author: "Oliver Burkeman",
    isbn: "9780374159122",
    year: "2021",
    shelf: "For the person you are becoming",
    description:
      "A humane exploration of time, attention, and the freedom that can come from accepting our limits.",
    resonates:
      "Asks what deserves your attention and what can be left unfinished, making reading feel lighter.",
    experience:
      "Witty, humane essays blending philosophy, psychology, and everyday examples.",
    complexity: "Accessible with thoughtful philosophical detours.",
    form: "Practical · philosophical · narrative",
    caveat:
      "Questions optimization rather than offering a productivity checklist.",
    question: "What would you choose if you stopped waiting to have enough time?",
    palette: "#c48b55",
    pages: 288,
    topics: ["time", "attention", "habits", "philosophy", "psychology", "life", "mindfulness", "focus"],
    difficultyLevel: "casual",
    toneTags: ["witty", "humane", "reflective", "practical", "grounded"],
    source: "curated",
    openLibraryUrl: "https://openlibrary.org/isbn/9780374159122",
    previewUrl: "https://openlibrary.org/isbn/9780374159122",
    previewAuthorized: true,
  },
  {
    id: "art-of-noticing",
    title: "The Art of Noticing",
    author: "Rob Walker",
    isbn: "9780525521259",
    coverUrl: "https://books.google.com/books/content?id=E61oDwAAQBAJ&printsec=frontcover&img=1&zoom=1&source=gbs_api",
    year: "2019",
    shelf: "For the ideas that keep you curious",
    description:
      "A playful invitation to pay closer attention to ordinary places, overlooked details, and the stories we tell ourselves.",
    resonates:
      "A light, hands-on way to explore curiosity in small moments when long sessions feel hard.",
    experience:
      "Short prompts and invitations that turn everyday moments into observation practice.",
    complexity: "Very approachable; designed to be opened at random.",
    form: "Practical · playful · reflective",
    caveat:
      "A prompt collection rather than a deep-dive on a single subject.",
    question: "What becomes visible when you give one ordinary thing your full attention?",
    palette: "#7d8b75",
    pages: 256,
    topics: ["noticing", "curiosity", "everyday", "creativity", "observation", "attention", "prompts"],
    difficultyLevel: "beginner",
    toneTags: ["playful", "light", "practical", "short", "accessible"],
    source: "curated",
    openLibraryUrl: "https://openlibrary.org/isbn/9780399581126",
    previewUrl: "https://openlibrary.org/isbn/9780399581126",
    previewAuthorized: true,
  },
  {
    id: "meditations-aurelius",
    title: "Meditations",
    author: "Marcus Aurelius",
    isbn: "9780812968255",
    year: "180 CE",
    shelf: "A little outside your usual world",
    description:
      "Private journal reflections from a Roman emperor on steadiness, perspective, mortality, and living with integrity.",
    resonates:
      "Short standalone entries make it easy to pause over one thought at a time without rushing.",
    experience:
      "Aphoristic notebook entries meant for slow reflection rather than cover-to-cover speed reading.",
    complexity: "Moderate; modern translations like Gregory Hays are very readable.",
    form: "Philosophy · journal · classic",
    caveat:
      "Stoic framing can feel austere in places, and older translations read stiffly.",
    question: "What stays steady when everything around you feels hurried?",
    palette: "#5f685a",
    pages: 254,
    topics: ["philosophy", "reflection", "stoicism", "history", "character", "mind", "calm"],
    difficultyLevel: "regular",
    toneTags: ["reflective", "calm", "grounded", "short", "classic"],
    source: "curated",
    openLibraryUrl: "https://openlibrary.org/works/OL243343W",
    previewUrl: "https://openlibrary.org/works/OL243343W",
    previewAuthorized: true,
  },
  {
    id: "mans-search-for-meaning",
    title: "Man's Search for Meaning",
    author: "Viktor E. Frankl",
    isbn: "9780807014271",
    year: "1946",
    shelf: "For the person you are becoming",
    description:
      "A psychiatrist's memoir and psychological meditation on finding purpose and resilience through extreme adversity.",
    resonates:
      "Compact, deeply human, and focused on meaning in everyday choices and relationships.",
    experience:
      "Part vivid memoir, part accessible introduction to meaning-centered psychology.",
    complexity: "Accessible and short, though emotionally weighty in the first half.",
    form: "Memoir · psychology · philosophy",
    caveat:
      "Contains intense historical descriptions; best read when you have quiet space for it.",
    question: "What gives an ordinary responsibility a sense of quiet meaning for you?",
    palette: "#6e5c4f",
    pages: 184,
    topics: ["meaning", "purpose", "psychology", "people", "history", "resilience", "humanity"],
    difficultyLevel: "casual",
    toneTags: ["humane", "reflective", "deep", "memoir", "storytelling"],
    source: "curated",
    openLibraryUrl: "https://openlibrary.org/isbn/9780807014271",
    previewUrl: "https://openlibrary.org/isbn/9780807014271",
    previewAuthorized: true,
  },
  {
    id: "make-it-stick",
    title: "Make It Stick",
    author: "Peter C. Brown, Henry L. Roediger III & Mark A. McDaniel",
    isbn: "9780674729018",
    year: "2014",
    shelf: "For the things you want to make",
    description:
      "Cognitive scientists explain why active recall, spaced repetition, and reflection help ideas stay far better than rereading.",
    resonates:
      "Directly connects to learning deeply from the books you care about without cramming.",
    experience:
      "Research-backed storytelling with concrete examples from pilots, students, and everyday learners.",
    complexity: "Accessible nonfiction; practical without feeling dry.",
    form: "Practical · popular science · learning",
    caveat:
      "Focused on learning science rather than literary enjoyment; skim examples if you already know active recall.",
    question: "Which idea from a book do you wish had stayed with you a year later?",
    palette: "#4d6b62",
    pages: 336,
    topics: ["learning", "memory", "science", "psychology", "habits", "ideas", "reading", "build"],
    difficultyLevel: "regular",
    toneTags: ["practical", "grounded", "storytelling", "accessible"],
    source: "curated",
    openLibraryUrl: "https://openlibrary.org/isbn/9780674729018",
    previewUrl: "https://openlibrary.org/isbn/9780674729018",
    previewAuthorized: true,
  },
];

export function extractJsonObject<T>(raw: string): T | null {
  const cleaned = raw.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      // Repair common LLM JSON slips: missing comma before next key and trailing commas.
      const repaired = match[0]
        .replace(/,\s*([}\]])/g, "$1")
        .replace(/([}\]0-9"]|true|false|null)\s*\n\s*(")/g, "$1,\n$2");
      try {
        return JSON.parse(repaired) as T;
      } catch {
        return null;
      }
    }
  }
}

export function normalizeExperience(value: unknown): ReadingExperience {
  const s = String(value ?? "").toLowerCase().trim();
  if (s === "beginner" || s.includes("new") || s.includes("start")) return "beginner";
  if (s === "experienced" || s.includes("avid") || s.includes("heavy") || s.includes("deep")) return "experienced";
  if (s === "regular" || s.includes("steady") || s.includes("often")) return "regular";
  return "casual";
}

export function sanitizeStringArray(input: unknown, maxItems = 6, maxLen = 40): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    const clean = String(item ?? "").trim().slice(0, maxLen);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function validateReadingDNA(
  raw: Partial<Record<string, unknown>>,
  fallback?: Partial<ReadingDNA>,
): { dna: ReadingDNA; valid: boolean; repairedFields: string[] } {
  const repairedFields: string[] = [];

  const readingIdentity = String(raw.readingIdentity ?? raw.reading_identity ?? raw.title ?? "").trim().slice(0, 64);
  if (!readingIdentity) repairedFields.push("readingIdentity");

  const note = String(raw.note ?? "").trim().slice(0, 360);
  if (!note) repairedFields.push("note");

  const rawInterests = sanitizeStringArray(raw.interests ?? raw.interestTags, 6, 36);
  if (!rawInterests.length) repairedFields.push("interests");

  const rawMotivations = sanitizeStringArray(raw.motivations, 4, 48);
  const rawBarriers = sanitizeStringArray(raw.readingBarriers ?? raw.reading_barriers, 4, 48);
  const rawQueries = sanitizeStringArray(raw.searchQueries ?? raw.search_queries, 3, 40);

  const minutesRaw = Number(raw.dailyReadingMinutes ?? raw.daily_reading_minutes ?? fallback?.dailyReadingMinutes ?? 10);
  const dailyReadingMinutes = Number.isFinite(minutesRaw)
    ? Math.max(5, Math.min(120, Math.round(minutesRaw)))
    : 10;

  const preferredStyle = String(raw.preferredStyle ?? raw.preferred_style ?? fallback?.preferredStyle ?? "practical storytelling")
    .trim()
    .slice(0, 60);

  const tonePreference = String(raw.tonePreference ?? raw.tone_preference ?? fallback?.tonePreference ?? "calm and reflective")
    .trim()
    .slice(0, 60);

  const preferredLanguage = String(raw.preferredLanguage ?? raw.preferred_language ?? fallback?.preferredLanguage ?? "en-IN")
    .trim()
    .slice(0, 12);

  const readingStyle = String(raw.readingStyle ?? fallback?.readingStyle ?? "Start with approachable chapters and leave room to pause.")
    .trim()
    .slice(0, 220);

  const firstStep = String(raw.firstStep ?? fallback?.firstStep ?? "Try a few quiet pages at a time, with no pace to chase.")
    .trim()
    .slice(0, 220);

  const readingExperience = normalizeExperience(raw.readingExperience ?? raw.reading_experience ?? fallback?.readingExperience);

  const version = Math.max(1, Math.round(Number(raw.version ?? fallback?.version ?? 1) || 1));

  return {
    dna: {
      readingIdentity: readingIdentity || fallback?.readingIdentity || "The Curious Reader",
      note: note || fallback?.note || "You seem drawn to ideas that meet real life. Keep following what sparks curiosity.",
      interests: rawInterests.length ? rawInterests : (fallback?.interests ?? ["Everyday curiosity", "Thoughtful stories"]),
      motivations: rawMotivations.length ? rawMotivations : (fallback?.motivations ?? ["Follow genuine curiosity"]),
      preferredStyle,
      readingExperience,
      dailyReadingMinutes,
      preferredLanguage,
      readingBarriers: rawBarriers.length ? rawBarriers : (fallback?.readingBarriers ?? []),
      tonePreference,
      readingStyle,
      firstStep,
      searchQueries: rawQueries.length ? rawQueries : (fallback?.searchQueries ?? ["curiosity essays"]),
      version,
      updatedAt: new Date().toISOString(),
    },
    valid: repairedFields.length === 0,
    repairedFields,
  };
}

function tokenSet(values: string[]): Set<string> {
  const tokens = new Set<string>();
  for (const val of values) {
    for (const part of val.toLowerCase().split(/[^a-z0-9]+/)) {
      if (part.length >= 3) tokens.add(part);
    }
  }
  return tokens;
}

function overlapRatio(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0.35;
  let hits = 0;
  for (const token of a) {
    if (b.has(token)) hits += 1;
  }
  return Math.min(1, hits / Math.min(a.size, Math.max(1, Math.min(b.size, 4))));
}

const DIFFICULTY_RANK: Record<ReadingExperience, number> = {
  beginner: 1,
  casual: 2,
  regular: 3,
  experienced: 4,
};

export function rankBooksForDNA(
  candidates: CatalogueBook[],
  dna?: Partial<ReadingDNA> | null,
  query?: string,
): CatalogueBook[] {
  const interestTokens = tokenSet([...(dna?.interests ?? []), query ?? ""]);
  const goalTokens = tokenSet(dna?.motivations ?? []);
  const styleTokens = tokenSet([dna?.preferredStyle ?? "", dna?.readingStyle ?? ""]);
  const toneTokens = tokenSet([dna?.tonePreference ?? ""]);
  const readerExp = normalizeExperience(dna?.readingExperience ?? "casual");
  const readerLevel = DIFFICULTY_RANK[readerExp];
  const dailyMinutes = Number(dna?.dailyReadingMinutes) || 10;
  const barrierText = (dna?.readingBarriers ?? []).join(" ").toLowerCase();
  const avoidsTheory = /theor|dense|jargon|academic|textbook|heavy|dry|long|hard/.test(barrierText);
  const wantsBeginner = readerExp === "beginner" || /beginner|never finished|first book|simple|short|easy/.test(`${barrierText} ${dna?.preferredStyle ?? ""}`.toLowerCase());

  const ACADEMIC_HEAVY_RE = /\b(handbook|textbook|symposium|proceedings|manual|encyclopedia|monograph|curriculum|young adult literature|educators|classroom|teaching|dissertation|workbook|study guide|companion to|dictionary|annotated guide|routledge)\b/i;

  return [...candidates]
    .map((book) => {
      const metaText = `${book.title} ${book.description} ${book.form}`;
      const bookTopicTokens = tokenSet([book.title, book.description, book.form, ...book.topics]);
      const bookStyleTokens = tokenSet([book.form, book.experience, book.complexity]);
      const bookToneTokens = tokenSet([...book.toneTags, book.experience]);

      const interests = overlapRatio(interestTokens, bookTopicTokens);
      const goals = goalTokens.size ? overlapRatio(goalTokens, bookTopicTokens) : interests * 0.8 + 0.2;
      const style = styleTokens.size ? overlapRatio(styleTokens, bookStyleTokens) : 0.55;

      const isHeavyAcademic = ACADEMIC_HEAVY_RE.test(metaText);
      const bookLevel = DIFFICULTY_RANK[book.difficultyLevel ?? "casual"];
      const diffGap = Math.abs(readerLevel - bookLevel);
      let difficulty = diffGap === 0 ? 1 : diffGap === 1 ? 0.72 : diffGap === 2 ? 0.45 : 0.25;
      if (isHeavyAcademic && (avoidsTheory || wantsBeginner)) {
        difficulty = Math.max(0.1, difficulty - 0.55);
      } else if (isHeavyAcademic && readerExp !== "experienced") {
        difficulty = Math.max(0.2, difficulty - 0.3);
      }

      const emotion = toneTokens.size ? overlapRatio(toneTokens, bookToneTokens) : 0.55;

      const pages = book.pages ?? 280;
      const time =
        dailyMinutes <= 10
          ? pages <= 240 ? 0.96 : pages <= 320 ? 0.72 : 0.42
          : dailyMinutes <= 20
            ? pages <= 360 ? 0.92 : pages <= 480 ? 0.62 : 0.35
            : 0.88;

      const exploration = book.source === "openlibrary" || book.source === "google_books" ? 0.8 : 0.6;

      let barrierPenalty = 0;
      if (isHeavyAcademic && (avoidsTheory || wantsBeginner)) barrierPenalty += 0.28;
      else if (isHeavyAcademic && readerExp !== "experienced") barrierPenalty += 0.16;
      if (avoidsTheory && pages > 420) barrierPenalty += 0.14;
      if (wantsBeginner && pages > 360) barrierPenalty += 0.12;
      if (wantsBeginner && book.source === "curated") barrierPenalty -= 0.08; // gentle boost for verified approachable titles

      const weightedTotal =
        interests * RANKING_WEIGHTS.interests +
        goals * RANKING_WEIGHTS.goals +
        style * RANKING_WEIGHTS.style +
        difficulty * RANKING_WEIGHTS.difficulty +
        emotion * RANKING_WEIGHTS.emotion +
        time * RANKING_WEIGHTS.time +
        exploration * RANKING_WEIGHTS.exploration -
        barrierPenalty;

      return {
        book: {
          ...book,
          rankFactors: {
            interests: Math.round(interests * 100),
            goals: Math.round(goals * 100),
            style: Math.round(style * 100),
            difficulty: Math.round(difficulty * 100),
            emotion: Math.round(emotion * 100),
            time: Math.round(time * 100),
            exploration: Math.round(exploration * 100),
          },
        },
        weightedTotal,
      };
    })
    .sort((a, b) => b.weightedTotal - a.weightedTotal)
    .map((entry) => entry.book);
}
