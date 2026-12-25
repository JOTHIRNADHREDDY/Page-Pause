import {
  detectLanguageWithSarvam,
  translateWithSarvam,
  transliterateWithSarvam,
} from "../_sarvam.js";

type TranslateRequest = {
  text?: string;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  preferFormal?: boolean;
  mode?: "translate" | "transliterate" | "detect";
};

export async function POST(request: Request): Promise<Response> {
  let body: TranslateRequest;
  try {
    body = (await request.json()) as TranslateRequest;
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.text?.trim()) {
    return Response.json({ ok: false, error: "Provide text to process." }, { status: 400 });
  }

  try {
    if (body.mode === "detect") {
      const detected = await detectLanguageWithSarvam(body.text);
      return Response.json({ ok: true, mode: "detect", ...detected });
    }

    if (!body.targetLanguageCode?.trim()) {
      return Response.json({ ok: false, error: "Provide targetLanguageCode." }, { status: 400 });
    }

    if (body.mode === "transliterate") {
      const result = await transliterateWithSarvam({
        text: body.text,
        sourceLanguageCode: body.sourceLanguageCode,
        targetLanguageCode: body.targetLanguageCode,
      });
      return Response.json({ ok: true, mode: "transliterate", ...result });
    }

    const result = await translateWithSarvam({
      text: body.text,
      sourceLanguageCode: body.sourceLanguageCode,
      targetLanguageCode: body.targetLanguageCode,
      preferFormal: body.preferFormal,
    });
    return Response.json({ ok: true, mode: "translate", ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Language processing failed.";
    console.error("Sarvam translate route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
