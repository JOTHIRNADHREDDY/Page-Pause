import {
  extractJsonObject,
  normalizeExperience,
  sanitizeStringArray,
  type ReadingExperience,
} from "./_readingSchema.js";
import {
  SARVAM_MODELS,
  detectLanguageWithSarvam,
  getSarvamApiKey,
  normalizeLanguageCode,
} from "./_sarvam.js";

type TurnItem = { question: string; answer: string };

type EvidenceExtract = {
  category: "curiosity" | "motivation" | "style" | "barrier" | "emotion" | "aspiration";
  value: string;
  quote: string;
  status: "confirmed" | "uncertain";
};

type ExtractedPreferences = {
  interests: string[];
  motivations: string[];
  emotions: string[];
  aspirations: string[];
  preferredStyle: string;
  readingExperience: ReadingExperience | null;
  dailyReadingMinutes: number | null;
  readingBarriers: string[];
  tonePreference: string;
  evidenceItems: EvidenceExtract[];
};

const ALL_DIMENSIONS = [
  "interests",
  "motivations",
  "preferredStyle",
  "readingBarriers",
  "dailyReadingMinutes",
] as const;

const FALLBACK_QUESTIONS: Record<(typeof ALL_DIMENSIONS)[number], string> = {
  interests:
    "Forget books for a moment. What is something about the world that you genuinely want to understand?",
  motivations: "What makes that curiosity feel meaningful to you right now?",
  preferredStyle: "When you meet a new idea, what helps it stay with you — a story, clear examples, or a quiet reflection?",
  readingBarriers: "What can sometimes make reading feel harder to begin or return to?",
  dailyReadingMinutes: "What amount of quiet reading time could feel kind to you on an ordinary day?",
};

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

function mergePreferences(
  prev: Partial<ExtractedPreferences> | undefined,
  next: Partial<ExtractedPreferences>,
): ExtractedPreferences {
  const uniq = (a: string[] = [], b: string[] = [], max = 6) =>
    sanitizeStringArray([...a, ...b], max, 42);

  const seenEvidence = new Set<string>();
  const mergedEvidence: EvidenceExtract[] = [];
  for (const item of [...(prev?.evidenceItems ?? []), ...(next.evidenceItems ?? [])]) {
    if (!item?.value?.trim()) continue;
    const k = `${item.category}:${item.value.trim().toLowerCase()}`;
    if (seenEvidence.has(k)) continue;
    seenEvidence.add(k);
    mergedEvidence.push({
      category: item.category,
      value: item.value.trim().slice(0, 48),
      quote: (item.quote || "").trim().slice(0, 140),
      status: item.status === "confirmed" ? "confirmed" : "uncertain",
    });
    if (mergedEvidence.length >= 12) break;
  }

  return {
    interests: uniq(prev?.interests, next.interests, 6),
    motivations: uniq(prev?.motivations, next.motivations, 4),
    emotions: uniq(prev?.emotions, next.emotions, 4),
    aspirations: uniq(prev?.aspirations, next.aspirations, 4),
    preferredStyle: next.preferredStyle || prev?.preferredStyle || "",
    readingExperience: next.readingExperience ?? prev?.readingExperience ?? null,
    dailyReadingMinutes: next.dailyReadingMinutes ?? prev?.dailyReadingMinutes ?? null,
    readingBarriers: uniq(prev?.readingBarriers, next.readingBarriers, 4),
    tonePreference: next.tonePreference || prev?.tonePreference || "",
    evidenceItems: mergedEvidence,
  };
}

function getMissingDimensions(prefs: ExtractedPreferences): (typeof ALL_DIMENSIONS)[number][] {
  const missing: (typeof ALL_DIMENSIONS)[number][] = [];
  if (!prefs.interests.length) missing.push("interests");
  if (!prefs.motivations.length) missing.push("motivations");
  if (!prefs.preferredStyle) missing.push("preferredStyle");
  if (!prefs.readingBarriers.length) missing.push("readingBarriers");
  if (!prefs.dailyReadingMinutes) missing.push("dailyReadingMinutes");
  return missing;
}

function pickFallbackQuestion(
  missing: (typeof ALL_DIMENSIONS)[number][],
  history: TurnItem[],
): string {
  const asked = new Set(history.map((h) => h.question.trim().toLowerCase()));
  const candidates = [...missing, ...ALL_DIMENSIONS];
  for (const dim of candidates) {
    const q = FALLBACK_QUESTIONS[dim];
    if (!asked.has(q.trim().toLowerCase())) return q;
  }
  return "What kind of story, idea, or mood would feel most inviting to pick up tonight?";
}

