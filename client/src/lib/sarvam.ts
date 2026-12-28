import type {
  Book,
  EvidenceCheck,
  NotPrioritizedBook,
  ReadingDNA,
  ReadingExperience,
} from "./readcompass";

export type SarvamLanguageOption = {
  label: string;
  code: string;
};

export const SARVAM_LANGUAGES: SarvamLanguageOption[] = [
  { label: "Auto-detect", code: "unknown" },
  { label: "English", code: "en-IN" },
  { label: "తెలుగు", code: "te-IN" },
  { label: "हिन्दी", code: "hi-IN" },
  { label: "தமிழ்", code: "ta-IN" },
  { label: "ಕನ್ನಡ", code: "kn-IN" },
  { label: "മലയാളം", code: "ml-IN" },
  { label: "বাংলা", code: "bn-IN" },
  { label: "मराठी", code: "mr-IN" },
  { label: "ગુજરાતી", code: "gu-IN" },
  { label: "ਪੰਜਾਬੀ", code: "pa-IN" },
  { label: "ଓଡ଼ିଆ", code: "od-IN" },
];

export type SarvamMode =
  | "discovery"
  | "audition"
  | "reflection"
  | "general"
  | "companion"
  | "compare"
  | "session_reflection";

export type SarvamPipelineStage = {
  model: string;
  ran: boolean;
  durationMs: number;
  hasReasoning?: boolean;
  error?: string | null;
};

export type SarvamVoiceTurnResponse = {
  ok: true;
  pipeline: {
    stt: SarvamPipelineStage;
    llm: SarvamPipelineStage;
    tts: SarvamPipelineStage;
  };
  transcript: string;
  languageCode: string;
  languageProbability: number | null;
  replyText: string;
  audioBase64: string | null;
  audioMimeType: string | null;
  speaker: string;
};

export type SarvamHealthResponse = {
  configured: boolean;
  models: { stt: string; llm: string; tts: string };
  defaultSpeaker: string;
};

export function languageLabelToCode(label: string): string {
  const match = SARVAM_LANGUAGES.find((item) => item.label === label || item.code === label);
  return match?.code ?? "unknown";
}

export function languageCodeToLabel(code: string): string {
  const match = SARVAM_LANGUAGES.find((item) => item.code === code);
  return match?.label ?? code;
}

export function summarizeCatalog(books: Book[]): string {
  return books.map((book) => `- "${book.title}" by ${book.author}: ${book.description}`).join("\n");
}

function encodePcm16Wav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const length = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const pos = i * ratio;
    const left = Math.floor(pos);
    const right = Math.min(input.length - 1, left + 1);
    const frac = pos - left;
    output[i] = input[left] * (1 - frac) + input[right] * frac;
  }
  return output;
}

export async function blobToWav16k(blob: Blob): Promise<{ base64: string; mimeType: string }> {
  let finalBlob = blob;
  let mimeType = blob.type || "audio/webm";

  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const mono = new Float32Array(decoded.length);
      for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
        const data = decoded.getChannelData(ch);
        for (let i = 0; i < decoded.length; i++) mono[i] += data[i] / decoded.numberOfChannels;
      }
      const resampled = resampleLinear(mono, decoded.sampleRate, 16000);
      finalBlob = encodePcm16Wav(resampled, 16000);
      mimeType = "audio/wav";
    } finally {
      await ctx.close().catch(() => {});
    }
  } catch {
    // Fall back to original MediaRecorder blob if decoding fails in this browser.
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const stripped = result.includes(",") ? result.split(",")[1] : result;
      resolve(stripped);
    };
    reader.onerror = () => reject(new Error("Could not read recorded audio."));
    reader.readAsDataURL(finalBlob);
  });

  return { base64, mimeType };
}

