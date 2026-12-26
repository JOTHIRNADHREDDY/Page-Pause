import { ArrowLeft, BookmarkPlus, Mic, Send, Sparkles, Square, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  SARVAM_LANGUAGES,
  blobToWav16k,
  createAudioFromBase64,
  languageCodeToLabel,
  languageLabelToCode,
  runSarvamVoiceTurn,
  speakWithBulbulClient,
  summarizeCatalog,
} from "@/lib/sarvam";
import {
  bookById,
  books,
  getActiveReadingDNA,
  type DemoState,
  type Reflection,
} from "@/lib/readcompass";

type CompanionMode = "companion" | "compare" | "session_reflection";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  languageCode: string;
  audioBase64?: string | null;
  audioMimeType?: string | null;
  saved?: boolean;
};

const MODE_INFO: Record<
  CompanionMode,
  { label: string; subtitle: string; starter: string }
> = {
  companion: {
    label: "Reading Companion",
    subtitle: "Build consistent habits, explore ideas, or talk through your Reading DNA.",
    starter: "How can I make 15 quiet minutes of reading feel effortless this week?",
  },
  compare: {
    label: "Compare & Choose",
    subtitle: "Discuss and compare books on your shelf before choosing what to read next.",
    starter: "Compare two books on my shelf that match a calm, curious mood.",
  },
  session_reflection: {
    label: "Post-Session Reflection",
    subtitle: "Talk through what you just read so ideas stick and connect to real life.",
    starter: "I just finished a reading session and want to reflect on what stayed with me.",
  },
};

const SAMVAAD_AGENT_ID = (import.meta.env.VITE_SARVAM_AGENT_ID as string | undefined)?.trim() ?? "";

