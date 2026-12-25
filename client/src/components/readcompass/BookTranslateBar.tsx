import { Languages, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  SARVAM_LANGUAGES,
  createAudioFromBase64,
  languageCodeToLabel,
  speakWithBulbulClient,
  translateWithSarvamClient,
} from "@/lib/sarvam";

type BookTranslateBarProps = {
  title: string;
  text: string;
};

export default function BookTranslateBar({ title, text }: BookTranslateBarProps) {
  const [target, setTarget] = useState("te-IN");
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [translated, setTranslated] = useState<{ text: string; lang: string; model: string; durationMs: number } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setSpeaking(false);
  };

  useEffect(() => () => stopAudio(), []);

  const options = SARVAM_LANGUAGES.filter((l) => l.code !== "unknown" && l.code !== "en-IN");

  const handleTranslate = async () => {
    setLoading(true);
    stopAudio();
    try {
      const res = await translateWithSarvamClient({
        text: `${title}. ${text}`,
        sourceLanguageCode: "en-IN",
        targetLanguageCode: target,
        preferFormal: text.length > 400,
      });
      setTranslated({
        text: res.translatedText,
        lang: res.targetLanguageCode,
        model: res.model,
        durationMs: res.durationMs,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not translate this book overview.");
    } finally {
      setLoading(false);
    }
  };

  const handleListen = async () => {
    if (!translated) return;
    if (speaking) {
      stopAudio();
      return;
    }
    setSpeaking(true);
    try {
      const res = await speakWithBulbulClient({
        text: translated.text,
        languageCode: translated.lang,
      });
      const audio = createAudioFromBase64(res.audioBase64, res.audioMimeType);
      audioRef.current = audio;
      audio.onended = () => setSpeaking(false);
      audio.onerror = () => setSpeaking(false);
      await audio.play();
    } catch (err) {
      setSpeaking(false);
      toast.error(err instanceof Error ? err.message : "Voice playback unavailable.");
    }
  };

  return (
    <div className="book-translate-panel">
      <div className="sarvam-translate-bar">
        <Languages size={14} />
        <span className="book-translate-label">Read in your language</span>
        <select aria-label="Choose translation language" value={target} onChange={(e) => setTarget(e.target.value)}>
          {options.map((lang) => (
            <option key={lang.code} value={lang.code}>{lang.label}</option>
          ))}
        </select>
        <button type="button" className="sarvam-mini-button" onClick={() => void handleTranslate()} disabled={loading}>
          {loading ? "Translating…" : "Translate"}
        </button>
      </div>
      {translated && (
        <div className="sarvam-translated-box">
          <div className="sarvam-response-top">
            <span className="eyebrow">
              {translated.model.toUpperCase()} · {languageCodeToLabel(translated.lang).toUpperCase()} · {translated.durationMs}MS
            </span>
            <button type="button" className="sarvam-mini-button" onClick={() => void handleListen()}>
              {speaking ? <><VolumeX size={12} /> Stop</> : <><Volume2 size={12} /> Listen (Bulbul)</>}
            </button>
          </div>
          <p className="sarvam-reply">{translated.text}</p>
        </div>
      )}
    </div>
  );
}