export async function runSarvamVoiceTurn(payload: {
  audioBase64?: string;
  audioMimeType?: string;
  text?: string;
  languageCode?: string;
  speak?: boolean;
  speaker?: string;
  mode: SarvamMode;
  context?: {
    question?: string;
    answers?: { question: string; answer: string }[];
    interestTags?: string[];
    bookTitle?: string;
    bookAuthor?: string;
    catalogSummary?: string;
    history?: { role: "user" | "assistant"; content: string }[];
    goals?: string[];
    dailyGoalMinutes?: number;
    dailyMinutes?: number;
  };
}): Promise<SarvamVoiceTurnResponse> {
  const res = await fetch("/api/sarvam/voice-turn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => null)) as
    | SarvamVoiceTurnResponse
    | { ok?: false; error?: string }
    | null;

  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    const message =
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Sarvam service returned HTTP ${res.status}.`;
    throw new Error(message);
  }
  return data;
}

export async function fetchSarvamHealth(): Promise<SarvamHealthResponse | null> {
  try {
    const res = await fetch("/api/sarvam/health", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as SarvamHealthResponse;
  } catch {
    return null;
  }
}

export function createAudioFromBase64(base64: string, mimeType = "audio/wav"): HTMLAudioElement {
  return new Audio(`data:${mimeType};base64,${base64}`);
}

export type SarvamTranslateResponse = {
  ok: true;
  translatedText: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  model: string;
  durationMs: number;
};

export async function translateWithSarvamClient(payload: {
  text: string;
  sourceLanguageCode?: string;
  targetLanguageCode: string;
  preferFormal?: boolean;
}): Promise<SarvamTranslateResponse> {
  const res = await fetch("/api/sarvam/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | SarvamTranslateResponse
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Translation failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export type SarvamPrismResponse = {
  ok: true;
  shelf: {
    key: string;
    label: string;
    confidence: number;
    probabilities: Record<string, number>;
  };
  tone: {
    score: number;
    maxScore: number;
    label: string;
    confidence: number;
  };
  needsGentleStart: number;
  model: string;
  durationMs: number;
};

export async function analyzeWithPrismClient(text: string): Promise<SarvamPrismResponse> {
  const res = await fetch("/api/sarvam/prism", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const data = (await res.json().catch(() => null)) as
    | SarvamPrismResponse
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Prism analysis failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export type SarvamDictateResponse = {
  ok: true;
  text: string;
  transcript: string;
  languageCode: string;
  model: string;
  corrections: unknown[];
  durationMs: number;
};

export async function dictateWithSarvamClient(payload: {
  audioBase64: string;
  audioMimeType?: string;
  languageCode?: string;
  referenceText?: string;
  situationText?: string;
}): Promise<SarvamDictateResponse> {
  const res = await fetch("/api/sarvam/dictate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | SarvamDictateResponse
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Dictation failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export async function speakWithBulbulClient(payload: {
  text: string;
  languageCode: string;
  speaker?: string;
}): Promise<{ audioBase64: string; audioMimeType: string; durationMs: number }> {
  const res = await fetch("/api/sarvam/speak", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | { ok: true; audioBase64: string; audioMimeType: string; durationMs: number }
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Speech synthesis failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.includes(",") ? result.split(",")[1] : result);
    };
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });
}

export async function parseDocumentNoteWithSarvam(
  file: File,
  onStatus?: (status: string) => void,
): Promise<{ extractedText: string; pagesProcessed: number }> {
  const fileBase64 = await fileToBase64(file);
  const startRes = await fetch("/api/sarvam/document", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileBase64,
      fileName: file.name,
      mimeType: file.type || "application/pdf",
    }),
  });
  const startData = (await startRes.json().catch(() => null)) as
    | { ok: true; jobId: string; status: string }
    | { ok?: false; error?: string }
    | null;
  if (!startRes.ok || !startData || !("ok" in startData) || !startData.ok) {
    throw new Error(
      startData && "error" in startData && typeof startData.error === "string"
        ? startData.error
        : `Document upload failed (HTTP ${startRes.status}).`,
    );
  }

  onStatus?.("Processing with Document AI…");
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
    const pollRes = await fetch(`/api/sarvam/document?jobId=${encodeURIComponent(startData.jobId)}`, {
      cache: "no-store",
    });
    const pollData = (await pollRes.json().catch(() => null)) as
      | { ok: true; status: string; extractedText: string; pagesProcessed: number; error?: string }
      | { ok?: false; error?: string }
      | null;
    if (!pollRes.ok || !pollData || !("ok" in pollData) || !pollData.ok) {
      throw new Error(
        pollData && "error" in pollData && typeof pollData.error === "string"
          ? pollData.error
          : `Could not check document status (HTTP ${pollRes.status}).`,
      );
    }
    if (pollData.status === "completed") {
      return { extractedText: pollData.extractedText, pagesProcessed: pollData.pagesProcessed };
    }
    if (pollData.status === "failed") {
      throw new Error(pollData.error || "Document AI could not parse that file.");
    }
  }
  throw new Error("Document AI is taking longer than expected. Please try a shorter file.");
}

export async function transliterateWithSarvamClient(payload: {
  text: string;
  sourceLanguageCode?: string;
  targetLanguageCode: string;
}): Promise<{
  ok: true;
  transliteratedText: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  durationMs: number;
}> {
  const res = await fetch("/api/sarvam/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, mode: "transliterate" }),
  });
  const data = (await res.json().catch(() => null)) as
    | { ok: true; transliteratedText: string; sourceLanguageCode: string; targetLanguageCode: string; durationMs: number }
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Transliteration failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export type GeneratedPortraitResponse = {
  ok: true;
  readingDNA?: ReadingDNA;
  validation?: { valid: boolean; repairedFields: string[] };
  title: string;
  note: string;
  interestTags: string[];
  readingStyle: string;
  firstStep: string;
  searchQueries: string[];
  languageCode: string;
  durationMs: number;
};

export async function generatePortraitClient(payload: {
  answers: { question: string; answer: string }[];
  preferredLanguage?: string;
  extractedPreferences?: Partial<ReadingDNA>;
  previousVersion?: number;
}): Promise<GeneratedPortraitResponse> {
  const res = await fetch("/api/sarvam/portrait", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | GeneratedPortraitResponse
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Could not generate reading portrait (HTTP ${res.status}).`,
    );
  }
  return data;
}

