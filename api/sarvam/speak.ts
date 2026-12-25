import { normalizeLanguageCode, synthesizeWithBulbul } from "../_sarvam.js";

export async function POST(request: Request): Promise<Response> {
  let body: { text?: string; languageCode?: string; speaker?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.text?.trim()) {
    return Response.json({ ok: false, error: "Provide text to speak." }, { status: 400 });
  }

  try {
    const lang = normalizeLanguageCode(body.languageCode);
    const result = await synthesizeWithBulbul({
      text: body.text,
      languageCode: lang === "unknown" ? "en-IN" : lang,
      speaker: body.speaker,
    });
    return Response.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Speech synthesis failed.";
    console.error("Sarvam speak route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
