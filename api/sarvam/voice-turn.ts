import {
  DEFAULT_SPEAKER,
  SARVAM_MODELS,
  generateWithSarvam105B,
  normalizeLanguageCode,
  synthesizeWithBulbul,
  transcribeWithSaaras,
  type ReadingContext,
} from "../_sarvam.js";

type VoiceTurnRequest = {
  audioBase64?: string;
  audioMimeType?: string;
  text?: string;
  languageCode?: string;
  speak?: boolean;
  speaker?: string;
  mode?: ReadingContext["mode"];
  context?: Omit<ReadingContext, "mode">;
};

const MAX_AUDIO_BASE64_LENGTH = 4_200_000; // ~3.1 MB binary, safely under Vercel's 4.5 MB body cap.

export async function POST(request: Request): Promise<Response> {
  let body: VoiceTurnRequest;
  try {
    body = (await request.json()) as VoiceTurnRequest;
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  const hasAudio = typeof body.audioBase64 === "string" && body.audioBase64.trim().length > 0;
  const hasText = typeof body.text === "string" && body.text.trim().length > 0;
  if (!hasAudio && !hasText) {
    return Response.json(
      { ok: false, error: "Provide either audioBase64 or text." },
      { status: 400 },
    );
  }

  if (hasAudio && body.audioBase64!.length > MAX_AUDIO_BASE64_LENGTH) {
    return Response.json(
      { ok: false, error: "Audio recording is too long. Please keep recordings under ~30 seconds." },
      { status: 413 },
    );
  }

  let languageCode = normalizeLanguageCode(body.languageCode);
  let transcript = (body.text ?? "").trim();
  let languageProbability: number | null = null;
  let sttDurationMs = 0;

  try {
    // Stage 1: Saaras Speech -> Text (when audio is sent)
    if (hasAudio) {
      const cleanBase64 = body.audioBase64!.replace(/^data:[^;]+;base64,/, "").trim();
      const audioBuffer = Buffer.from(cleanBase64, "base64");
      const stt = await transcribeWithSaaras({
        audioBuffer,
        mimeType: body.audioMimeType || "audio/wav",
        languageCode,
      });
      transcript = stt.transcript;
      languageCode = stt.languageCode || languageCode;
      languageProbability = stt.languageProbability;
      sttDurationMs = stt.durationMs;

      if (!transcript) {
        return Response.json(
          { ok: false, error: "We couldn't hear any speech in that clip. Please try again." },
          { status: 422 },
        );
      }
    }

    // Stage 2: Sarvam 105B Understand -> Reason -> Personalize
    const llm = await generateWithSarvam105B({
      userText: transcript,
      languageCode,
      context: {
        mode: body.mode ?? "general",
        ...body.context,
      },
    });

    // Stage 3: Bulbul Text -> Natural Speech (optional, non-fatal)
    let audioBase64: string | null = null;
    let audioMimeType: string | null = null;
    let ttsDurationMs = 0;
    let ttsError: string | null = null;
    const speaker = body.speaker?.trim() || DEFAULT_SPEAKER;

    if (body.speak !== false) {
      try {
        const tts = await synthesizeWithBulbul({
          text: llm.replyText,
          languageCode: llm.languageCode,
          speaker,
        });
        audioBase64 = tts.audioBase64;
        audioMimeType = tts.audioMimeType;
        ttsDurationMs = tts.durationMs;
      } catch (err) {
        ttsError = err instanceof Error ? err.message : "Speech synthesis unavailable.";
        console.error("Non-fatal TTS error:", ttsError);
      }
    }

    return Response.json({
      ok: true,
      pipeline: {
        stt: { model: SARVAM_MODELS.stt, ran: hasAudio, durationMs: sttDurationMs },
        llm: { model: SARVAM_MODELS.llm, ran: true, durationMs: llm.durationMs, hasReasoning: llm.hasReasoning },
        tts: { model: SARVAM_MODELS.tts, ran: Boolean(audioBase64), durationMs: ttsDurationMs, error: ttsError },
      },
      transcript,
      languageCode: llm.languageCode,
      languageProbability,
      replyText: llm.replyText,
      audioBase64,
      audioMimeType,
      speaker,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sarvam pipeline failed.";
    console.error("Sarvam voice-turn error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
