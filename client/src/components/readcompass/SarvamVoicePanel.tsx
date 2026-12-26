import { Languages, Mic, Sparkles, Square, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  SARVAM_LANGUAGES,
  analyzeWithPrismClient,
  blobToWav16k,
  createAudioFromBase64,
  dictateWithSarvamClient,
  languageCodeToLabel,
  languageLabelToCode,
  runSarvamVoiceTurn,
  speakWithBulbulClient,
  translateWithSarvamClient,
  transliterateWithSarvamClient,
  type SarvamMode,
  type SarvamPrismResponse,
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
  useDictate?: boolean;
  dictateReference?: string;
  enablePrism?: boolean;
  helperHint?: string;
  leadingAction?: React.ReactNode;
  trailingAction?: React.ReactNode;
  afterReplyAction?: React.ReactNode;
  resetKey?: string | number;
};

type StageStatus = "idle" | "recording" | "processing" | "ready" | "error";

export default function SarvamVoicePanel({
  mode,
  language,
  textDraft,
  onTranscript,
  context,
  voiceLabel = "Speak",
  askLabel = "Ask AI",
  compact = false,
  useDictate = false,
  dictateReference,
  enablePrism = false,
  helperHint,
  leadingAction,
  trailingAction,
  afterReplyAction,
  resetKey,
}: SarvamVoicePanelProps) {
  const [status, setStatus] = useState<StageStatus>("idle");
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<SarvamVoiceTurnResponse | null>(null);
  const [prism, setPrism] = useState<SarvamPrismResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [translateTarget, setTranslateTarget] = useState("te-IN");
  const [translating, setTranslating] = useState(false);
  const [translated, setTranslated] = useState<{ text: string; lang: string; model: string } | null>(null);
  const [speakingTranslated, setSpeakingTranslated] = useState(false);
  const [dictateMeta, setDictateMeta] = useState<{ model: string; durationMs: number } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const turnSeqRef = useRef(0);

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
      turnSeqRef.current += 1;
      cleanupStream();
      stopPlayback();
    };
  }, []);

  useEffect(() => {
    if (resetKey === undefined) return;
    turnSeqRef.current += 1;
    stopPlayback();
    setResult(null);
    setPrism(null);
    setTranslated(null);
    setError(null);
    setStatus("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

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
    }
  };

  const maybeRunPrism = (inputText: string) => {
    if (!enablePrism || !inputText.trim()) return;
    void analyzeWithPrismClient(inputText)
      .then((res) => setPrism(res))
      .catch(() => {
        // Non-fatal classification helper
      });
  };

  const processTurn = async (input: { audioBase64?: string; audioMimeType?: string; text?: string }) => {
    const seq = ++turnSeqRef.current;
    setStatus("processing");
    setError(null);
    setTranslated(null);
    setAudioLoading(false);
    stopPlayback();
    try {
      let textForLlm = input.text;
      let nextAudioInput: { audioBase64?: string; audioMimeType?: string } = {
        audioBase64: input.audioBase64,
        audioMimeType: input.audioMimeType,
      };
      let localDictate: { model: string; durationMs: number } | null = null;

      if (useDictate && input.audioBase64) {
        const dictated = await dictateWithSarvamClient({
          audioBase64: input.audioBase64,
          audioMimeType: input.audioMimeType,
          languageCode: languageLabelToCode(language),
          referenceText: dictateReference,
          situationText: context?.bookTitle
            ? `A reader dictating a personal reflection about the book "${context.bookTitle}".`
            : "A reader dictating a personal reading reflection note.",
        });
        if (seq !== turnSeqRef.current) return;
        textForLlm = dictated.text;
        nextAudioInput = {};
        localDictate = { model: dictated.model, durationMs: dictated.durationMs };
        setDictateMeta(localDictate);
        if (dictated.text && onTranscript) {
          onTranscript(dictated.text, dictated.languageCode);
        }
      } else {
        setDictateMeta(null);
      }

      // Phase 1: Get text reply immediately (speak: false) so users don't wait 4-5s for TTS.
      const response = await runSarvamVoiceTurn({
        ...nextAudioInput,
        text: textForLlm,
        languageCode: languageLabelToCode(language),
        speak: false,
        mode,
        context,
      });
      if (seq !== turnSeqRef.current) return;

      if (localDictate && textForLlm) {
        response.transcript = textForLlm;
      }

      setResult(response);
      setStatus("ready");
      if (!useDictate && input.audioBase64 && response.transcript && onTranscript) {
        onTranscript(response.transcript, response.languageCode);
      }
      setTranslateTarget(response.languageCode === "te-IN" ? "en-IN" : "te-IN");
      maybeRunPrism(response.transcript || textForLlm || "");

      // Phase 2: Synthesize Bulbul voice in the background and update/auto-play when ready.
      setAudioLoading(true);
      void speakWithBulbulClient({
        text: response.replyText,
        languageCode: response.languageCode,
      })
        .then((tts) => {
          if (seq !== turnSeqRef.current) return;
          setResult((prev) =>
            prev
              ? {
                  ...prev,
                  audioBase64: tts.audioBase64,
                  audioMimeType: tts.audioMimeType,
                  pipeline: {
                    ...prev.pipeline,
                    tts: { model: "bulbul:v3", ran: true, durationMs: tts.durationMs, error: null },
                  },
                }
              : prev,
          );
          void playAudio(tts.audioBase64, tts.audioMimeType || "audio/wav");
        })
        .catch(() => {
          // Non-fatal: reader already has the full text reply.
        })
        .finally(() => {
          if (seq === turnSeqRef.current) setAudioLoading(false);
        });
    } catch (err) {
      if (seq !== turnSeqRef.current) return;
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

  const handleTranslateReply = async (convertMode: "translate" | "transliterate" = "translate") => {
    if (!result?.replyText || translating) return;
    setTranslating(true);
    try {
      if (convertMode === "transliterate") {
        const res = await transliterateWithSarvamClient({
          text: result.replyText,
          sourceLanguageCode: result.languageCode,
          targetLanguageCode: translateTarget,
        });
        setTranslated({
          text: res.transliteratedText,
          lang: res.targetLanguageCode,
          model: "transliterate",
        });
      } else {
        const res = await translateWithSarvamClient({
          text: result.replyText,
          sourceLanguageCode: result.languageCode,
          targetLanguageCode: translateTarget,
        });
        setTranslated({
          text: res.translatedText,
          lang: res.targetLanguageCode,
          model: res.model,
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Language conversion failed.");
    } finally {
      setTranslating(false);
    }
  };

  const handleSpeakTranslated = async () => {
    if (!translated || speakingTranslated) return;
    setSpeakingTranslated(true);
    try {
      const audio = await speakWithBulbulClient({
        text: translated.text,
        languageCode: translated.lang,
      });
      await playAudio(audio.audioBase64, audio.audioMimeType);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not synthesize translated voice.");
    } finally {
      setSpeakingTranslated(false);
    }
  };

  const translateOptions = SARVAM_LANGUAGES.filter((lang) => lang.code !== "unknown");

  return (
    <div className={`sarvam-panel ${compact ? "sarvam-compact" : ""}`}>
      <div className="sarvam-controls">
        <div className="sarvam-control-group">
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
                <Mic size={14} /> {voiceLabel}
              </>
            )}
          </button>

          {leadingAction}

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
        </div>

        {trailingAction ? (
          <div className="sarvam-trailing">{trailingAction}</div>
        ) : (
          <span className="sarvam-badge">
            <span className="sarvam-dot" /> Live · {useDictate ? "Dictate + 105B" : "Sarvam AI"}
          </span>
        )}
      </div>

      {status === "recording" && (
        <p className="sarvam-status" aria-live="polite">
          Listening in {language === "Auto-detect" ? "any language" : language}… tap Stop when you finish (up to 25s).
        </p>
      )}

      {status === "processing" && (
        <div className="sarvam-pipeline" aria-live="polite">
          <span className="active">{useDictate ? "Dictate · STT" : "Saaras · STT"}</span>
          <i>→</i>
          <span className="active">Sarvam 105B · Reason</span>
          <i>→</i>
          <span>Bulbul · Voice (after reply)</span>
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
            {result.audioBase64 ? (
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
            ) : audioLoading ? (
              <span className="sarvam-audio-loading">Preparing voice…</span>
            ) : null}
          </div>

          {(result.pipeline.stt.ran || dictateMeta) && result.transcript && (
            <p className="sarvam-heard">
              <span>{dictateMeta ? "Dictate heard:" : "You said:"}</span> “{result.transcript}”
            </p>
          )}

          <p className="sarvam-reply">{result.replyText}</p>
          {helperHint && <p className="sarvam-helper-hint">{helperHint}</p>}
          {afterReplyAction && <div className="sarvam-after-reply">{afterReplyAction}</div>}

          {prism && (
            <div className="sarvam-prism-strip">
              <span className="sarvam-prism-tag">Prism</span>
              <span>Shelf: <b>{prism.shelf.label}</b> ({Math.round(prism.shelf.confidence * 100)}%)</span>
              <span>·</span>
              <span>Tone: <b>{prism.tone.label}</b></span>
              {prism.needsGentleStart >= 0.5 && (
                <>
                  <span>·</span>
                  <span>Gentle pace suggested</span>
                </>
              )}
            </div>
          )}

          <div className="sarvam-translate-bar">
            <Languages size={13} />
            <select
              aria-label="Translate reply to language"
              value={translateTarget}
              onChange={(e) => setTranslateTarget(e.target.value)}
            >
              {translateOptions.map((lang) => (
                <option key={lang.code} value={lang.code}>{lang.label}</option>
              ))}
            </select>
            <button
              type="button"
              className="sarvam-mini-button"
              onClick={() => void handleTranslateReply("translate")}
              disabled={translating}
            >
              {translating ? "Working…" : "Translate"}
            </button>
            <button
              type="button"
              className="sarvam-mini-button"
              onClick={() => void handleTranslateReply("transliterate")}
              disabled={translating}
            >
              Transliterate
            </button>
          </div>

          {translated && (
            <div className="sarvam-translated-box">
              <div className="sarvam-response-top">
                <span className="eyebrow">
                  {translated.model.toUpperCase()} · {languageCodeToLabel(translated.lang).toUpperCase()}
                </span>
                <button
                  type="button"
                  className="sarvam-mini-button"
                  onClick={() => void handleSpeakTranslated()}
                  disabled={speakingTranslated}
                >
                  <Volume2 size={12} /> {speakingTranslated ? "Speaking…" : "Listen"}
                </button>
              </div>
              <p className="sarvam-reply">{translated.text}</p>
            </div>
          )}

          <div className="sarvam-pipeline done">
            {dictateMeta ? (
              <>
                <span>Dictate {dictateMeta.durationMs}ms</span>
                <i>→</i>
              </>
            ) : result.pipeline.stt.ran ? (
              <>
                <span>Saaras {result.pipeline.stt.durationMs}ms</span>
                <i>→</i>
              </>
            ) : null}
            <span>Sarvam 105B {result.pipeline.llm.durationMs}ms</span>
            {prism && (
              <>
                <i>+</i>
                <span>Prism {prism.durationMs}ms</span>
              </>
            )}
            <i>→</i>
            <span>
              {result.pipeline.tts.ran
                ? `Bulbul ${result.pipeline.tts.durationMs}ms`
                : audioLoading
                  ? "Bulbul…"
                  : "Bulbul skipped"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
