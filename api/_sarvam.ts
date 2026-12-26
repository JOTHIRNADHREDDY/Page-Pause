const SARVAM_BASE = "https://api.sarvam.ai";

export const SARVAM_MODELS = {
  stt: "saaras:v4",
  llm: "sarvam-105b",
  tts: "bulbul:v3",
  translate: "mayura:v1",
  translateLong: "sarvam-translate:v1",
  prism: "sarvam-prism",
  dictate: "dictate-v1",
  docAi: "doc-ai-v1",
  tokenFactory: "glm5.3-flash",
} as const;

export const TOKEN_FACTORY_MODELS = [
  "glm5.3-flash",
  "gemma4",
  "qwen38-27b",
] as const;

export const DEFAULT_SPEAKER = "ritu";

const LANGUAGE_MAP: Record<string, string> = {
  English: "en-IN",
  "en-IN": "en-IN",
  "తెలుగు": "te-IN",
  Telugu: "te-IN",
  "te-IN": "te-IN",
  "हिन्दी": "hi-IN",
  Hindi: "hi-IN",
  "hi-IN": "hi-IN",
  "தமிழ்": "ta-IN",
  Tamil: "ta-IN",
  "ta-IN": "ta-IN",
  "ಕನ್ನಡ": "kn-IN",
  Kannada: "kn-IN",
  "kn-IN": "kn-IN",
  "മലയാളം": "ml-IN",
  Malayalam: "ml-IN",
  "ml-IN": "ml-IN",
  "বাংলা": "bn-IN",
  Bengali: "bn-IN",
  "bn-IN": "bn-IN",
  "मराठी": "mr-IN",
  Marathi: "mr-IN",
  "mr-IN": "mr-IN",
  "ગુજરાતી": "gu-IN",
  Gujarati: "gu-IN",
  "gu-IN": "gu-IN",
  "ਪੰਜਾਬੀ": "pa-IN",
  Punjabi: "pa-IN",
  "pa-IN": "pa-IN",
  "ଓଡ଼ିଆ": "od-IN",
  Odia: "od-IN",
  "od-IN": "od-IN",
};

const BULBUL_SUPPORTED = new Set([
  "en-IN",
  "hi-IN",
  "bn-IN",
  "gu-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "od-IN",
  "pa-IN",
  "ta-IN",
  "te-IN",
]);

const LANGUAGE_NAMES: Record<string, string> = {
  "en-IN": "English",
  "te-IN": "Telugu (తెలుగు)",
  "hi-IN": "Hindi (हिन्दी)",
  "ta-IN": "Tamil (தமிழ்)",
  "kn-IN": "Kannada (ಕನ್ನಡ)",
  "ml-IN": "Malayalam (മലയാളം)",
  "bn-IN": "Bengali (বাংলা)",
  "mr-IN": "Marathi (मराठी)",
  "gu-IN": "Gujarati (ગુજરાતી)",
  "pa-IN": "Punjabi (ਪੰਜਾਬੀ)",
  "od-IN": "Odia (ଓଡ଼ିଆ)",
};

export function normalizeLanguageCode(input?: string | null): string {
  if (!input) return "unknown";
  const trimmed = input.trim();
  if (!trimmed || trimmed === "unknown" || trimmed === "Other language" || trimmed === "auto") {
    return "unknown";
  }
  return LANGUAGE_MAP[trimmed] ?? "unknown";
}

export function getSarvamApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new Error("SARVAM_API_KEY is not configured on the server.");
  }
  return key;
}

