import { BookmarkPlus, Bot, RotateCcw, Send, Sparkles, Wrench } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  streamCoworkTurnClient,
  type CoworkStatusResponse,
} from "@/lib/sarvam";
import {
  bookById,
  books,
  getActiveReadingDNA,
  type DemoState,
  type Reflection,
} from "@/lib/readcompass";

type CoworkMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  toolsUsed?: string[];
  saved?: boolean;
};

const STARTER_PROMPTS = [
  "Research 2 underrated books matching my Reading DNA, compare their length and tone, and explain why a popular alternative fits less well.",
  "Build a gentle 3-book reading roadmap I can finish at my daily pace with one milestone question per book.",
  "Connect ideas from my saved books and reflections into one practical 10-minute experiment for this week.",
  "నా ఆసక్తులకు సరిపోయే రెండు చిన్న పుస్తకాలను తెలుగులో సూచించండి మరియు వాటిని పోల్చండి.",
];

export default function CoworkAgentTab({
  state,
  update,
  coworkStatus,
}: {
  state: DemoState;
  update: (partial: Partial<DemoState>) => void;
  coworkStatus: CoworkStatusResponse | null;
}) {
  const dna = getActiveReadingDNA(state);
  const allBooks = [...books, ...(state.discoveredBooks ?? [])];
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<CoworkMessage[]>([]);
  const [sessionId, setSessionId] = useState<string>("");
  const [sessionTitle, setSessionTitle] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<string>("");
  const abortRef = useRef<AbortController | null>(null);

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || busy) return;

    const userMsg: CoworkMessage = { id: crypto.randomUUID(), role: "user", text: clean };
    const assistantId = crypto.randomUUID();
    const assistantMsg: CoworkMessage = {
      id: assistantId,
      role: "assistant",
      text: "",
      toolsUsed: [],
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setDraft("");
    setBusy(true);
    setPhase("Starting Sarvam Cowork session…");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const savedBooks = state.savedBookIds
        .map((id) => bookById(id, allBooks))
        .slice(0, 5)
        .map((b) => ({ title: b.title, author: b.author }));

      await streamCoworkTurnClient(
        {
          message: clean,
          sessionId: sessionId || undefined,
          context: {
            interests: dna.interests,
            motivations: dna.motivations,
            preferredStyle: dna.preferredStyle,
            readingBarriers: dna.readingBarriers,
            dailyReadingMinutes: dna.dailyReadingMinutes,
            preferredLanguage: dna.preferredLanguage,
            savedBooks,
            recentReflections: state.reflections.slice(0, 2).map((r) => r.text),
          },
        },
        {
          onMeta: (meta) => {
            if (meta.sessionId) setSessionId(meta.sessionId);
            setPhase(`Connected to ${meta.agentName}${meta.liveVersion ? ` v${meta.liveVersion}` : ""}…`);
          },
          onTitle: (title) => setSessionTitle(title),
          onReasoning: () => setPhase("Researching and verifying sources…"),
          onTool: (toolName) => {
            setPhase(`Using tool: ${toolName}…`);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      toolsUsed: Array.from(new Set([...(m.toolsUsed ?? []), toolName])),
                    }
                  : m,
              ),
            );
          },
          onTextDelta: (delta) => {
            setPhase("Writing response…");
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + delta } : m)),
            );
          },
          onError: (msg) => {
            toast.error(msg);
          },
        },
        controller.signal,
      );
      setPhase("");
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const message = err instanceof Error ? err.message : "Cowork turn failed.";
        toast.error(message);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.text ? { ...m, text: `Could not reach Cowork: ${message}` } : m,
          ),
        );
      }
      setPhase("");
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  const resetSession = () => {
    abortRef.current?.abort();
    setMessages([]);
    setSessionId("");
    setSessionTitle("");
    setPhase("");
  };

  const saveInsight = (msg: CoworkMessage) => {
    if (!msg.text.trim()) return;
    const entry: Reflection = {
      id: crypto.randomUUID(),
      text: msg.text.trim().slice(0, 1600),
      createdAt: new Date().toISOString(),
    };
    update({ reflections: [entry, ...state.reflections] });
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, saved: true } : m)));
    toast.success("Saved Cowork research note to Reflection Studio.");
  };

  const agent = coworkStatus?.agent;

  return (
    <section className="cowork-live-section">
      <div className="cowork-status-bar">
        <div className="cowork-status-meta">
          <Bot size={16} />
          <div>
            <strong>
              {agent
                ? `${agent.name}${agent.liveVersion ? ` · v${agent.liveVersion} live` : ""}`
                : "Sarvam Cowork (Managed Agent)"}
            </strong>
            <small>
              {coworkStatus?.agentConnected
                ? `Connected to chat.sarvamclaw.sarvam.ai${sessionTitle ? ` · ${sessionTitle}` : ""}`
                : coworkStatus?.agentError
                  ? coworkStatus.agentError
                  : "Checking live Cowork workspace connection…"}
            </small>
          </div>
        </div>
        {messages.length > 0 && (
          <button type="button" className="sarvam-mini-button" onClick={resetSession}>
            <RotateCcw size={12} /> New session
          </button>
        )}
      </div>

      <div className="cowork-thread" aria-live="polite">
        {messages.length === 0 ? (
          <div className="cowork-empty">
            <Sparkles size={20} />
            <p>
              Chat directly with your deployed <b>Sarvam Cowork agent</b>. It uses your Reading DNA,
              saved books, and live web verification to research, compare, and plan without hype.
            </p>
            <div className="cowork-starters">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="suggestion-chip"
                  disabled={busy}
                  onClick={() => void sendPrompt(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <article key={msg.id} className={`companion-bubble cowork-bubble ${msg.role}`}>
              <span className="eyebrow">
                {msg.role === "user" ? "YOU" : `SARVAM COWORK · ${agent?.name ?? "RESEARCHER"}`}
              </span>
              {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                <div className="cowork-tools-row">
                  {msg.toolsUsed.map((t) => (
                    <span key={t}><Wrench size={10} /> {t}</span>
                  ))}
                </div>
              )}
              <p className="cowork-text">{msg.text || (busy ? phase || "Thinking…" : "")}</p>
              {msg.role === "assistant" && msg.text && (
                <div className="companion-bubble-actions">
                  <button
                    type="button"
                    className="sarvam-mini-button"
                    disabled={msg.saved}
                    onClick={() => saveInsight(msg)}
                  >
                    <BookmarkPlus size={12} /> {msg.saved ? "Saved to journal" : "Save insight"}
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </div>

      {busy && phase && <p className="cowork-phase-line">{phase}</p>}

      <form
        className="cowork-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(draft);
        }}
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask Cowork to research books, verify facts, compare titles, or plan your week…"
          maxLength={1200}
          disabled={busy}
        />
        <button type="submit" className="button-primary" disabled={busy || !draft.trim()}>
          {busy ? <><span className="button-wait" /> Running…</> : <><Send size={14} /> Run Cowork</>}
        </button>
      </form>
    </section>
  );
}