export type RecallQuizResponse = {
  ok: true;
  questions: { prompt: string; hint: string }[];
  realLifePrompt: string;
  model: string;
  durationMs: number;
};

export const TOKEN_FACTORY_MODEL_OPTIONS = [
  { id: "glm5.3-flash", label: "GLM 5.3 Flash" },
  { id: "gemma4", label: "Gemma 4 31B" },
  { id: "qwen38-27b", label: "Qwen 3.8 27B" },
] as const;

export async function generateRecallClient(payload: {
  reflectionText: string;
  bookTitle?: string;
  model?: string;
}): Promise<RecallQuizResponse> {
  const res = await fetch("/api/sarvam/recall", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | RecallQuizResponse
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Recall generation failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export async function evidenceCheckRecallClient(payload: {
  firstAttempt: string;
  reflectionText?: string;
  bookTitle?: string;
  bookAuthor?: string;
  bookDescription?: string;
  readerInterests?: string[];
  readerGoals?: string[];
}): Promise<EvidenceCheck & { ok: true; model: string; durationMs: number }> {
  const res = await fetch("/api/sarvam/recall", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "evidence_check", ...payload }),
  });
  const data = (await res.json().catch(() => null)) as
    | (EvidenceCheck & { ok: true; model: string; durationMs: number })
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Evidence check failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export type DiscoveryTurnResponse = {
  ok: true;
  fallback?: boolean;
  turn: number;
  maxTurns: number;
  languageCode: string;
  acknowledgement: string;
  nextQuestion: string;
  extractedPreferences: {
    interests: string[];
    motivations: string[];
    emotions?: string[];
    aspirations?: string[];
    preferredStyle: string;
    readingExperience: ReadingExperience | null;
    dailyReadingMinutes: number | null;
    readingBarriers: string[];
    tonePreference: string;
    evidenceItems?: {
      category: "curiosity" | "motivation" | "style" | "barrier" | "emotion" | "aspiration";
      value: string;
      quote: string;
      status: "confirmed" | "uncertain";
    }[];
  };
  missingDimensions: string[];
  readyForPortrait: boolean;
  validation: { valid: boolean; repairedFields: string[] };
  model: string;
  durationMs: number;
};

