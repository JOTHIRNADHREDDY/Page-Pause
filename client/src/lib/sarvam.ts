import type { Book } from "./readcompass";

export type SarvamLanguageOption = {
  label: string;
  code: string;
};

export const SARVAM_LANGUAGES: SarvamLanguageOption[] = [
  { label: "Auto-detect", code: "unknown" },
  { label: "English", code: "en-IN" },
  { label: "తెలుగు", code: "te-IN" },
  { label: "हिन्दी", code: "hi-IN" },
  { label: "தமிழ்", code: "ta-IN" },
  { label: "ಕನ್ನಡ", code: "kn-IN" },
  { label: "മലയാളം", code: "ml-IN" },
  { label: "বাংলা", code: "bn-IN" },
  { label: "मराठी", code: "mr-IN" },
  { label: "ગુજરાતી", code: "gu-IN" },
  { label: "ਪੰਜਾਬੀ", code: "pa-IN" },
  { label: "ଓଡ଼ିଆ", code: "od-IN" },
];

export type SarvamMode = "discovery" | "audition" | "reflection" | "general";

export type SarvamPipelineStage = {
  model: string;
  ran: boolean;
  durationMs: number;
  hasReasoning?: boolean;
  error?: string | null;
};

export type SarvamVoiceTurnResponse = {
  ok: true;
  pipeline: {
    stt: SarvamPipelineStage;
    llm: SarvamPipelineStage;
    tts: SarvamPipelineStage;
  };
  transcript: string;
  languageCode: string;
  languageProbability: number | null;
  replyText: string;
  audioBase64: string | null;
  audioMimeType: string | null;
  speaker: string;
};

export type SarvamHealthResponse = {
  configured: boolean;
  models: { stt: string; llm: string; tts: string };
  defaultSpeaker: string;
};

export function languageLabelToCode(label: string): string {
  const match = SARVAM_LANGUAGES.find((item) => item.label === label || item.code === label);
  return match?.code ?? "unknown";
}

export function languageCodeToLabel(code: string): string {
  const match = SARVAM_LANGUAGES.find((item) => item.code === code);
  return match?.label ?? code;
}

export function summarizeCatalog(books: Book[]): string {
  return books.map((book) => `- "${book.title}" by ${book.author}: ${book.description}`).join("\n");
}

function encodePcm16Wav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const length = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const pos = i * ratio;
    const left = Math.floor(pos);
    const right = Math.min(input.length - 1, left + 1);
    const frac = pos - left;
    output[i] = input[left] * (1 - frac) + input[right] * frac;
  }
  return output;
}

export async function blobToWav16k(blob: Blob): Promise<{ base64: string; mimeType: string }> {
  let finalBlob = blob;
  let mimeType = blob.type || "audio/webm";

  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const mono = new Float32Array(decoded.length);
      for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
        const data = decoded.getChannelData(ch);
        for (let i = 0; i < decoded.length; i++) mono[i] += data[i] / decoded.numberOfChannels;
      }
      const resampled = resampleLinear(mono, decoded.sampleRate, 16000);
      finalBlob = encodePcm16Wav(resampled, 16000);
      mimeType = "audio/wav";
    } finally {
      await ctx.close().catch(() => {});
    }
  } catch {
    // Fall back to original MediaRecorder blob if decoding fails in this browser.
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const stripped = result.includes(",") ? result.split(",")[1] : result;
      resolve(stripped);
    };
    reader.onerror = () => reject(new Error("Could not read recorded audio."));
    reader.readAsDataURL(finalBlob);
  });

  return { base64, mimeType };
}

export async function runSarvamVoiceTurn(payload: {
  audioBase64?: string;
  audioMimeType?: string;
  text?: string;
  languageCode?: string;
  speak?: boolean;
  speaker?: string;
  mode: SarvamMode;
  context?: {
    question?: string;
    answers?: { question: string; answer: string }[];
    interestTags?: string[];
    bookTitle?: string;
    bookAuthor?: string;
    catalogSummary?: string;
  };
}): Promise<SarvamVoiceTurnResponse> {
  const res = await fetch("/api/sarvam/voice-turn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => null)) as
    | SarvamVoiceTurnResponse
    | { ok?: false; error?: string }
    | null;

  if (!res.ok || !data || !("ok" in data) || !data.ok) {
    const message =
      data && "error" in data && typeof data.error === "string"
        ? data.error
        : `Sarvam service returned HTTP ${res.status}.`;
    throw new Error(message);
  }
  return data;
}

export async function fetchSarvamHealth(): Promise<SarvamHealthResponse | null> {
  try {
    const res = await fetch("/api/sarvam/health", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as SarvamHealthResponse;
  } catch {
    return null;
  }
}

export function createAudioFromBase64(base64: string, mimeType = "audio/wav"): HTMLAudioElement {
  return new Audio(`data:${mimeType};base64,${base64}`);
}