export async function transcribeWithSaaras(params: {
  audioBuffer: Buffer;
  mimeType: string;
  languageCode?: string;
}): Promise<{
  transcript: string;
  languageCode: string;
  languageProbability: number | null;
  durationMs: number;
}> {
  const key = getSarvamApiKey();
  const ext = params.mimeType.includes("wav")
    ? "wav"
    : params.mimeType.includes("mp4")
      ? "mp4"
      : params.mimeType.includes("ogg")
        ? "ogg"
        : "webm";

  const form = new FormData();
  const bytes = new Uint8Array(params.audioBuffer);
  form.append("file", new Blob([bytes], { type: params.mimeType || "audio/wav" }), `speech.${ext}`);
  form.append("model", SARVAM_MODELS.stt);
  form.append("mode", "transcribe");
  form.append("language_code", normalizeLanguageCode(params.languageCode));

  const t0 = Date.now();
  const res = await fetch(`${SARVAM_BASE}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Saaras STT error:", res.status, errText.slice(0, 300));
    throw new Error(`Speech transcription failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    transcript?: string;
    language_code?: string;
    language_probability?: number;
  };

  return {
    transcript: (data.transcript ?? "").trim(),
    languageCode: data.language_code ?? normalizeLanguageCode(params.languageCode),
    languageProbability: typeof data.language_probability === "number" ? data.language_probability : null,
    durationMs: Date.now() - t0,
  };
}

export type ReadingContext = {
  mode?:
    | "discovery"
    | "audition"
    | "reflection"
    | "general"
    | "companion"
    | "compare"
    | "session_reflection";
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

function buildSystemPrompt(languageCode: string, context?: ReadingContext): string {
  const languageInstruction =
    languageCode && languageCode !== "unknown" && LANGUAGE_NAMES[languageCode]
      ? `Reply warmly and naturally in ${LANGUAGE_NAMES[languageCode]}. Do not switch back to English unless the user wrote mostly in English.`
      : "Reply naturally in the exact same language the user used.";

  const mode = context?.mode ?? "general";
  const parts: string[] = [
    "You are Talk to Pause, the calm multilingual voice reading companion inside Page & Pause.",
    "Your voice is warm, grounded, unhurried, and respectful — never salesy, gamified, or pushy.",
    "Keep your response concise (2 to 4 natural sentences, plain text only with no markdown, bullets, or emojis) so it sounds lovely when spoken aloud.",
    "Never fabricate book quotes, page numbers, or excerpts.",
    languageInstruction,
  ];

  if (mode === "discovery") {
    parts.push("The user is discovering what they are curious about. Acknowledge their thought with genuine warmth, reflect the curiosity thread inside it, and optionally ask one gentle follow-up or suggest one fitting book if relevant.");
  } else if (mode === "audition") {
    parts.push("The user is reacting to a book orientation/audition. Validate their reaction without judgment (even hesitation or 'not for me' is useful discovery) and briefly explain what kind of reading experience might fit them.");
  } else if (mode === "reflection") {
    parts.push("The user is sharing a private reading reflection. Mirror back the heart of their insight gently and leave them with one quiet question to carry forward.");
  } else if (mode === "companion") {
    parts.push("Act as a warm personal reading coach and companion. Help the reader build a gentle, sustainable reading habit, connect ideas to their real-life goals, and end with one natural conversational question.");
  } else if (mode === "compare") {
    parts.push("Help the reader compare books honestly using relevance, pacing, writing style, and complexity based ONLY on the supplied shelf metadata. Help them decide which fits their current mood without pushing.");
  } else if (mode === "session_reflection") {
    parts.push("The user just finished a reading session and is reflecting aloud. Acknowledge what they absorbed, ask ONE personalized recall or real-life connection question to help the idea stick, and encourage keeping the insight in their reading journal.");
  }

  if (context?.bookTitle) {
    parts.push(`Current book: "${context.bookTitle}"${context.bookAuthor ? ` by ${context.bookAuthor}` : ""}.`);
  }
  if (context?.question) {
    parts.push(`Prompt the user was responding to: "${context.question}".`);
  }
  if (context?.interestTags?.length) {
    parts.push(`Reader's current interests: ${context.interestTags.slice(0, 6).join(", ")}.`);
  }
  if (context?.goals?.length) {
    parts.push(`Reader's real-life goals/motivations: ${context.goals.slice(0, 4).join(", ")}.`);
  }
  if (typeof context?.dailyGoalMinutes === "number") {
    parts.push(`Daily gentle reading rhythm: ${context.dailyMinutes ?? 0} of ${context.dailyGoalMinutes} min today.`);
  }
  if (context?.answers?.length) {
    const summary = context.answers
      .slice(-4)
      .map((a) => `Q: ${a.question} | A: ${a.answer}`)
      .join("\n");
    parts.push(`Recent discovery thoughts:\n${summary}`);
  }
  if (context?.catalogSummary) {
    parts.push(`Books on the reader's shelf (only recommend from these if recommending):\n${context.catalogSummary}`);
  }

  return parts.join("\n");
}

export async function generateWithSarvam105B(params: {
  userText: string;
  languageCode: string;
  context?: ReadingContext;
}): Promise<{
  replyText: string;
  languageCode: string;
  hasReasoning: boolean;
  durationMs: number;
}> {
  const key = getSarvamApiKey();
  const t0 = Date.now();
  const historyMessages = (params.context?.history ?? [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 800) }));

  const res = await fetch(`${SARVAM_BASE}/v2/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      model: SARVAM_MODELS.llm,
      reasoning_effort: "low",
      temperature: 0.65,
      max_tokens: 2400,
      messages: [
        { role: "system", content: buildSystemPrompt(params.languageCode, params.context) },
        ...historyMessages,
        { role: "user", content: params.userText },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Sarvam 105B error:", res.status, errText.slice(0, 300));
    throw new Error(`Sarvam 105B generation failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    choices?: {
      message?: {
        content?: string | null;
        reasoning_content?: string | null;
      };
    }[];
  };

  const message = data.choices?.[0]?.message;
  const replyText = (message?.content ?? "").trim();
  if (!replyText) {
    throw new Error("Sarvam 105B returned an empty response.");
  }

  return {
    replyText,
    languageCode: params.languageCode === "unknown" ? "en-IN" : params.languageCode,
    hasReasoning: Boolean(message?.reasoning_content?.trim()),
    durationMs: Date.now() - t0,
  };
}

