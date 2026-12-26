import { handleDiscovery } from "../_discoveryHandler.js";
import { handleFeedback } from "../_feedbackHandler.js";
import {
  extractJsonObject,
  validateReadingDNA,
  type ReadingDNA,
} from "../_readingSchema.js";
import {
  SARVAM_MODELS,
  detectLanguageWithSarvam,
  getSarvamApiKey,
  normalizeLanguageCode,
} from "../_sarvam.js";

const LANGUAGE_LABELS: Record<string, string> = {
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

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url, "http://localhost");
  const action = url.searchParams.get("action");
  if (action === "discovery" || url.pathname.endsWith("/discovery")) {
    return handleDiscovery(request);
  }
  if (action === "feedback" || url.pathname.endsWith("/feedback")) {
    return handleFeedback(request);
  }

  let body: {
    answers?: { question: string; answer: string }[];
    preferredLanguage?: string;
    extractedPreferences?: Partial<ReadingDNA>;
    previousVersion?: number;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  const answers = Array.isArray(body.answers)
    ? body.answers.filter((a) => a && typeof a.answer === "string" && a.answer.trim())
    : [];

  if (!answers.length) {
    return Response.json(
      { ok: false, error: "Provide at least one discovery answer." },
      { status: 400 },
    );
  }

  const t0 = Date.now();
  const combined = answers.map((a) => a.answer).join(" ").trim();
  const preferredLangInput = normalizeLanguageCode(body.preferredLanguage);
  const detected =
    preferredLangInput !== "unknown"
      ? { languageCode: preferredLangInput }
      : await detectLanguageWithSarvam(combined || "curious reader");

  const nextVersion = Math.max(1, (Number(body.previousVersion) || 0) + 1);

  try {
    const key = getSarvamApiKey();
    const answerText = answers
      .map((a, i) => `${i + 1}. ${a.question}\n   Reader: ${a.answer}`)
      .join("\n");

    const langHint =
      detected.languageCode !== "en-IN" && LANGUAGE_LABELS[detected.languageCode]
        ? `Write "readingIdentity", "note", "readingStyle", and "firstStep" naturally in ${LANGUAGE_LABELS[detected.languageCode]}. Keep "interests", "motivations", "readingBarriers", and "searchQueries" concise in simple English for book search.`
        : "Write all fields in warm, natural English.";

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify({
        model: SARVAM_MODELS.llm,
        reasoning_effort: "none",
        response_format: { type: "json_object" },
        temperature: 0.5,
        max_tokens: 1200,
        messages: [
          {
            role: "system",
            content: [
              "You build an editable Reading DNA profile for Page & Pause from a reader's answers.",
              "Reading DNA is a warm preference sketch, never a psychological label.",
              "Return ONLY a valid JSON object (no markdown fences) with exact keys:",
              '- "readingIdentity": poetic 2-4 word identity (e.g. "The Curious Builder")',
              '- "note": 1-2 warm sentences reflecting what draws this reader in',
              '- "interests": array of 3-5 short 2-3 word themes',
              '- "motivations": array of 1-3 short goals/reasons to read',
              '- "preferredStyle": short phrase (e.g. "practical storytelling", "lyrical essays")',
              '- "readingExperience": one of "beginner", "casual", "regular", "experienced"',
              '- "dailyReadingMinutes": integer between 5 and 60',
              '- "readingBarriers": array of 0-3 short friction points mentioned',
              '- "tonePreference": short phrase (e.g. "calm and reflective", "light and playful")',
              '- "readingStyle": 1 short sentence describing how they might enjoy reading',
              '- "firstStep": 1 short sentence suggesting a gentle low-pressure start',
              '- "searchQueries": array of 2 focused 2-word book search queries (e.g. "forest ecology", "creative process")',
              langHint,
            ].join("\n"),
          },
          {
            role: "user",
            content: `${answerText}\n\nPrior extracted hints: ${JSON.stringify(body.extractedPreferences ?? {})}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Sarvam 105B returned ${res.status}.`);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string | null } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? "";
    const parsed = extractJsonObject<Record<string, unknown>>(raw) ?? {};

    const { dna, valid, repairedFields } = validateReadingDNA(
      {
        ...parsed,
        preferredLanguage: detected.languageCode,
        version: nextVersion,
      },
      body.extractedPreferences,
    );

    return Response.json({
      ok: true,
      readingDNA: dna,
      validation: { valid, repairedFields },
      // Backwards-compatible aliases
      title: dna.readingIdentity,
      note: dna.note,
      interestTags: dna.interests,
      readingStyle: dna.readingStyle,
      firstStep: dna.firstStep,
      searchQueries: dna.searchQueries,
      languageCode: dna.preferredLanguage,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate reading portrait.";
    console.error("Sarvam portrait route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
