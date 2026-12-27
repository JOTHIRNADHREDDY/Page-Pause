import { extractJsonObject } from "../_readingSchema.js";
import {
  SARVAM_MODELS,
  generateRecallWithTokenFactory,
  getSarvamApiKey,
} from "../_sarvam.js";

export async function POST(request: Request): Promise<Response> {
  let body: {
    action?: "quiz" | "evidence_check";
    reflectionText?: string;
    firstAttempt?: string;
    bookTitle?: string;
    bookAuthor?: string;
    bookDescription?: string;
    model?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (body.action === "evidence_check") {
    const attempt = (body.firstAttempt ?? body.reflectionText ?? "").trim();
    if (!attempt) {
      return Response.json(
        { ok: false, error: "Explain one idea in your own words first." },
        { status: 400 },
      );
    }

    const t0 = Date.now();
    const hasSourceNote = Boolean(body.reflectionText?.trim());
    const hasMetadata = Boolean(body.bookDescription?.trim());
    const groundedIn = hasSourceNote
      ? hasMetadata
        ? "Your reflection note & verified edition metadata (no full book excerpt)"
        : "Your own reflection note (no full book text available)"
      : hasMetadata
        ? "Verified edition metadata only (unverified beyond summary)"
        : "General reasoning — unverified (no book text supplied)";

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
          temperature: 0.35,
          max_tokens: 900,
          messages: [
            {
              role: "system",
              content: [
                "You run an evidence-based active recall check for Page & Pause.",
                "Compare the reader's OWN first-attempt explanation ONLY against the supplied reflection note and edition metadata.",
                "Never invent book quotes, chapter claims, or hidden text. Explicitly label uncertainty.",
                "Return ONLY valid JSON with exact keys:",
                '- "correct": array of 1-3 short phrases the reader captured accurately',
                '- "missing": array of 1-3 important nuances or details missing from their explanation',
                '- "nuance": 1 warm sentence noting any possible oversimplification or unverified claim',
                '- "followUp": 1 targeted follow-up question to deepen understanding and invite a second attempt',
              ].join("\n"),
            },
            {
              role: "user",
              content: JSON.stringify({
                book: body.bookTitle ? `${body.bookTitle}${body.bookAuthor ? ` by ${body.bookAuthor}` : ""}` : "Unspecified book",
                editionMetadata: (body.bookDescription ?? "").slice(0, 320),
                readerSourceNote: (body.reflectionText ?? "").slice(0, 800),
                readerFirstAttempt: attempt.slice(0, 800),
              }),
            },
          ],
        }),
      });
      if (!res.ok) throw new Error(`Sarvam 105B returned HTTP ${res.status}.`);
      const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
      const parsed = extractJsonObject<{
        correct?: string[];
        missing?: string[];
        nuance?: string;
        followUp?: string;
      }>(data.choices?.[0]?.message?.content ?? "");

      return Response.json({
        ok: true,
        action: "evidence_check",
        correct: Array.isArray(parsed?.correct) && parsed!.correct.length ? parsed!.correct.slice(0, 3) : ["You stated a clear personal takeaway in your own words."],
        missing: Array.isArray(parsed?.missing) ? parsed!.missing.slice(0, 3) : [],
        nuance: parsed?.nuance?.trim() || "Treat this check as a starting prompt — verify specific claims against the book itself.",
        followUp: parsed?.followUp?.trim() || "How would you explain this idea using one concrete example from your own week?",
        groundedIn,
        model: SARVAM_MODELS.llm,
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Evidence check failed.";
      return Response.json({ ok: false, error: message }, { status: 500 });
    }
  }

  if (!body.reflectionText?.trim()) {
    return Response.json(
      { ok: false, error: "Write a reflection note before generating recall questions." },
      { status: 400 },
    );
  }

  try {
    const result = await generateRecallWithTokenFactory({
      reflectionText: body.reflectionText,
      bookTitle: body.bookTitle,
      model: body.model,
    });
    return Response.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Recall generation failed.";
    console.error("Token Factory recall route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