export async function handleDiscovery(request: Request): Promise<Response> {
  let body: {
    history?: TurnItem[];
    currentQuestion?: string;
    answer?: string;
    languageCode?: string;
    currentPreferences?: Partial<ExtractedPreferences>;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  const answer = String(body.answer ?? "").trim().slice(0, 800);
  if (!answer) {
    return Response.json({ ok: false, error: "Provide an answer to continue discovery." }, { status: 400 });
  }

  const history: TurnItem[] = Array.isArray(body.history)
    ? body.history
        .filter((h) => h && typeof h.question === "string" && typeof h.answer === "string")
        .slice(-8)
    : [];

  const currentQuestion = String(body.currentQuestion ?? FALLBACK_QUESTIONS.interests).trim().slice(0, 300);
  const fullHistory: TurnItem[] = [...history, { question: currentQuestion, answer }];

  const t0 = Date.now();
  let languageCode = normalizeLanguageCode(body.languageCode);
  if (languageCode === "unknown") {
    const detected = await detectLanguageWithSarvam(answer);
    languageCode = detected.languageCode || "en-IN";
  }

  const turnCount = fullHistory.length;
  const maxTurns = 5;

  try {
    const key = getSarvamApiKey();
    const transcript = fullHistory
      .map((item, idx) => `Turn ${idx + 1}\nQ: ${item.question}\nA: ${item.answer}`)
      .join("\n\n");

    const prevPrefsJson = JSON.stringify(body.currentPreferences ?? {});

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
        temperature: 0.45,
        max_tokens: 1000,
        messages: [
          {
            role: "system",
            content: [
              "You are Page & Pause's adaptive reading discovery engine.",
              "Given the full conversation history and previously extracted preferences, extract updated reader preferences and ask ONE warm, specific follow-up question targeting a missing dimension (never repeat an already-answered question).",
              "Return ONLY a valid JSON object (no markdown, no commentary) with exact keys:",
              '- "acknowledgement": 1 warm sentence reflecting what the reader just shared (in the reader\'s language)',
              '- "nextQuestion": 1 calm adaptive follow-up question (in the reader\'s language; empty string only if turn >= 5)',
              '- "extracted": {',
              '    "interests": array of 0-4 short English curiosity themes mentioned (e.g. "forest ecology", "creative craft"),',
              '    "motivations": array of 0-3 short themes (e.g. "understand people", "slow down"),',
              '    "emotions": array of 0-2 emotional tones expressed (e.g. "curious", "overwhelmed by jargon"),',
              '    "aspirations": array of 0-2 real-life goals or hopes (e.g. "launch a prototype", "sleep calmer"),',
              '    "preferredStyle": short phrase or "" (e.g. "storytelling", "short essays", "practical guides"),',
              '    "readingExperience": one of "beginner", "casual", "regular", "experienced", or null,',
              '    "dailyReadingMinutes": integer 5-120 or null,',
              '    "readingBarriers": array of 0-3 short phrases (e.g. "dense writing", "finding quiet time"),',
              '    "tonePreference": short phrase or "" (e.g. "calm and reflective", "playful and light"),',
              '    "evidenceItems": array of 0-4 objects { "category": "curiosity"|"motivation"|"style"|"barrier"|"emotion"|"aspiration", "value": short phrase, "quote": brief exact fragment from the reader\'s answer, "status": "confirmed"|"uncertain" }',
              "  }",
              `CRITICAL LANGUAGE RULE: Write "acknowledgement" and "nextQuestion" STRICTLY in ${LANGUAGE_NAMES[languageCode] ?? "English"} (${languageCode}). Do NOT switch to Hindi or any other language/script.`,
              `This is turn ${turnCount} of ${maxTurns}.`,
            ].join("\n"),
          },
          {
            role: "user",
            content: `Previously extracted:\n${prevPrefsJson}\n\nConversation:\n${transcript}`,
          },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Adaptive discovery error:", res.status, errText.slice(0, 300));
      throw new Error(`Discovery model returned ${res.status}.`);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string | null } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? "";
    const parsed = extractJsonObject<{
      acknowledgement?: string;
      nextQuestion?: string;
      extracted?: Record<string, unknown>;
    }>(raw);

    const repairedFields: string[] = [];
    if (!parsed) {
      repairedFields.push("json_parse");
    }

    const ext = parsed?.extracted ?? {};
    const minutesVal = Number(ext.dailyReadingMinutes);
    const validCats = new Set(["curiosity", "motivation", "style", "barrier", "emotion", "aspiration"]);
    const rawEvidence = Array.isArray(ext.evidenceItems) ? ext.evidenceItems : [];
    const parsedEvidence: EvidenceExtract[] = rawEvidence
      .map((item) => {
        const obj = (item ?? {}) as Record<string, unknown>;
        const cat = String(obj.category ?? "").toLowerCase();
        const value = String(obj.value ?? "").trim().slice(0, 48);
        if (!validCats.has(cat) || !value) return null;
        return {
          category: cat as EvidenceExtract["category"],
          value,
          quote: String(obj.quote ?? answer).trim().slice(0, 140),
          status: obj.status === "confirmed" ? "confirmed" : "uncertain",
        };
      })
      .filter((x): x is EvidenceExtract => Boolean(x));

    const parsedNext: Partial<ExtractedPreferences> = {
      interests: sanitizeStringArray(ext.interests, 5, 36),
      motivations: sanitizeStringArray(ext.motivations, 3, 42),
      emotions: sanitizeStringArray(ext.emotions, 3, 36),
      aspirations: sanitizeStringArray(ext.aspirations, 3, 42),
      preferredStyle: typeof ext.preferredStyle === "string" ? ext.preferredStyle.trim().slice(0, 50) : "",
      readingExperience: ext.readingExperience ? normalizeExperience(ext.readingExperience) : null,
      dailyReadingMinutes:
        Number.isFinite(minutesVal) && minutesVal >= 5 && minutesVal <= 120
          ? Math.round(minutesVal)
          : null,
      readingBarriers: sanitizeStringArray(ext.readingBarriers, 3, 42),
      tonePreference: typeof ext.tonePreference === "string" ? ext.tonePreference.trim().slice(0, 50) : "",
      evidenceItems: parsedEvidence,
    };

    const extractedPreferences = mergePreferences(body.currentPreferences, parsedNext);
    const missingDimensions = getMissingDimensions(extractedPreferences);
    const readyForPortrait = turnCount >= maxTurns || (turnCount >= 3 && missingDimensions.length === 0);

    let acknowledgement = String(parsed?.acknowledgement ?? "").trim().slice(0, 260);
    if (!acknowledgement) {
      repairedFields.push("acknowledgement");
      acknowledgement = "Thank you for sharing that thought — it gives us a gentle direction to follow.";
    }

    let nextQuestion = readyForPortrait
      ? ""
      : String(parsed?.nextQuestion ?? "").trim().slice(0, 260);
    const askedAlready = fullHistory.some(
      (h) => h.question.trim().toLowerCase() === nextQuestion.toLowerCase(),
    );
    if (!readyForPortrait && (!nextQuestion || askedAlready)) {
      repairedFields.push("nextQuestion");
      nextQuestion = pickFallbackQuestion(missingDimensions, fullHistory);
    }

    return Response.json({
      ok: true,
      turn: turnCount,
      maxTurns,
      languageCode,
      acknowledgement,
      nextQuestion,
      extractedPreferences,
      missingDimensions,
      readyForPortrait,
      validation: {
        valid: repairedFields.length === 0,
        repairedFields,
      },
      model: SARVAM_MODELS.llm,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    // Graceful deterministic fallback so the user is never stuck mid-onboarding.
    const message = err instanceof Error ? err.message : "Discovery temporarily unavailable.";
    console.error("Adaptive discovery fallback:", message);
    const merged = mergePreferences(body.currentPreferences, {});
    const missingDimensions = getMissingDimensions(merged);
    const readyForPortrait = turnCount >= maxTurns;
    return Response.json({
      ok: true,
      fallback: true,
      warning: message,
      turn: turnCount,
      maxTurns,
      languageCode,
      acknowledgement: "Saved your thought — let's continue at your pace.",
      nextQuestion: readyForPortrait ? "" : pickFallbackQuestion(missingDimensions, fullHistory),
      extractedPreferences: merged,
      missingDimensions,
      readyForPortrait,
      validation: { valid: false, repairedFields: ["upstream_fallback"] },
      model: "local-fallback",
      durationMs: Date.now() - t0,
    });
  }
}