export async function runAdaptiveDiscoveryTurnClient(payload: {
  history: { question: string; answer: string }[];
  currentQuestion: string;
  answer: string;
  languageCode?: string;
  currentPreferences?: Partial<DiscoveryTurnResponse["extractedPreferences"]>;
}): Promise<DiscoveryTurnResponse> {
  const res = await fetch("/api/sarvam/discovery", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | DiscoveryTurnResponse
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Adaptive discovery failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export type FeedbackAnalysisResponse = {
  ok: true;
  fallback?: boolean;
  summary: string;
  proposedChanges: {
    addInterests: string[];
    removeInterests: string[];
    preferredStyle: string | null;
    readingExperience: ReadingExperience | null;
    addBarriers: string[];
    tonePreference: string | null;
  };
  validation: { valid: boolean; repairedFields: string[] };
  model: string;
  durationMs: number;
};

export async function analyzeAuditionFeedbackClient(payload: {
  book: { title: string; author: string; form?: string; complexity?: string };
  reaction?: string;
  topicFit?: string;
  styleFit?: string;
  difficultyFit?: string;
  note?: string;
  currentDNA?: Partial<ReadingDNA>;
}): Promise<FeedbackAnalysisResponse> {
  const res = await fetch("/api/sarvam/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | FeedbackAnalysisResponse
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Feedback analysis failed (HTTP ${res.status}).`,
    );
  }
  return data;
}

export type DiscoverBooksSources = {
  googleBooks: { ok: boolean; count: number; error: string | null };
  openLibrary: { ok: boolean; count: number; error: string | null };
  fallbackCount: number;
  totalRaw: number;
  deduplicated: number;
};

export async function discoverBooksLiveClient(payload: {
  query?: string;
  interestTags?: string[];
  readingDNA?: Partial<ReadingDNA>;
  excludeIds?: string[];
  limit?: number;
}): Promise<{
  query: string;
  books: Book[];
  sources?: DiscoverBooksSources;
  notPrioritized?: NotPrioritizedBook[];
  excludedCount?: number;
}> {
  const res = await fetch("/api/books/discover", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as
    | {
        ok: true;
        query: string;
        books: Book[];
        sources?: DiscoverBooksSources;
        notPrioritized?: NotPrioritizedBook[];
        excludedCount?: number;
      }
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Live book search failed (HTTP ${res.status}).`,
    );
  }
  return {
    query: data.query,
    books: data.books,
    sources: data.sources,
    notPrioritized: data.notPrioritized,
    excludedCount: data.excludedCount,
  };
}

export type DeepResearchBook = Book & {
  researchComparison?: {
    id: string;
    relevance: string;
    complexity: string;
    writingStyle: string;
    whyUnderratedOrDistinct: string;
    bestFor: string;
  };
};

export type DeepResearchResponse = {
  ok: true;
  topic: string;
  nicheQuery: string;
  sources: {
    googleBooks: number;
    openLibrary: number;
    fallbackCount: number;
    deduplicated: number;
  };
  researchSummary: string;
  books: DeepResearchBook[];
  crossBookConnections: { theme: string; books: string[]; insight: string }[];
  newDirections: string[];
  model: string;
  durationMs: number;
};

export async function runDeepResearchClient(payload: {
  topic?: string;
  readingDNA?: Partial<ReadingDNA>;
  savedBooks?: { title: string; author: string; form?: string }[];
}): Promise<DeepResearchResponse> {
  const res = await fetch("/api/research/deep", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as DeepResearchResponse | { error?: string } | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(data && "error" in data && data.error ? data.error : `Deep research failed (HTTP ${res.status}).`);
  }
  return data;
}

export type RoadmapResponse = {
  ok: true;
  goal: string;
  roadmapTitle: string;
  overview: string;
  steps: {
    stage: string;
    book: Book;
    whyNow: string;
    paceHint: string;
    milestoneQuestion: string;
  }[];
  model: string;
  durationMs: number;
};

export async function generateRoadmapClient(payload: {
  goal?: string;
  readingDNA?: Partial<ReadingDNA>;
}): Promise<RoadmapResponse> {
  const res = await fetch("/api/research/roadmap", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as RoadmapResponse | { error?: string } | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(data && "error" in data && data.error ? data.error : `Roadmap generation failed (HTTP ${res.status}).`);
  }
  return data;
}

export type GeneratedActionsResponse = {
  ok: true;
  summary: string;
  tasks: {
    title: string;
    sourceBook: string;
    whyItMatters: string;
    trigger?: string;
    timeframe: string;
    estimatedMinutes?: number;
    effort: "tiny" | "small" | "focused";
  }[];
  model: string;
  durationMs: number;
};

export async function generateActionTasksClient(payload: {
  reflections: { text: string; bookTitle?: string }[];
  goals?: string[];
  interests?: string[];
  count?: number;
}): Promise<GeneratedActionsResponse> {
  const res = await fetch("/api/research/actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as GeneratedActionsResponse | { error?: string } | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(data && "error" in data && data.error ? data.error : `Action plan failed (HTTP ${res.status}).`);
  }
  return data;
}

export type WeeklyReportResponse = {
  ok: true;
  stats: {
    totalMinutes: number;
    sessionCount: number;
    reflectionCount: number;
    completedActions: number;
    dailyGoalMinutes: number;
  };
  headline: string;
  narrative: string;
  habitInsight: string;
  newExplorations: string[];
  nextWeekFocus: string;
  model: string;
  durationMs: number;
};

export async function generateWeeklyReportClient(payload: {
  sessions: { minutes: number; bookTitle?: string; createdAt: string }[];
  reflections: { text: string; bookTitle?: string; createdAt: string }[];
  libraryCounts: Record<string, number>;
  completedActions: number;
  readingDNA?: Partial<ReadingDNA>;
}): Promise<WeeklyReportResponse> {
  const res = await fetch("/api/research/report", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as WeeklyReportResponse | { error?: string } | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(data && "error" in data && data.error ? data.error : `Weekly report failed (HTTP ${res.status}).`);
  }
  return data;
}

export type CoworkStatusResponse = {
  configured: boolean;
  agentConnected?: boolean;
  agent?: {
    id: string;
    name: string;
    liveVersion: number | null;
    deployState: string;
    agentTypes: string[];
  } | null;
  agentError?: string | null;
  signatureHeaders?: string[];
};

export async function fetchCoworkStatusClient(): Promise<CoworkStatusResponse | null> {
  try {
    const res = await fetch("/api/sarvam/cowork-webhook", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as CoworkStatusResponse;
  } catch {
    return null;
  }
}

export type CoworkStreamCallbacks = {
  onMeta?: (meta: { agentId: string; agentName: string; liveVersion: number | null; sessionId: string }) => void;
  onTitle?: (title: string) => void;
  onTool?: (toolName: string) => void;
  onReasoning?: () => void;
  onTextDelta?: (delta: string) => void;
  onError?: (message: string) => void;
};

export async function streamCoworkTurnClient(
  payload: {
    message: string;
    sessionId?: string;
    agentId?: string;
    context?: {
      interests?: string[];
      motivations?: string[];
      preferredStyle?: string;
      readingBarriers?: string[];
      dailyReadingMinutes?: number;
      preferredLanguage?: string;
      savedBooks?: { title: string; author: string }[];
      recentReflections?: string[];
    };
  },
  callbacks: CoworkStreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch("/api/cowork/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok || !res.body) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(err?.error ?? `Cowork request failed (HTTP ${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      const dataLines = chunk
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim());
      if (!dataLines.length) continue;

      for (const raw of dataLines) {
        if (raw === "[DONE]") continue;
        let event: Record<string, unknown>;
        try {
          event = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          continue;
        }
        const type = String(event.type ?? "");
        if (type === "cowork-meta") {
          callbacks.onMeta?.({
            agentId: String(event.agentId ?? ""),
            agentName: String(event.agentName ?? "page-pause-reading-researcher"),
            liveVersion: typeof event.liveVersion === "number" ? event.liveVersion : null,
            sessionId: String(event.sessionId ?? ""),
          });
        } else if (type === "data-session-title") {
          const title = (event.data as { title?: string } | undefined)?.title;
          if (title) callbacks.onTitle?.(title);
        } else if (type === "reasoning-delta" || type === "reasoning-start") {
          callbacks.onReasoning?.();
        } else if (type === "tool-input-start" || type === "tool-call") {
          const toolName = String(event.toolName ?? event.name ?? "research tool");
          callbacks.onTool?.(toolName);
        } else if (type === "text-delta") {
          const delta = typeof event.delta === "string" ? event.delta : typeof event.text === "string" ? event.text : "";
          if (delta) callbacks.onTextDelta?.(delta);
        } else if (type === "error") {
          callbacks.onError?.(String(event.error ?? event.errorText ?? "Cowork encountered an error."));
        }
      }
    }
  }
}