export default function TalkToPause({
  state,
  update,
  go,
  initialMode = "companion",
}: {
  state: DemoState;
  update: (partial: Partial<DemoState>) => void;
  go: (path: string) => void;
  initialMode?: CompanionMode;
}) {
  const allBooks = [...books, ...(state.discoveredBooks ?? [])];
  const dna = getActiveReadingDNA(state);
  const [mode, setMode] = useState<CompanionMode>(initialMode);
  const [language, setLanguage] = useState("Auto-detect");
  const [selectedBookId, setSelectedBookId] = useState(state.currentBookId || books[0].id);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Official Sarvam Voice Agents (Samvaad) web widget loader when VITE_SARVAM_AGENT_ID is configured
  useEffect(() => {
    if (!SAMVAAD_AGENT_ID) return;
    const scriptId = "sarvam-voice-agents-embed";
    if (document.getElementById(scriptId)) return;
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://cdn.jsdelivr.net/npm/@sarvam/voice-agents-embed@1.0.0";
    script.async = true;
    script.setAttribute("data-agent-id", SAMVAAD_AGENT_ID);
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioRef.current?.pause();
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPlayingId(null);
  };

  const playMessageAudio = async (msg: ChatMessage) => {
    if (playingId === msg.id) {
      stopAudio();
      return;
    }
    stopAudio();
    try {
      let b64 = msg.audioBase64 ?? null;
      let mime = msg.audioMimeType ?? "audio/wav";
      if (!b64) {
        const tts = await speakWithBulbulClient({ text: msg.text, languageCode: msg.languageCode });
        b64 = tts.audioBase64;
        mime = tts.audioMimeType;
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, audioBase64: b64, audioMimeType: mime } : m)));
      }
      const audio = createAudioFromBase64(b64, mime);
      audioRef.current = audio;
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      setPlayingId(msg.id);
      await audio.play();
    } catch {
      setPlayingId(null);
      toast.error("Could not play audio right now.");
    }
  };

  const sendTurn = async (input: { text?: string; audioBase64?: string; audioMimeType?: string }) => {
    if (busy) return;
    setBusy(true);
    try {
      const currentBook = bookById(selectedBookId, allBooks);
      const historyPayload = messages.slice(-8).map((m) => ({ role: m.role, content: m.text }));
      const shelfBooks = state.savedBookIds.length
        ? allBooks.filter((b) => state.savedBookIds.includes(b.id))
        : allBooks.slice(0, 6);

      const res = await runSarvamVoiceTurn({
        ...input,
        languageCode: languageLabelToCode(language),
        speak: false,
        mode,
        context: {
          bookTitle: currentBook.title,
          bookAuthor: currentBook.author,
          interestTags: dna.interests,
          goals: dna.motivations,
          dailyGoalMinutes: state.dailyGoalMinutes,
          dailyMinutes: state.dailyMinutes,
          answers: state.answers,
          catalogSummary: summarizeCatalog(shelfBooks),
          history: historyPayload,
        },
      });

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        text: res.transcript,
        languageCode: res.languageCode,
      };
      const assistantId = crypto.randomUUID();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        text: res.replyText,
        languageCode: res.languageCode,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setDraft("");

      if (res.languageCode && res.languageCode !== "unknown") {
        const label = languageCodeToLabel(res.languageCode);
        if (SARVAM_LANGUAGES.some((l) => l.label === label)) setLanguage(label);
      }

      // Stream Bulbul speech in background so reply text shows immediately
      void speakWithBulbulClient({ text: res.replyText, languageCode: res.languageCode })
        .then((tts) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, audioBase64: tts.audioBase64, audioMimeType: tts.audioMimeType } : m,
            ),
          );
          void playMessageAudio({ ...assistantMsg, audioBase64: tts.audioBase64, audioMimeType: tts.audioMimeType });
        })
        .catch(() => {
          // Non-fatal
        });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Talk to Pause could not respond right now.");
    } finally {
      setBusy(false);
    }
  };

  const toggleMic = async () => {
    if (recording) {
      if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Voice recording isn't supported in this browser. You can type instead.");
      return;
    }
    stopAudio();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      recRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const mime = rec.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        streamRef.current?.getTracks().forEach((t) => t.stop());
        setRecording(false);
        setSeconds(0);
        if (blob.size < 256) return;
        void blobToWav16k(blob)
          .then((wav) => sendTurn({ audioBase64: wav.base64, audioMimeType: wav.mimeType }))
          .catch(() => toast.error("Could not process audio recording."));
      };
      rec.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= 25) {
            recRef.current?.stop();
            return 25;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      toast.error("Microphone permission was denied. You can type your message instead.");
    }
  };

  const saveToJournal = (msg: ChatMessage) => {
    const entry: Reflection = {
      id: crypto.randomUUID(),
      text: msg.text,
      bookId: selectedBookId || undefined,
      createdAt: new Date().toISOString(),
    };
    update({ reflections: [entry, ...state.reflections] });
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, saved: true } : m)));
    toast.success("Saved to your Reflection Studio journal.");
  };

  return (
    <main className="companion-page page-frame">
      <button className="back-link" onClick={() => go("/")}><ArrowLeft size={15} /> Back to Home</button>
      <div className="discovery-topline">
        <div className="section-label"><span>VOICE AGENTS</span><span>Talk to Pause</span></div>
        <span className="demo-label">
          <span />
          {SAMVAAD_AGENT_ID
            ? "Samvaad embed active + Saaras / 105B / Bulbul"
            : "Live voice · Saaras → Sarvam 105B → Bulbul"}
        </span>
      </div>

      <div className="page-heading-row companion-head">
        <div>
          <h1>Your multilingual reading <em>companion.</em></h1>
          <p>{MODE_INFO[mode].subtitle}</p>
        </div>
        <button className="button-dark-outline" onClick={() => go("/research")}>
          Open Deep Research <Sparkles size={14} />
        </button>
      </div>

      <div className="companion-modes" role="tablist" aria-label="Companion mode">
        {(Object.keys(MODE_INFO) as CompanionMode[]).map((key) => (
          <button
            key={key}
            role="tab"
            aria-selected={mode === key}
            className={mode === key ? "selected" : ""}
            onClick={() => setMode(key)}
          >
            {MODE_INFO[key].label}
          </button>
        ))}
      </div>

      <div className="companion-toolbar">
        <label className="language-select">
          <span className="sr-only">Language</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            {SARVAM_LANGUAGES.map((l) => (
              <option key={l.code} value={l.label}>{l.label}</option>
            ))}
          </select>
        </label>
        <label className="language-select">
          <span className="sr-only">Current book</span>
          <select value={selectedBookId} onChange={(e) => setSelectedBookId(e.target.value)}>
            {allBooks.map((b) => (
              <option key={b.id} value={b.id}>{b.title}</option>
            ))}
          </select>
        </label>
        {messages.length > 0 && (
          <button className="text-link" onClick={() => { stopAudio(); setMessages([]); }}>
            New conversation
          </button>
        )}
      </div>

      <section className="companion-thread" aria-live="polite">
        {messages.length === 0 ? (
          <div className="companion-empty">
            <Sparkles size={20} />
            <p>Speak or type in English, తెలుగు, हिन्दी, தமிழ், or 7 more Indian languages.</p>
            <button
              type="button"
              className="suggestion-chip"
              onClick={() => void sendTurn({ text: MODE_INFO[mode].starter })}
            >
              Try: “{MODE_INFO[mode].starter}”
            </button>
          </div>
        ) : (
          messages.map((msg) => (
            <article key={msg.id} className={`companion-bubble ${msg.role}`}>
              <span className="eyebrow">
                {msg.role === "user" ? "YOU" : `TALK TO PAUSE · ${languageCodeToLabel(msg.languageCode).toUpperCase()}`}
              </span>
              <p>{msg.text}</p>
              <div className="companion-bubble-actions">
                {msg.role === "assistant" && (
                  <button type="button" className="sarvam-mini-button" onClick={() => void playMessageAudio(msg)}>
                    {playingId === msg.id ? <><VolumeX size={12} /> Stop</> : <><Volume2 size={12} /> Listen</>}
                  </button>
                )}
                <button
                  type="button"
                  className="sarvam-mini-button"
                  disabled={msg.saved}
                  onClick={() => saveToJournal(msg)}
                >
                  <BookmarkPlus size={12} /> {msg.saved ? "Saved to journal" : "Save insight"}
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      <form
        className="companion-composer"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) void sendTurn({ text: draft.trim() });
        }}
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about a book, compare choices, or reflect on your reading…"
          maxLength={600}
          disabled={busy || recording}
        />
        <button
          type="button"
          className={`sarvam-mic-button ${recording ? "recording" : ""}`}
          onClick={() => void toggleMic()}
          disabled={busy}
        >
          {recording ? <><Square size={13} /> Stop · 0:{String(seconds).padStart(2, "0")}</> : <><Mic size={14} /> Speak</>}
        </button>
        <button type="submit" className="button-primary" disabled={busy || recording || !draft.trim()}>
          {busy ? <span className="button-wait" /> : <><Send size={14} /> Send</>}
        </button>
      </form>

      <p className="metadata-honesty companion-note">
        {SAMVAAD_AGENT_ID
          ? "Official Sarvam Voice Agents (Samvaad) web widget is loaded in addition to this custom reading companion."
          : "Powered live by Saaras v4 → Sarvam 105B → Bulbul v3. Set VITE_SARVAM_AGENT_ID in Vercel to also enable the official Samvaad floating voice widget."}
      </p>
    </main>
  );
}
