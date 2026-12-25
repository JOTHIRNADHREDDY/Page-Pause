import { Mic, Sparkles, Square, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  blobToWav16k,
  createAudioFromBase64,
  languageCodeToLabel,
  languageLabelToCode,
  runSarvamVoiceTurn,
  type SarvamMode,
  type SarvamVoiceTurnResponse,
} from "@/lib/sarvam";

type SarvamVoicePanelProps = {
  mode: SarvamMode;
  language: string;
  textDraft: string;
  onTranscript?: (transcript: string, detectedLanguageCode: string) => void;
  context?: {
    question?: string;
    answers?: { question: string; answer: string }[];
    interestTags?: string[];
    bookTitle?: string;
    bookAuthor?: string;
    catalogSummary?: string;
  };
  voiceLabel?: string;
  askLabel?: string;
  compact?: boolean;
};

type StageStatus = "idle" | "recording" | "processing" | "ready" | "error";

export default function SarvamVoicePanel({
  mode,
  language,
  textDraft,
  onTranscript,
  context,
  voiceLabel = "Speak with Sarvam",
  askLabel = "Ask Sarvam 105B",
  compact = false,
}: SarvamVoicePanelProps) {
  const [status, setStatus] = useState<StageStatus>("idle");
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<SarvamVoiceTurnResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const cleanupStream = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  };

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlaying(false);
  };

  useEffect(() => {
    return () => {
      cleanupStream();
      stopPlayback();
    };
  }, []);

  const playAudio = async (base64: string, mimeType: string) => {
    stopPlayback();
    const audio = createAudioFromBase64(base64, mimeType);
    audioRef.current = audio;
    audio.onended = () => setPlaying(false);
    audio.onerror = () => setPlaying(false);
    try {
      setPlaying(true);
      await audio.play();
    } catch {
      setPlaying(false);
      // Autoplay might be blocked; user can press Play manually.
    }
  };

  const processTurn = async (input: { audioBase64?: string; audioMimeType?: string; text?: string }) => {
    setStatus("processing");
    setError(null);
    stopPlayback();
    try {
      const response = await runSarvamVoiceTurn({
        ...input,
        languageCode: languageLabelToCode(language),
        speak: true,
        mode,
        context,
      });
      setResult(response);
      setStatus("ready");
      if (input.audioBase64 && response.transcript && onTranscript) {
        onTranscript(response.transcript, response.languageCode);
      }
      if (response.audioBase64) {
        void playAudio(response.audioBase64, response.audioMimeType || "audio/wav");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not reach Sarvam right now.";
      setError(message);
      setStatus("error");
      toast.error(message);
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Voice recording isn't supported in this browser. You can still type and ask Sarvam 105B.");
      return;
    }
    setError(null);
    stopPlayback();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const recordedBlob = new Blob(chunksRef.current, { type: mimeType });
        cleanupStream();
        setSeconds(0);
        if (recordedBlob.size < 256) {
          setStatus("idle");
          toast.info("That recording was too short. Try holding a thought for a second or two.");
          return;
        }
        void (async () => {
          setStatus("processing");
          try {
            const wav = await blobToWav16k(recordedBlob);
            await processTurn({ audioBase64: wav.base64, audioMimeType: wav.mimeType });
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not process audio.";
            setError(msg);
            setStatus("error");
            toast.error(msg);
          }
        })();
      };

      recorder.start();
      setStatus("recording");
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((value) => {
          if (value + 1 >= 25) {
            recorderRef.current?.stop();
            return 25;
          }
          return value + 1;
        });
      }, 1000);
    } catch {
      cleanupStream();
      setStatus("idle");
      toast.error("Microphone permission was not granted. You can type your thought and ask Sarvam 105B instead.");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const handleAskText = () => {
    if (!textDraft.trim()) {
      toast.info("Share a short thought first, or speak using the microphone.");
      return;
    }
    void processTurn({ text: textDraft.trim() });
  };

  return (
    <div className={`sarvam-panel ${compact ? "sarvam-compact" : ""}`}>
      <div className="sarvam-controls">
        <button
          type="button"
          className={`sarvam-mic-button ${status === "recording" ? "recording" : ""}`}
          onClick={status === "recording" ? stopRecording : () => void startRecording()}
          disabled={status === "processing"}
          aria-pressed={status === "recording"}
        >
          {status === "recording" ? (
            <>
              <Square size={13} /> Stop · 0:{String(seconds).padStart(2, "0")}
            </>
          ) : (
            <>
              <Mic size={15} /> {voiceLabel}
            </>
          )}
        </button>

        <button
          type="button"
          className="sarvam-ask-button"
          onClick={handleAskText}
          disabled={status === "recording" || status === "processing" || !textDraft.trim()}
        >
          {status === "processing" ? (
            <>
              <span className="button-wait" /> Thinking…
            </>
          ) : (
            <>
              <Sparkles size={14} /> {askLabel}
            </>
          )}
        </button>

        <span className="sarvam-badge">
          <span className="sarvam-dot" /> Live · Sarvam AI
        </span>
      </div>

      {status === "recording" && (
        <p className="sarvam-status" aria-live="polite">
          Listening in {language === "Auto-detect" ? "any language" : language}… tap Stop when you finish (up to 25s).
        </p>
      )}

      {status === "processing" && (
        <div className="sarvam-pipeline" aria-live="polite">
          <span className="active">Saaras · STT</span>
          <i>→</i>
          <span className="active">Sarvam 105B · Reason</span>
          <i>→</i>
          <span className="active">Bulbul · Voice</span>
        </div>
      )}

      {error && (
        <p className="sarvam-error" role="alert">
          {error}
        </p>
      )}

      {result && status === "ready" && (
        <div className="sarvam-response" aria-live="polite">
          <div className="sarvam-response-top">
            <span className="eyebrow">
              SARVAM 105B · {languageCodeToLabel(result.languageCode).toUpperCase()}
            </span>
            {result.audioBase64 && (
              <button
                type="button"
                className="sarvam-audio-button"
                onClick={() =>
                  playing
                    ? stopPlayback()
                    : void playAudio(result.audioBase64!, result.audioMimeType || "audio/wav")
                }
              >
                {playing ? (
                  <>
                    <VolumeX size={13} /> Stop voice
                  </>
                ) : (
                  <>
                    <Volume2 size={13} /> Play voice
                  </>
                )}
              </button>
            )}
          </div>

          {result.pipeline.stt.ran && result.transcript && (
            <p className="sarvam-heard">
              <span>You said:</span> “{result.transcript}”
            </p>
          )}

          <p className="sarvam-reply">{result.replyText}</p>

          <div className="sarvam-pipeline done">
            {result.pipeline.stt.ran && (
              <>
                <span>Saaras {result.pipeline.stt.durationMs}ms</span>
                <i>→</i>
              </>
            )}
            <span>Sarvam 105B {result.pipeline.llm.durationMs}ms</span>
            <i>→</i>
            <span>
              {result.pipeline.tts.ran
                ? `Bulbul ${result.pipeline.tts.durationMs}ms`
                : "Bulbul skipped"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
