const SARVAM_BASE = "https://api.sarvam.ai";

export const SARVAM_MODELS = {
  stt: "saaras:v4",
  llm: "sarvam-105b",
  tts: "bulbul:v3",
} as const;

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
  mode?: "discovery" | "audition" | "reflection" | "general";
  question?: string;
  answers?: { question: string; answer: string }[];
  interestTags?: string[];
  bookTitle?: string;
  bookAuthor?: string;
  catalogSummary?: string;
};

function buildSystemPrompt(languageCode: string, context?: ReadingContext): string {
  const languageInstruction =
    languageCode && languageCode !== "unknown" && LANGUAGE_NAMES[languageCode]
      ? `Reply warmly and naturally in ${LANGUAGE_NAMES[languageCode]}. Do not switch back to English unless the user wrote mostly in English.`
      : "Reply naturally in the exact same language the user used.";

  const mode = context?.mode ?? "general";
  const parts: string[] = [
    "You are Page & Pause, a calm, thoughtful reading companion inspired by an independent bookstore.",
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
      max_tokens: 1200,
      messages: [
        { role: "system", content: buildSystemPrompt(params.languageCode, params.context) },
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
