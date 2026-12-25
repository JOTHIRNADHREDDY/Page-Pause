import { getSarvamApiKey, normalizeLanguageCode } from "../_sarvam.js";

const SARVAM_BASE = "https://api.sarvam.ai";
const MAX_AUDIO_BASE64_LENGTH = 4_200_000;

export async function GET(): Promise<Response> {
  try {
    const key = getSarvamApiKey();
    const res = await fetch(`${SARVAM_BASE}/voices`, {
      headers: { "api-subscription-key": key },
    });
    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { ok: false, error: `Could not list voices (${res.status}): ${errText.slice(0, 200)}` },
        { status: res.status },
      );
    }
    const data = await res.json();
    return Response.json({ ok: true, ...data }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Voices unavailable." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  let body: {
    action?: "create" | "clone";
    name?: string;
    languageCode?: string;
    audioBase64?: string;
    audioMimeType?: string;
    voiceId?: string;
    text?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  try {
    const key = getSarvamApiKey();

    if (body.action === "clone") {
      if (!body.text?.trim()) {
        return Response.json({ ok: false, error: "Provide text to speak." }, { status: 400 });
      }
      if (!body.voiceId?.trim()) {
        return Response.json({ ok: false, error: "Provide voiceId for cloning." }, { status: 400 });
      }
      const lang = normalizeLanguageCode(body.languageCode);
      const t0 = Date.now();
      const res = await fetch(`${SARVAM_BASE}/voices/clone`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": key,
        },
        body: JSON.stringify({
          voice_id: body.voiceId.trim(),
          text: body.text.trim().slice(0, 1500),
          language_code: lang === "unknown" ? "en-IN" : lang,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return Response.json(
          { ok: false, error: `Voice clone synthesis failed (${res.status}): ${errText.slice(0, 200)}` },
          { status: res.status },
        );
      }
      const data = (await res.json()) as { audio?: string; audios?: string[] };
      const audioBase64 = data.audio ?? data.audios?.[0];
      if (!audioBase64) {
        return Response.json({ ok: false, error: "Voice clone returned no audio." }, { status: 500 });
      }
      return Response.json({
        ok: true,
        audioBase64,
        audioMimeType: "audio/wav",
        durationMs: Date.now() - t0,
      });
    }

    // Default: create a saved voice (requires explicit user consent in UI)
    if (!body.audioBase64?.trim()) {
      return Response.json({ ok: false, error: "Provide a 10–15 second audio sample." }, { status: 400 });
    }
    if (body.audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
      return Response.json({ ok: false, error: "Audio sample is too large (keep under ~20s)." }, { status: 413 });
    }
    const cleanBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/, "").trim();
    const audioBuffer = Buffer.from(cleanBase64, "base64");
    const mimeType = body.audioMimeType || "audio/wav";
    const ext = mimeType.includes("wav") ? "wav" : mimeType.includes("mp4") ? "mp4" : "webm";

    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audioBuffer)], { type: mimeType }), `sample.${ext}`);
    form.append("name", (body.name || "Reader Voice").trim().slice(0, 48));
    const lang = normalizeLanguageCode(body.languageCode);
    form.append("language_code", lang === "unknown" ? "en-IN" : lang);

    const res = await fetch(`${SARVAM_BASE}/voices/create`, {
      method: "POST",
      headers: { "api-subscription-key": key },
      body: form,
    });
    if (!res.ok) {
      const errText = await res.text();
      return Response.json(
        { ok: false, error: `Could not create voice (${res.status}): ${errText.slice(0, 220)}` },
        { status: res.status },
      );
    }
    const data = await res.json();
    return Response.json({ ok: true, ...data });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Voice studio request failed." },
      { status: 500 },
    );
  }
}
