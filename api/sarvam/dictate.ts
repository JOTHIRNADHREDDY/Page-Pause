import { dictateWithSarvam } from "../_sarvam.js";

const MAX_AUDIO_BASE64_LENGTH = 4_200_000;

export async function POST(request: Request): Promise<Response> {
  let body: {
    audioBase64?: string;
    audioMimeType?: string;
    languageCode?: string;
    referenceText?: string;
    situationText?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.audioBase64?.trim()) {
    return Response.json({ ok: false, error: "Provide audioBase64 to dictate." }, { status: 400 });
  }
  if (body.audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
    return Response.json(
      { ok: false, error: "Recording is too long. Please keep it under ~25 seconds." },
      { status: 413 },
    );
  }

  try {
    const cleanBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/, "").trim();
    const audioBuffer = Buffer.from(cleanBase64, "base64");
    const result = await dictateWithSarvam({
      audioBuffer,
      mimeType: body.audioMimeType || "audio/wav",
      languageCode: body.languageCode,
      referenceText: body.referenceText,
      situationText: body.situationText,
    });
    return Response.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Dictation failed.";
    console.error("Sarvam dictate route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
