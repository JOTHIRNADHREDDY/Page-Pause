import {
  extractJsonObject,
  normalizeExperience,
  sanitizeStringArray,
  type ReadingDNA,
} from "./_readingSchema.js";
import { SARVAM_MODELS, getSarvamApiKey } from "./_sarvam.js";

export async function handleFeedback(request: Request): Promise<Response> {
  let body: {
    book?: { title?: string; author?: string; form?: string; complexity?: string };
    reaction?: string;
    topicFit?: string;
    styleFit?: string;
    difficultyFit?: string;
    note?: string;
    currentDNA?: Partial<ReadingDNA>;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.book?.title?.trim()) {
    return Response.json({ ok: false, error: "Book details are required." }, { status: 400 });
  }

  const reaction = String(body.reaction ?? "").trim();
  const note = String(body.note ?? "").trim();
  if (!reaction && !note && !body.topicFit && !body.styleFit && !body.difficultyFit) {
    return Response.json({ ok: false, error: "Share a reaction or note first." }, { status: 400 });
  }

  const t0 = Date.now();
  try {
    const key = getSarvamApiKey();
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
        temperature: 0.4,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content: [
              "You interpret a reader's Book Audition feedback for Page & Pause and propose gentle, optional updates to their editable Reading DNA.",
              "Rejection is useful discovery, never failure.",
              "Return ONLY a valid JSON object (no markdown) with exact keys:",
              '- "summary": 1-2 warm sentences explaining what this reaction teaches us',
              '- "proposedChanges": {',
              '    "addInterests": array of 0-2 short phrases to add (only if reader genuinely liked topic),',
              '    "removeInterests": array of 0-2 phrases to drop (only if clearly mismatched),',
              '    "preferredStyle": short updated style phrase or null,',
              '    "readingExperience": "beginner" | "casual" | "regular" | "experienced" | null,',
              '    "addBarriers": array of 0-2 short barriers discovered (e.g. "dense prose", "abstract theory"),',
              '    "tonePreference": short tone phrase or null',
              "  }",
            ].join("\n"),
          },
          {
            role: "user",
            content: JSON.stringify({
              book: body.book,
              reaction,
              topicFit: body.topicFit ?? "",
              styleFit: body.styleFit ?? "",
              difficultyFit: body.difficultyFit ?? "",
              note,
              currentDNA: {
                interests: body.currentDNA?.interests ?? [],
                preferredStyle: body.currentDNA?.preferredStyle ?? "",
                readingExperience: body.currentDNA?.readingExperience ?? "casual",
                readingBarriers: body.currentDNA?.readingBarriers ?? [],
                tonePreference: body.currentDNA?.tonePreference ?? "",
              },
            }),
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Feedback model returned ${res.status}.`);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string | null } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? "";
    const parsed = extractJsonObject<{
      summary?: string;
      proposedChanges?: Record<string, unknown>;
    }>(raw);

    const pc = parsed?.proposedChanges ?? {};
    const repairedFields: string[] = [];
    if (!parsed?.summary) repairedFields.push("summary");

    return Response.json({
      ok: true,
      summary:
        String(parsed?.summary ?? "").trim().slice(0, 300) ||
        "Your reaction helps sharpen what kind of reading feels right for you.",
      proposedChanges: {
        addInterests: sanitizeStringArray(pc.addInterests, 2, 36),
        removeInterests: sanitizeStringArray(pc.removeInterests, 2, 36),
        preferredStyle: typeof pc.preferredStyle === "string" && pc.preferredStyle.trim() ? pc.preferredStyle.trim().slice(0, 50) : null,
        readingExperience: pc.readingExperience ? normalizeExperience(pc.readingExperience) : null,
        addBarriers: sanitizeStringArray(pc.addBarriers, 2, 42),
        tonePreference: typeof pc.tonePreference === "string" && pc.tonePreference.trim() ? pc.tonePreference.trim().slice(0, 50) : null,
      },
      validation: {
        valid: repairedFields.length === 0,
        repairedFields,
      },
      model: SARVAM_MODELS.llm,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Feedback analysis unavailable.";
    console.error("Audition feedback fallback:", message);

    const tooDifficult = reaction.toLowerCase().includes("difficult") || body.difficultyFit === "too_hard";
    const styleMismatch = reaction.toLowerCase().includes("not the style") || body.styleFit === "mismatch";
    return Response.json({
      ok: true,
      fallback: true,
      warning: message,
      summary: "We saved your reaction locally and prepared a simple preference suggestion based on your selection.",
      proposedChanges: {
        addInterests: [],
        removeInterests: [],
        preferredStyle: styleMismatch ? "direct, story-led chapters" : null,
        readingExperience: tooDifficult ? "beginner" : null,
        addBarriers: tooDifficult ? ["dense or difficult prose"] : styleMismatch ? ["writing style mismatch"] : [],
        tonePreference: null,
      },
      validation: { valid: false, repairedFields: ["upstream_fallback"] },
      model: "local-fallback",
      durationMs: Date.now() - t0,
    });
  }
}
