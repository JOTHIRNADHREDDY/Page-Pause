import { translateWithSarvam } from "../_sarvam.js";

type TranslateRequest = {
  text?: string;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  preferFormal?: boolean;
};

export async function POST(request: Request): Promise<Response> {
  let body: TranslateRequest;
  try {
    body = (await request.json()) as TranslateRequest;
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.text?.trim()) {
    return Response.json({ ok: false, error: "Provide text to translate." }, { status: 400 });
  }
  if (!body.targetLanguageCode?.trim()) {
    return Response.json({ ok: false, error: "Provide targetLanguageCode." }, { status: 400 });
  }

  try {
    const result = await translateWithSarvam({
      text: body.text,
      sourceLanguageCode: body.sourceLanguageCode,
      targetLanguageCode: body.targetLanguageCode,
      preferFormal: body.preferFormal,
    });
    return Response.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Translation failed.";
    console.error("Sarvam translate route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
