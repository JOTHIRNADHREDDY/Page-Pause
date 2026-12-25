import { generatePortraitWithSarvam } from "../_sarvam.js";

export async function POST(request: Request): Promise<Response> {
  let body: {
    answers?: { question: string; answer: string }[];
    preferredLanguage?: string;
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

  try {
    const portrait = await generatePortraitWithSarvam({
      answers,
      preferredLanguage: body.preferredLanguage,
    });
    return Response.json({ ok: true, ...portrait });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate reading portrait.";
    console.error("Sarvam portrait route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