export type ClonedVoice = {
  id: string;
  name: string;
  language_code?: string;
};

export async function listCustomVoicesClient(): Promise<ClonedVoice[]> {
  try {
    const res = await fetch("/api/sarvam/voices", { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { ok?: boolean; data?: { voices?: ClonedVoice[] } };
    return Array.isArray(data.data?.voices) ? data.data!.voices! : [];
  } catch {
    return [];
  }
}

export async function createCustomVoiceClient(payload: {
  name: string;
  languageCode: string;
  audioBase64: string;
  audioMimeType: string;
}): Promise<{ voiceId: string; name: string }> {
  const res = await fetch("/api/sarvam/voices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "create", ...payload }),
  });
  const data = (await res.json().catch(() => null)) as
    | { ok: true; voice_id?: string; id?: string; data?: { voice_id?: string; id?: string } }
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Could not create voice (HTTP ${res.status}).`,
    );
  }
  const voiceId = data.voice_id ?? data.id ?? data.data?.voice_id ?? data.data?.id ?? "";
  return { voiceId, name: payload.name };
}

export async function speakWithClonedVoiceClient(payload: {
  voiceId: string;
  text: string;
  languageCode: string;
}): Promise<{ audioBase64: string; audioMimeType: string; durationMs: number }> {
  const res = await fetch("/api/sarvam/voices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clone", ...payload }),
  });
  const data = (await res.json().catch(() => null)) as
    | { ok: true; audioBase64: string; audioMimeType: string; durationMs: number }
    | { ok?: false; error?: string }
    | null;
  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    throw new Error(
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Cloned voice playback failed (HTTP ${res.status}).`,
    );
  }
  return data;
}