export async function synthesizeWithBulbul(params: {
  text: string;
  languageCode: string;
  speaker?: string;
}): Promise<{
  audioBase64: string;
  audioMimeType: string;
  speaker: string;
  durationMs: number;
}> {
  const key = getSarvamApiKey();
  const targetLang = BULBUL_SUPPORTED.has(params.languageCode) ? params.languageCode : "en-IN";
  const speaker = params.speaker?.trim() || DEFAULT_SPEAKER;
  const clippedText = params.text.trim().slice(0, 1800);

  const t0 = Date.now();
  const res = await fetch(`${SARVAM_BASE}/text-to-speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      text: clippedText,
      target_language_code: targetLang,
      model: SARVAM_MODELS.tts,
      speaker,
      pace: 0.95,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Bulbul TTS error:", res.status, errText.slice(0, 300));
    throw new Error(`Speech synthesis failed (${res.status}).`);
  }

  const data = (await res.json()) as { audios?: string[] };
  const audioBase64 = data.audios?.[0];
  if (!audioBase64) {
    throw new Error("Bulbul TTS returned no audio.");
  }

  return {
    audioBase64,
    audioMimeType: "audio/wav",
    speaker,
    durationMs: Date.now() - t0,
  };
}

export async function translateWithSarvam(params: {
  text: string;
  sourceLanguageCode?: string;
  targetLanguageCode: string;
  preferFormal?: boolean;
}): Promise<{
  translatedText: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  model: string;
  durationMs: number;
}> {
  const key = getSarvamApiKey();
  const target = normalizeLanguageCode(params.targetLanguageCode);
  if (target === "unknown") {
    throw new Error("Please select a target language to translate into.");
  }
  const sourceInput = normalizeLanguageCode(params.sourceLanguageCode);
  const source = sourceInput === "unknown" ? "auto" : sourceInput;
  const trimmed = params.text.trim();
  const useLong = Boolean(params.preferFormal) || trimmed.length > 950;
  const model = useLong ? SARVAM_MODELS.translateLong : SARVAM_MODELS.translate;
  const input = trimmed.slice(0, useLong ? 2000 : 1000);

  const t0 = Date.now();
  const res = await fetch(`${SARVAM_BASE}/translate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      input,
      source_language_code: source,
      target_language_code: target,
      model,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Sarvam Translate error:", res.status, errText.slice(0, 300));
    throw new Error(`Translation failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    translated_text?: string;
    source_language_code?: string;
  };

  if (!data.translated_text) {
    throw new Error("Translation returned empty text.");
  }

  return {
    translatedText: data.translated_text,
    sourceLanguageCode: data.source_language_code ?? source,
    targetLanguageCode: target,
    model,
    durationMs: Date.now() - t0,
  };
}

export type PrismAnalysis = {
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

const PRISM_SHELF_LABELS: Record<string, string> = {
  nature: "Nature & the living world",
  creativity: "Making & creative craft",
  time_mind: "Time, focus & philosophy",
  noticing: "Everyday curiosity & noticing",
};

const PRISM_TONE_LEVELS = [
  "Practical & step-by-step",
  "Balanced & approachable",
  "Reflective & unhurried",
];

export async function analyzeWithPrism(text: string): Promise<PrismAnalysis> {
  const key = getSarvamApiKey();
  const t0 = Date.now();
  const res = await fetch(`${SARVAM_BASE}/v2/systemone`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      model: SARVAM_MODELS.prism,
      state: text.trim().slice(0, 2000),
      questions: {
        shelf: {
          type: "choice",
          instructions: "Which reading curiosity shelf best fits this reader's thought?",
          criteria: {
            nature: "Nature, forests, ecology, plants, living world, science of life",
            creativity: "Art, making, creativity, design, craft, inventing, building",
            time_mind: "Time, attention, stress, habits, philosophy, purpose, slow living",
            noticing: "Everyday curiosity, observation, people, ordinary places, stories",
          },
        },
        tone: {
          type: "score",
          instructions: "How reflective versus practical is this reader's tone?",
          criteria: [
            "Very practical, looking for clear actionable guidance",
            "Balanced between approachable ideas and gentle reflection",
            "Very reflective, drawn to essays, wonder, and open questions",
          ],
        },
        needs_gentle_start: {
          type: "noul",
          instructions: "Does the reader seem hesitant, overwhelmed, or wanting a very gentle easy starting point?",
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Sarvam Prism error:", res.status, errText.slice(0, 300));
    throw new Error(`Sarvam Prism analysis failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    answers?: {
      shelf?: { choice?: string; confidence?: number; probabilities?: Record<string, number> };
      tone?: { score?: number; confidence?: number };
      needs_gentle_start?: { noul?: number };
    };
  };

  const shelfKey = data.answers?.shelf?.choice ?? "noticing";
  const toneScore = data.answers?.tone?.score ?? 1;
  const roundedTone = Math.max(0, Math.min(2, Math.round(toneScore)));

  return {
    shelf: {
      key: shelfKey,
      label: PRISM_SHELF_LABELS[shelfKey] ?? PRISM_SHELF_LABELS.noticing,
      confidence: typeof data.answers?.shelf?.confidence === "number" ? data.answers.shelf.confidence : 0,
      probabilities: data.answers?.shelf?.probabilities ?? {},
    },
    tone: {
      score: toneScore,
      maxScore: 2,
      label: PRISM_TONE_LEVELS[roundedTone],
      confidence: typeof data.answers?.tone?.confidence === "number" ? data.answers.tone.confidence : 0,
    },
    needsGentleStart:
      typeof data.answers?.needs_gentle_start?.noul === "number"
        ? data.answers.needs_gentle_start.noul
        : 0,
    model: SARVAM_MODELS.prism,
    durationMs: Date.now() - t0,
  };
}

export async function dictateWithSarvam(params: {
  audioBuffer: Buffer;
  mimeType: string;
  languageCode?: string;
  referenceText?: string;
  situationText?: string;
}): Promise<{
  text: string;
  transcript: string;
  languageCode: string;
  model: string;
  corrections: unknown[];
  durationMs: number;
}> {
  const key = getSarvamApiKey();
  const ext = params.mimeType.includes("wav")
    ? "wav"
    : params.mimeType.includes("mp4")
      ? "mp4"
      : params.mimeType.includes("ogg")
        ? "ogg"
        : "webm";

  const form = new FormData();
  const bytes = new Uint8Array(params.audioBuffer);
  form.append("file", new Blob([bytes], { type: params.mimeType || "audio/wav" }), `dictation.${ext}`);
  form.append("model", SARVAM_MODELS.dictate);
  const lang = normalizeLanguageCode(params.languageCode);
  if (lang !== "unknown") {
    form.append("language_code", lang);
  }
  const contextPayload: Record<string, string> = {};
  if (params.situationText?.trim()) {
    contextPayload.text = params.situationText.trim().slice(0, 1800);
  }
  if (params.referenceText?.trim()) {
    contextPayload.reference = params.referenceText.trim().slice(0, 12000);
  }
  if (Object.keys(contextPayload).length > 0) {
    form.append("context", JSON.stringify(contextPayload));
  }

  const t0 = Date.now();
  const res = await fetch(`${SARVAM_BASE}/v2/dictate`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Sarvam Dictate error:", res.status, errText.slice(0, 300));
    throw new Error(`Dictation failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    text?: string;
    transcript?: string;
    language_code?: string;
    model?: string;
    corrections?: unknown[];
  };

  return {
    text: (data.text ?? data.transcript ?? "").trim(),
    transcript: (data.transcript ?? "").trim(),
    languageCode: data.language_code ?? lang,
    model: data.model ?? SARVAM_MODELS.dictate,
    corrections: Array.isArray(data.corrections) ? data.corrections : [],
    durationMs: Date.now() - t0,
  };
}

export async function startDocumentParseJob(params: {
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<{ jobId: string; status: string }> {
  const key = getSarvamApiKey();
  const form = new FormData();
  const bytes = new Uint8Array(params.fileBuffer);
  form.append(
    "file",
    new Blob([bytes], { type: params.mimeType || "application/pdf" }),
    params.fileName || "reading-note.pdf",
  );

  const res = await fetch(`${SARVAM_BASE}/doc-ai/v1/job/parse`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Document AI submit error:", res.status, errText.slice(0, 300));
    throw new Error(`Document AI upload failed (${res.status}).`);
  }

  const data = (await res.json()) as { job_id?: string; status?: string };
  if (!data.job_id) {
    throw new Error("Document AI did not return a job ID.");
  }
  return { jobId: data.job_id, status: data.status ?? "pending" };
}

export async function getDocumentParseJob(jobId: string): Promise<{
  jobId: string;
  status: string;
  extractedText: string;
  pagesProcessed: number;
  error?: string;
}> {
  const key = getSarvamApiKey();
  const statusRes = await fetch(`${SARVAM_BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/status`, {
    headers: { "api-subscription-key": key },
  });

  if (!statusRes.ok) {
    const errText = await statusRes.text();
    console.error("Document AI status error:", statusRes.status, errText.slice(0, 300));
    throw new Error(`Could not check Document AI job (${statusRes.status}).`);
  }

  const statusData = (await statusRes.json()) as {
    status?: string;
    usage?: { pages_processed?: number };
    error?: string;
  };
  const status = statusData.status ?? "pending";
  const pagesProcessed = statusData.usage?.pages_processed ?? 0;

  if (status !== "completed") {
    return {
      jobId,
      status,
      extractedText: "",
      pagesProcessed,
      error: status === "failed" ? statusData.error || "Document parsing failed." : undefined,
    };
  }

  const resultsRes = await fetch(`${SARVAM_BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/results`, {
    headers: { "api-subscription-key": key },
  });

  if (!resultsRes.ok) {
    const errText = await resultsRes.text();
    console.error("Document AI results error:", resultsRes.status, errText.slice(0, 300));
    throw new Error(`Could not fetch Document AI results (${resultsRes.status}).`);
  }

  const resultsData = (await resultsRes.json()) as {
    documents?: {
      pages?: {
        page_num?: number;
        blocks?: { text?: string; reading_order?: number }[];
      }[];
    }[];
  };

  const chunks: string[] = [];
  for (const doc of resultsData.documents ?? []) {
    for (const page of doc.pages ?? []) {
      const sortedBlocks = [...(page.blocks ?? [])].sort(
        (a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0),
      );
      for (const block of sortedBlocks) {
        if (block.text?.trim()) chunks.push(block.text.trim());
      }
    }
  }

  return {
    jobId,
    status: "completed",
    extractedText: chunks.join("\n\n").trim(),
    pagesProcessed,
  };
}

export async function detectLanguageWithSarvam(text: string): Promise<{
  languageCode: string;
  scriptCode: string | null;
  durationMs: number;
}> {
  const key = getSarvamApiKey();
  const t0 = Date.now();
  const res = await fetch(`${SARVAM_BASE}/text-lid`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({ input: text.trim().slice(0, 1000) }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Sarvam text-lid error:", res.status, errText.slice(0, 200));
    return { languageCode: "en-IN", scriptCode: null, durationMs: Date.now() - t0 };
  }

  const data = (await res.json()) as { language_code?: string; script_code?: string };
  return {
    languageCode: data.language_code ?? "en-IN",
    scriptCode: data.script_code ?? null,
    durationMs: Date.now() - t0,
  };
}

export async function transliterateWithSarvam(params: {
  text: string;
  sourceLanguageCode?: string;
  targetLanguageCode: string;
}): Promise<{
  transliteratedText: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  durationMs: number;
}> {
  const key = getSarvamApiKey();
  const target = normalizeLanguageCode(params.targetLanguageCode);
  if (target === "unknown") {
    throw new Error("Please select a target language to transliterate into.");
  }
  const sourceInput = normalizeLanguageCode(params.sourceLanguageCode);
  const source = sourceInput === "unknown" ? "en-IN" : sourceInput;

  const t0 = Date.now();
  const res = await fetch(`${SARVAM_BASE}/transliterate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      input: params.text.trim().slice(0, 1000),
      source_language_code: source,
      target_language_code: target,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Sarvam transliterate error:", res.status, errText.slice(0, 300));
    throw new Error(`Transliteration failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    transliterated_text?: string;
    source_language_code?: string;
  };
  if (!data.transliterated_text) {
    throw new Error("Transliteration returned empty text.");
  }
  return {
    transliteratedText: data.transliterated_text,
    sourceLanguageCode: data.source_language_code ?? source,
    targetLanguageCode: target,
    durationMs: Date.now() - t0,
  };
}

function extractJsonObject<T>(raw: string): T | null {
  const cleaned = raw.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      return null;
    }
  }
}

export type GeneratedPortrait = {
  title: string;
  note: string;
  interestTags: string[];
  readingStyle: string;
  firstStep: string;
  searchQueries: string[];
  languageCode: string;
  durationMs: number;
};

export async function generatePortraitWithSarvam(params: {
  answers: { question: string; answer: string }[];
  preferredLanguage?: string;
}): Promise<GeneratedPortrait> {
  const key = getSarvamApiKey();
  const t0 = Date.now();
  const combined = params.answers.map((a) => a.answer).join(" ").trim();
  const detected =
    params.preferredLanguage && normalizeLanguageCode(params.preferredLanguage) !== "unknown"
      ? { languageCode: normalizeLanguageCode(params.preferredLanguage) }
      : await detectLanguageWithSarvam(combined || "curious reader");

  const answerText = params.answers
    .map((a, i) => `${i + 1}. ${a.question}\n   Reader: ${a.answer}`)
    .join("\n");

  const languageNote =
    detected.languageCode && detected.languageCode !== "en-IN" && LANGUAGE_NAMES[detected.languageCode]
      ? `Write "title", "note", "readingStyle", and "firstStep" naturally in ${LANGUAGE_NAMES[detected.languageCode]}. Keep "interestTags" concise and "searchQueries" in simple English keywords suitable for Open Library book search.`
      : `Write all fields in warm, natural English.`;

  const res = await fetch(`${SARVAM_BASE}/v2/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      model: SARVAM_MODELS.llm,
      reasoning_effort: "low",
      temperature: 0.6,
      max_tokens: 2200,
      messages: [
        {
          role: "system",
          content: [
            "You create an editable, non-judgmental Reading Portrait for Page & Pause from a reader's answers.",
            "Return ONLY a valid JSON object (no markdown fences or commentary) with these exact keys:",
            '- "title": short poetic 2-4 word identity (e.g. "The Living Observer")',
            '- "note": 1-2 warm sentences reflecting what draws this reader in, grounded in their answers',
            '- "interestTags": array of 3-5 short 2-3 word themes',
            '- "readingStyle": 1 short sentence describing how they might enjoy reading',
            '- "firstStep": 1 short sentence suggesting a gentle, low-pressure way to begin',
            '- "searchQueries": array of 2 short Open Library book search keyword phrases (2-4 words each, e.g. "forest ecology essays", "creative process habits")',
            languageNote,
          ].join("\n"),
        },
        { role: "user", content: answerText || "I am curious and looking for a gentle place to start reading." },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Sarvam portrait error:", res.status, errText.slice(0, 300));
    throw new Error(`Could not generate reading portrait (${res.status}).`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const raw = data.choices?.[0]?.message?.content ?? "";
  const parsed = extractJsonObject<Partial<GeneratedPortrait>>(raw);
  if (!parsed || !parsed.title || !parsed.note) {
    throw new Error("Sarvam 105B returned an unreadable portrait format.");
  }

  return {
    title: String(parsed.title).trim().slice(0, 60),
    note: String(parsed.note).trim().slice(0, 320),
    interestTags: Array.isArray(parsed.interestTags) && parsed.interestTags.length
      ? parsed.interestTags.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
      : ["Everyday curiosity", "Thoughtful stories"],
    readingStyle: String(parsed.readingStyle || "Start with approachable chapters and leave room to pause.").trim(),
    firstStep: String(parsed.firstStep || "Try a few quiet pages at a time, with no pace to chase.").trim(),
    searchQueries: Array.isArray(parsed.searchQueries) && parsed.searchQueries.length
      ? parsed.searchQueries.map((q) => String(q).trim()).filter(Boolean).slice(0, 2)
      : ["curiosity essays non fiction"],
    languageCode: detected.languageCode,
    durationMs: Date.now() - t0,
  };
}

export type RecallQuizResult = {
  questions: { prompt: string; hint: string }[];
  realLifePrompt: string;
  model: string;
  durationMs: number;
};

export async function generateRecallWithTokenFactory(params: {
  reflectionText: string;
  bookTitle?: string;
  model?: string;
}): Promise<RecallQuizResult> {
  const key = getSarvamApiKey();
  const chosenModel = TOKEN_FACTORY_MODELS.includes(
    params.model as (typeof TOKEN_FACTORY_MODELS)[number],
  )
    ? (params.model as string)
    : SARVAM_MODELS.tokenFactory;

  const t0 = Date.now();
  const res = await fetch(`${SARVAM_BASE}/v2/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      model: chosenModel,
      temperature: 0.5,
      max_tokens: 900,
      messages: [
        {
          role: "system",
          content: [
            "You help a reader remember what stayed with them using gentle active recall.",
            "Ground every question strictly in the reader's own reflection note — never invent book quotes or facts not supported by their note.",
            "Return ONLY a valid JSON object (no markdown) with exact keys:",
            '- "questions": array of 2 objects, each with "prompt" (a thoughtful recall question in the same language as the note) and "hint" (a concise 1-sentence cue grounded in the note)',
            '- "realLifePrompt": 1 short gentle sentence inviting the reader to notice or try the idea in everyday life',
          ].join("\n"),
        },
        {
          role: "user",
          content: `${params.bookTitle ? `Book: ${params.bookTitle}\n` : ""}Reader's reflection:\n${params.reflectionText.trim().slice(0, 1600)}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Token Factory recall error:", chosenModel, res.status, errText.slice(0, 300));
    throw new Error(`Recall generation failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
    model?: string;
  };
  const raw = data.choices?.[0]?.message?.content ?? "";
  const parsed = extractJsonObject<{
    questions?: { prompt?: string; hint?: string }[];
    realLifePrompt?: string;
  }>(raw);

  const questions = Array.isArray(parsed?.questions)
    ? parsed!.questions
        .filter((q) => q?.prompt?.trim())
        .slice(0, 3)
        .map((q) => ({
          prompt: String(q.prompt).trim(),
          hint: String(q.hint || "Revisit the main thread in your own words.").trim(),
        }))
    : [];

  if (!questions.length) {
    throw new Error("Could not generate recall questions from that note.");
  }

  return {
    questions,
    realLifePrompt: String(
      parsed?.realLifePrompt || "Where might you notice this idea in your own day today?",
    ).trim(),
    model: data.model ?? chosenModel,
    durationMs: Date.now() - t0,
  };
}
