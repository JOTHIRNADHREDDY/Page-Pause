import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  Feather,
  FileUp,
  Flower2,
  Home as HomeIcon,
  Leaf,
  LibraryBig,
  Mic,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Sprout,
  Timer,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import AdaptivePlanPanel from "@/components/readcompass/AdaptivePlanPanel";
import BookCover from "@/components/readcompass/BookCover";
import BookTranslateBar from "@/components/readcompass/BookTranslateBar";
import CloudSyncCard from "@/components/readcompass/CloudSyncCard";
import { EvidencePanel, RevisionHistoryPanel } from "@/components/readcompass/DiscoveryEvidencePanel";
import ResearchWorkbench from "@/components/readcompass/ResearchWorkbench";
import SarvamVoicePanel from "@/components/readcompass/SarvamVoicePanel";
import TalkToPause from "@/components/readcompass/TalkToPause";
import {
  isSupabaseConfigured,
  loadStoredSession,
  pullStateFromSupabase,
  pushStateToSupabase,
  type SupabaseSession,
} from "@/lib/supabase";
import {
  SARVAM_LANGUAGES,
  TOKEN_FACTORY_MODEL_OPTIONS,
  analyzeAuditionFeedbackClient,
  blobToWav16k,
  createAudioFromBase64,
  createCustomVoiceClient,
  discoverBooksLiveClient,
  evidenceCheckRecallClient,
  generateActionTasksClient,
  generatePortraitClient,
  generateRecallClient,
  languageCodeToLabel,
  languageLabelToCode,
  listCustomVoicesClient,
  parseDocumentNoteWithSarvam,
  runAdaptiveDiscoveryTurnClient,
  speakWithClonedVoiceClient,
  summarizeCatalog,
  type ClonedVoice,
  type DiscoverBooksSources,
  type DiscoveryTurnResponse,
  type FeedbackAnalysisResponse,
} from "@/lib/sarvam";
import {
  READING_STATUS_LABELS,
  auditionReactions,
  bookById,
  books,
  createInitialState,
  getActiveReadingDNA,
  getAdaptiveQuestion,
  loadDemoState,
  mockServices,
  saveDemoState,
  type AuditionFeedbackEntry,
  type Book,
  type DNAEvidenceItem,
  type DNARevision,
  type DemoState,
  type ReadingDNA,
  type ReadingExperience,
  type ReadingStatus,
} from "@/lib/readcompass";

const HERO_FALLBACK = `${import.meta.env.BASE_URL}images/reading-fallback.jpg`;
const AUDITION_FALLBACK = `${import.meta.env.BASE_URL}images/book-audition-fallback.jpg`;
const useLocalImages =
  import.meta.env.BASE_URL !== "/" || import.meta.env.VITE_USE_LOCAL_IMAGES === "true";
const HERO_IMAGE = useLocalImages
  ? HERO_FALLBACK
  : "/manus-storage/public/async-images/GKrXHMQRJmWswneyObkiZi/image-1.webp";
const AUDITION_IMAGE = useLocalImages
  ? AUDITION_FALLBACK
  : "/manus-storage/public/async-images/GKrXHMQRJmWswneyObkiZi/image-2.webp";
const INTEREST_OPTIONS = [
  "People & connection",
  "Ideas becoming action",
  "The natural world",
  "How we think",
  "History & culture",
  "Art & making",
  "Everyday life",
  "Questions without quick answers",
];
const REFLECTION_PROMPTS = [
  "What stayed with you today?",
  "What surprised you about an idea?",
  "Where might this connect with your own life?",
  "What would you like to understand next?",
];

function Logo({ onClick }: { onClick: () => void }) {
  return (
    <button className="brand-lockup" onClick={onClick} aria-label="Page & Pause home">
      <span className="brand-mark" aria-hidden="true">
        <BookOpen size={18} strokeWidth={1.7} />
        <span className="brand-pause"><i /><i /></span>
      </span>
      <span>Page <span className="brand-light">&amp; Pause</span></span>
    </button>
  );
}

function LeafLine({ className = "" }: { className?: string }) {
  return (
    <svg className={`leaf-line ${className}`} viewBox="0 0 160 120" fill="none" aria-hidden="true">
      <path d="M23 108C64 87 86 57 126 14" stroke="currentColor" strokeWidth="1.3" />
      <path d="M49 86C39 62 25 55 9 53C12 69 24 82 49 86Z" stroke="currentColor" strokeWidth="1.2" />
      <path d="M77 58C69 37 73 24 88 9C96 26 93 43 77 58Z" stroke="currentColor" strokeWidth="1.2" />
      <path d="M101 37C109 20 124 15 145 17C137 34 122 40 101 37Z" stroke="currentColor" strokeWidth="1.2" />
      <path d="M48 86 32 59M77 58l10-31m14 10 29-18" stroke="currentColor" strokeWidth=".8" />
    </svg>
  );
}

function Header({
  location,
  go,
  hasProfile,
}: {
  location: string;
  go: (path: string) => void;
  hasProfile: boolean;
}) {
  const navItems = [
    { label: "Home", path: "/", icon: HomeIcon },
    { label: "Discover", path: "/explore", icon: Compass },
    { label: "Library", path: "/library", icon: LibraryBig },
    { label: "Reflect", path: "/reflect", icon: Feather },
    { label: "You", path: "/you", icon: Sprout },
  ];
  const activeFor = (path: string) => {
    if (path === "/") return location === "/";
    if (path === "/explore") return ["/explore", "/discover", "/portrait"].includes(location) || location.startsWith("/books/") || location.startsWith("/audition/");
    if (path === "/you") return ["/you", "/journey", "/garden"].includes(location);
    return location === path;
  };
  return (
    <header className="app-header">
      <div className="header-inner">
        <Logo onClick={() => go("/")} />
        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.path}
              className={`nav-link ${activeFor(item.path) ? "active" : ""}`}
              onClick={() => go(item.path)}
              aria-current={activeFor(item.path) ? "page" : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          <button className="header-talk-btn" onClick={() => go("/companion")} aria-label="Open Talk to Pause voice companion">
            <Mic size={14} /> <span>Talk to Pause</span>
          </button>
          {hasProfile && (
            <button className="avatar-button" onClick={() => go("/you")} aria-label="Open your reading journey">
              <Sprout size={16} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

function MobileNav({ location, go }: { location: string; go: (path: string) => void }) {
  const items = [
    { label: "Home", path: "/", icon: HomeIcon },
    { label: "Discover", path: "/explore", icon: Compass },
    { label: "Library", path: "/library", icon: LibraryBig },
    { label: "Reflect", path: "/reflect", icon: Feather },
    { label: "You", path: "/you", icon: Sprout },
  ];
  const activeFor = (path: string) => path === "/" ? location === "/" : path === "/explore" ? ["/explore", "/discover", "/portrait"].includes(location) || location.startsWith("/books/") || location.startsWith("/audition/") : path === "/you" ? ["/you", "/journey", "/garden"].includes(location) : path === location;
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {items.map(({ label, path, icon: Icon }) => (
        <button key={path} className={activeFor(path) ? "active" : ""} onClick={() => go(path)} aria-current={activeFor(path) ? "page" : undefined}>
          <Icon size={19} strokeWidth={activeFor(path) ? 2 : 1.7} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

function SectionLabel({ children, number }: { children: string; number?: string }) {
  return <div className="section-label">{number && <span>{number}</span>}<span>{children}</span></div>;
}

function Landing({ go }: { go: (path: string) => void }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="landing-page">
      <header className="landing-header">
        <Logo onClick={() => go("/")} />
        <div className="landing-header-note"><span className="tiny-sun">✳</span><span>SARVAM YEAR-END HACKATHON<small>READ MORE BOOKS · RESOLUTION 01</small></span></div>
        <button className="text-link" onClick={() => go("/discover")}>Explore the idea <ArrowRight size={14} /></button>
      </header>
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-line" /> A reading life, your own</span>
            <h1>What if your next favourite book <em>hasn't found you yet?</em></h1>
            <p className="hero-subhead">Not the most popular book. Not someone else’s favourite. Yours.</p>
            <p className="hero-description">Discover what makes you curious, explore books that resonate with you, and find your own reasons to read.</p>
            <p className="hero-challenge-line">Read more when the next book feels like yours. Remember more when an idea finds a place in your life.</p>
            <div className="hero-actions">
              <button className="button-primary" onClick={() => go("/discover")}>Begin my journey <ArrowRight size={17} /></button>
              <span className="gentle-note">No reading experience needed. Just bring yourself.</span>
            </div>
            <div className="hero-footnote"><span className="footnote-dot" /> Start anywhere. Skip anything. Change your mind whenever you like.</div>
          </div>
          <motion.div className="hero-visual" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8, ease: "easeOut" }}>
            <img src={HERO_IMAGE} alt="A quiet moment with a book in a sunlit independent bookstore" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = HERO_FALLBACK; }} />
            <div className="hero-photo-caption"><span>01 / THE INVITATION</span><span>Follow the thread that is yours</span></div>
            <div className="hero-side-note">A small beginning<br /><em>is still a beginning.</em></div>
          </motion.div>
          <LeafLine className="hero-botanical" />
        </section>
        <section className="philosophy-section">
          <div className="philosophy-heading">
            <SectionLabel number="01">A different starting point</SectionLabel>
            <h2>Begin with the person.<br /><em>Let the books follow.</em></h2>
            <p>Most places start with what’s popular. We start with the questions already living in you.</p>
          </div>
          <div className="contrast-story">
            <div className="contrast-column old-way">
              <span className="contrast-index">THE USUAL WAY</span>
              <p className="contrast-large">“Everyone says this is a must-read.”</p>
              <div className="contrast-rule" />
              <p className="contrast-small">A list made for everyone can leave you wondering if it’s right for anyone.</p>
            </div>
            <div className="contrast-arrow"><ArrowDownRight size={20} /></div>
            <div className="contrast-column own-way">
              <span className="contrast-index">YOUR WAY</span>
              <p className="contrast-large">“What have <em>you</em> been wondering about?”</p>
              <div className="contrast-rule" />
              <p className="contrast-small">Start with your curiosity. Find the pages that meet it.</p>
            </div>
          </div>
        </section>
        <section className="invitation-strip">
          <div className="invitation-mark"><Compass size={25} strokeWidth={1.4} /><span /></div>
          <p>We’re not here to tell you what you <em>should</em> read.<br />We’re here to help you find out what you <em>want</em> to.</p>
          <button className="text-link dark-link" onClick={() => go("/discover")}>Find your first thread <ArrowRight size={15} /></button>
        </section>
        <section className="resolution-section">
          <div className="resolution-heading">
            <SectionLabel number="RESOLUTION 01">Sarvam Year-End Hackathon · Read More Books</SectionLabel>
            <h2>Read more.<br /><em>Remember what matters.</em></h2>
            <p className="resolution-prompt">“Build something that helps people read more and remember it.”</p>
          </div>
          <div className="resolution-pillars">
            <article><span>01 / FIND YOUR WAY IN</span><h3>More reading, less pressure.</h3><p>Begin with a real curiosity, then meet books that make you want to keep turning pages. A gentle rhythm helps reading find room in an ordinary day.</p></article>
            <article><span>02 / LET IDEAS STAY</span><h3>Remember in your own words.</h3><p>Pause with what surprised you, connect it to your life, and keep the questions worth returning to. Reflection makes reading more than pages finished.</p></article>
          </div>
        </section>
      </main>
      <footer className="landing-footer"><span>Page &amp; Pause</span><span>Curiosity over popularity · Enjoyment over obligation</span><span>Sarvam Year-End Hackathon · Resolution 01</span></footer>
    </div>
  );
}

function Discovery({ state, update, go }: { state: DemoState; update: (partial: Partial<DemoState>) => void; go: (path: string) => void }) {
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [language, setLanguage] = useState("English");
  const [adaptiveQuestion, setAdaptiveQuestion] = useState<string>("");
  const [lastAck, setLastAck] = useState<string>("");
  const [extracted, setExtracted] = useState<Partial<DiscoveryTurnResponse["extractedPreferences"]>>({});
  const [validationNote, setValidationNote] = useState<string>("");
  const questionIndex = state.answers.length;
  const fallbackQuestions = [
    "Forget books for a moment. What is something about the world that you genuinely want to understand?",
    getAdaptiveQuestion(state.answers[0]?.answer ?? ""),
    "When you meet a new idea, what helps it stay with you?",
    "What can sometimes make reading feel harder to begin or return to?",
    "What amount of quiet reading time could feel kind to you on an ordinary day?",
  ];
  const suggestions = [
    ["Why do people remember certain moments?", "How do places shape the way we live?", "How does the natural world fit together?"],
    ["A story I heard", "Something I noticed", "An experience of my own"],
    ["A vivid story", "A clear explanation", "A question to sit with"],
    ["Finding the right book", "Finding a quiet moment", "Knowing where to start"],
    ["Just a few minutes", "Around ten minutes", "Whenever the moment appears"],
  ];
  const activeQuestion =
    editing !== null
      ? state.answers[editing]?.question
      : adaptiveQuestion || fallbackQuestions[Math.min(questionIndex, fallbackQuestions.length - 1)];

  useEffect(() => {
    setDraft(editing !== null ? state.answers[editing]?.answer ?? "" : "");
  }, [editing, questionIndex]);

  const saveAnswer = async (answer: string) => {
    if (!answer.trim() || loading) return;
    if (editing !== null) {
      const next = [...state.answers];
      next[editing] = { ...next[editing], answer: answer.trim() };
      update({ answers: next });
      setEditing(null);
      toast.success("Your thought has been updated.");
      return;
    }

    setLoading(true);
    const trimmed = answer.trim();
    const nextAnswers = [...state.answers, { question: activeQuestion, answer: trimmed }];

    try {
      const res = await runAdaptiveDiscoveryTurnClient({
        history: state.answers,
        currentQuestion: activeQuestion,
        answer: trimmed,
        languageCode: languageLabelToCode(language),
        currentPreferences: extracted,
      });

      setLastAck(res.acknowledgement);
      setExtracted(res.extractedPreferences);
      setValidationNote(
        res.fallback
          ? "Using local fallback question"
          : res.validation.valid
            ? `Validated response · ${res.model}`
            : `Repaired fields: ${res.validation.repairedFields.join(", ")}`,
      );

      const baseDNA = getActiveReadingDNA(state);
      const prevEvidence = baseDNA.evidence ?? [];
      const seenEv = new Set(prevEvidence.map((e) => `${e.category}:${e.value.toLowerCase()}`));
      const newEvidence: DNAEvidenceItem[] = (res.extractedPreferences.evidenceItems ?? [])
        .filter((e) => !seenEv.has(`${e.category}:${e.value.toLowerCase()}`))
        .map((e) => ({
          id: crypto.randomUUID(),
          category: e.category,
          value: e.value,
          quote: e.quote || trimmed.slice(0, 120),
          status: e.status,
          source: "discovery" as const,
          updatedAt: new Date().toISOString(),
        }));

      const nextDNA: ReadingDNA = {
        ...baseDNA,
        interests: res.extractedPreferences.interests.length
          ? res.extractedPreferences.interests
          : baseDNA.interests,
        motivations: res.extractedPreferences.motivations.length
          ? res.extractedPreferences.motivations
          : baseDNA.motivations,
        emotions: res.extractedPreferences.emotions?.length
          ? res.extractedPreferences.emotions
          : baseDNA.emotions,
        aspirations: res.extractedPreferences.aspirations?.length
          ? res.extractedPreferences.aspirations
          : baseDNA.aspirations,
        preferredStyle: res.extractedPreferences.preferredStyle || baseDNA.preferredStyle,
        readingExperience: res.extractedPreferences.readingExperience ?? baseDNA.readingExperience,
        dailyReadingMinutes: res.extractedPreferences.dailyReadingMinutes ?? baseDNA.dailyReadingMinutes,
        readingBarriers: res.extractedPreferences.readingBarriers.length
          ? res.extractedPreferences.readingBarriers
          : baseDNA.readingBarriers,
        tonePreference: res.extractedPreferences.tonePreference || baseDNA.tonePreference,
        preferredLanguage: res.languageCode || baseDNA.preferredLanguage,
        bookLanguage: baseDNA.bookLanguage || "en-IN",
        evidence: [...prevEvidence, ...newEvidence].slice(-18),
        updatedAt: new Date().toISOString(),
      };

      if (res.readyForPortrait || nextAnswers.length >= 5) {
        update({
          answers: nextAnswers,
          interestTags: nextDNA.interests,
          readingDNA: nextDNA,
          dailyGoalMinutes: nextDNA.dailyReadingMinutes,
          profileComplete: true,
          portraitGeneratedByAI: false,
        });
        setLoading(false);
        toast.success("Your Reading DNA is ready.");
        go("/portrait");
        return;
      }

      const rawNext = (res.nextQuestion || "").trim();
      const nextQ =
        rawNext && rawNext.toLowerCase() !== activeQuestion.trim().toLowerCase()
          ? rawNext
          : fallbackQuestions[Math.min(nextAnswers.length, fallbackQuestions.length - 1)];
      setAdaptiveQuestion(nextQ);
      update({
        answers: nextAnswers,
        interestTags: nextDNA.interests,
        readingDNA: nextDNA,
        dailyGoalMinutes: nextDNA.dailyReadingMinutes,
      });
      toast.success("Saved — moving to your next question.");
    } catch {
      await mockServices.acknowledgeDiscoveryTurn();
      if (nextAnswers.length >= 5) {
        update({ answers: nextAnswers, profileComplete: true, portraitGeneratedByAI: false });
        setLoading(false);
        toast.success("Your Reading DNA is ready.");
        go("/portrait");
        return;
      }
      setAdaptiveQuestion(fallbackQuestions[Math.min(nextAnswers.length, 4)]);
      update({ answers: nextAnswers });
      toast.info("Saved locally — here’s the next question.");
    }

    setDraft("");
    setLoading(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void saveAnswer(draft);
  };
  const skip = () => void saveAnswer("I’d rather leave this open for now.");

  return (
    <main className="discovery-page page-frame">
      <button className="back-link" onClick={() => go("/")}><ArrowLeft size={15} /> Back to the beginning</button>
      <div className="discovery-topline"><SectionLabel number="01">Adaptive conversation</SectionLabel><span className="demo-label"><span /> Sarvam 105B context · Saaras + Bulbul</span></div>
      <div className="discovery-layout">
        <section className="discovery-main">
          <div className="conversation-progress" aria-label={`Question ${Math.min(questionIndex + 1, 5)} of 5`}>
            <span className="progress-caption">{editing !== null ? "Making a small change" : `Adaptive discovery · ${Math.min(questionIndex + 1, 5)} of 5`}</span>
            <div className="progress-line"><span style={{ width: `${editing !== null ? (editing + 1) * 20 : Math.max(10, questionIndex * 20)}%` }} /></div>
          </div>
          {editing === null && state.answers.length >= 5 && (
            <div className="discovery-complete-banner">
              <span>You’ve already answered all 5 prompts.</span>
              <button type="button" className="text-link" onClick={() => go("/portrait")}>View Reading DNA <ArrowRight size={13} /></button>
            </div>
          )}
          {lastAck && editing === null && (
            <div className="discovery-ack">
              <Sparkles size={13} />
              <span>{lastAck}</span>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div key={`${editing ?? questionIndex}-${activeQuestion.slice(0, 12)}`} className="question-block" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .24 }}>
              <span className="question-icon"><Leaf size={19} /></span>
              <h1>{activeQuestion}</h1>
              <p className="question-aside">There’s no right answer. Every reply adapts the next question and shapes your Reading DNA.</p>
            </motion.div>
          </AnimatePresence>
          <form className="answer-form" onSubmit={submit}>
            <label htmlFor="discovery-answer" className="sr-only">Your response</label>
            <textarea
              id="discovery-answer"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void saveAnswer(draft);
                }
              }}
              placeholder="Start wherever your thoughts take you…"
              rows={4}
              maxLength={600}
            />
            <div className="input-meta">
              <span>{loading ? "Saving your thought and shaping the next question…" : validationNote || "Press Enter or Continue to move on · Shift+Enter for a new line"}</span>
              <span>{draft.length}/600</span>
            </div>
            <div className="answer-controls">
              <div className="left-controls">
                <label className="language-select"><span className="sr-only">Conversation language</span><select value={language} onChange={(e) => setLanguage(e.target.value)}>{SARVAM_LANGUAGES.map((lang) => <option key={lang.code} value={lang.label}>{lang.label} (talk)</option>)}</select></label>
                <label className="language-select"><span className="sr-only">Preferred book language</span><select value={getActiveReadingDNA(state).bookLanguage ?? "en-IN"} onChange={(e) => { const base = getActiveReadingDNA(state); update({ readingDNA: { ...base, bookLanguage: e.target.value, updatedAt: new Date().toISOString() } }); }}>{SARVAM_LANGUAGES.filter((l) => l.code !== "unknown").map((lang) => <option key={lang.code} value={lang.code}>{lang.label} (books)</option>)}</select></label>
              </div>
              <div className="right-controls">
                <button type="button" className="skip-button" onClick={skip} disabled={loading}>Skip for now</button>
                <button type="submit" className="button-primary button-send" disabled={!draft.trim() || loading}>{loading ? <><span className="button-wait" /> Thinking…</> : <>Continue <ArrowRight size={16} /></>}</button>
              </div>
            </div>
            <SarvamVoicePanel
              mode="discovery"
              language={language}
              textDraft={draft}
              resetKey={questionIndex}
              onTranscript={(transcript, code) => {
                setDraft(transcript);
                if (code && code !== "unknown") {
                  const label = languageCodeToLabel(code);
                  if (SARVAM_LANGUAGES.some((item) => item.label === label)) setLanguage(label);
                }
              }}
              context={{
                question: activeQuestion,
                answers: state.answers,
                interestTags: state.interestTags,
                catalogSummary: summarizeCatalog(books),
              }}
              voiceLabel="Speak"
              askLabel="Chat about this"
              enablePrism
              helperHint="This reply is just a side chat — tap below to save your answer and continue."
              afterReplyAction={
                <button type="button" className="button-primary reflection-save-btn" disabled={!draft.trim() || loading} onClick={() => void saveAnswer(draft)}>
                  {loading ? <><span className="button-wait" /> Thinking…</> : <>Save &amp; next question <ArrowRight size={14} /></>}
                </button>
              }
              compact
            />
          </form>
          {editing === null && suggestions[questionIndex] && <div className="suggestion-area"><span className="suggestion-heading">If a starting point helps</span><div className="suggestions">{suggestions[questionIndex].map((suggestion) => <button key={suggestion} className="suggestion-chip" onClick={() => setDraft(suggestion)}>{suggestion}</button>)}</div></div>}
          {editing !== null && <button className="text-link cancel-edit" onClick={() => setEditing(null)}>Leave it as it was</button>}
        </section>
        <aside className="conversation-aside-panel">
          <div className="aside-illustration"><LeafLine /><span className="aside-sun">✳</span></div>
          <p className="aside-quote">“You don’t have to know what you’re looking for yet.”</p>
          <span className="aside-attribution">Just bring a little curiosity.</span>
          {(extracted.interests?.length || extracted.preferredStyle || extracted.readingBarriers?.length || extracted.dailyReadingMinutes) ? (
            <div className="extracted-dna-box">
              <span className="suggestion-heading">Emerging Reading DNA</span>
              {extracted.interests && extracted.interests.length > 0 && (
                <div className="extracted-pills">{extracted.interests.map((tag) => <span key={tag}>{tag}</span>)}</div>
              )}
              {extracted.preferredStyle && <p><b>Style:</b> {extracted.preferredStyle}</p>}
              {extracted.dailyReadingMinutes && <p><b>Pace:</b> ~{extracted.dailyReadingMinutes} min/day</p>}
              {extracted.readingBarriers && extracted.readingBarriers.length > 0 && <p><b>Avoid:</b> {extracted.readingBarriers.join(", ")}</p>}
              {extracted.emotions && extracted.emotions.length > 0 && <p><b>Mood:</b> {extracted.emotions.join(", ")}</p>}
            </div>
          ) : null}
          <EvidencePanel
            compact
            title="Live extracted evidence"
            items={getActiveReadingDNA(state).evidence ?? []}
            onSetStatus={(id, status) => {
              const base = getActiveReadingDNA(state);
              const nextEv = (base.evidence ?? []).map((item) => item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item);
              update({ readingDNA: { ...base, evidence: nextEv, updatedAt: new Date().toISOString() } });
            }}
          />
          {state.answers.length > 0 && <div className="previous-answers"><span className="suggestion-heading">Your thoughts so far</span>{state.answers.map((item, index) => <div className="previous-answer" key={`${index}-${item.question}`}><span>{item.question}</span><p>{item.answer}</p><button onClick={() => setEditing(index)} aria-label={`Edit answer ${index + 1}`}><Pencil size={12} /> Edit</button></div>)}</div>}
          <div className="privacy-note"><span className="privacy-mark"><Check size={13} /></span><span>Your answers and Reading DNA stay in this browser and can be edited or cleared any time.</span></div>
        </aside>
      </div>
    </main>
  );
}

function CuriosityMap({ tags }: { tags: string[] }) {
  const positions = [
    { x: 64, y: 75 }, { x: 156, y: 42 }, { x: 225, y: 95 }, { x: 119, y: 150 },
    { x: 250, y: 183 }, { x: 52, y: 207 }, { x: 181, y: 246 }, { x: 97, y: 264 },
  ];
  const shown = tags.length ? tags : ["A question", "A new direction", "A small beginning"];
  return (
    <svg className="curiosity-map" viewBox="0 0 300 310" role="img" aria-label="A growing map of connected interests">
      <path d="M52 207C87 170 102 145 119 150S149 104 156 42M119 150c43-4 66-35 106-55m-106 55c42 30 77 34 131 33m-131-33c-22 38-35 72-67 57m15 0c39 31 72 38 129 39m-129-39 45 57" fill="none" stroke="#98a68c" strokeWidth="1.35" strokeLinecap="round" />
      {positions.slice(0, Math.max(3, Math.min(shown.length, positions.length))).map((point, index) => <g key={index}><circle cx={point.x} cy={point.y} r={index === 0 ? 8 : 5.5} fill={index % 3 === 0 ? "#c58b52" : "#7b9278"} /><circle cx={point.x} cy={point.y} r={index === 0 ? 14 : 10} fill="none" stroke="#c7d0bf" strokeWidth=".8" /></g>)}
      <text x="156" y="42" className="map-label">{shown[0] ?? "Curiosity"}</text>
      <text x="222" y="105" className="map-label">{shown[1] ?? "Connection"}</text>
      <text x="193" y="247" className="map-label">{shown[2] ?? "Possibility"}</text>
      <path d="M208 23c8-13 19-13 23-2-8 7-15 7-23 2Zm6 0c-8-12-19-12-22-3 8 7 15 7 22 3Z" fill="#8a9b7f" opacity=".75" />
    </svg>
  );
}

function getPortraitTitle(state: DemoState) {
  if (state.portraitTitle?.trim()) return state.portraitTitle.trim();
  const first = (state.answers[0]?.answer ?? "").toLowerCase();
  if (/tree|plant|nature|climate|ocean|animal|earth|garden|forest/.test(first)) return "The Living Observer";
  if (/people|history|culture|community|society|story/.test(first)) return "The Human Thread-Finder";
  return "The Curious Builder";
}

function Portrait({ state, update, go }: { state: DemoState; update: (partial: Partial<DemoState>) => void; go: (path: string) => void }) {
  const activeDNA = getActiveReadingDNA(state);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(activeDNA.note);
  const [identityDraft, setIdentityDraft] = useState(activeDNA.readingIdentity);
  const [styleDraft, setStyleDraft] = useState(activeDNA.preferredStyle);
  const [expDraft, setExpDraft] = useState<ReadingExperience>(activeDNA.readingExperience);
  const [minutesDraft, setMinutesDraft] = useState(activeDNA.dailyReadingMinutes);
  const [motivationsDraft, setMotivationsDraft] = useState(activeDNA.motivations.join(", "));
  const [barriersDraft, setBarriersDraft] = useState(activeDNA.readingBarriers.join(", "));
  const [langDraft, setLangDraft] = useState(activeDNA.preferredLanguage);
  const [generating, setGenerating] = useState(false);
  const title = activeDNA.readingIdentity || getPortraitTitle(state);

  const syncDraftsFromDNA = (dna: ReadingDNA) => {
    setNote(dna.note);
    setIdentityDraft(dna.readingIdentity);
    setStyleDraft(dna.preferredStyle);
    setExpDraft(dna.readingExperience);
    setMinutesDraft(dna.dailyReadingMinutes);
    setMotivationsDraft(dna.motivations.join(", "));
    setBarriersDraft(dna.readingBarriers.join(", "));
    setLangDraft(dna.preferredLanguage);
  };

  const generateWithAI = async () => {
    if (!state.answers.length || generating) return;
    setGenerating(true);
    try {
      const portrait = await generatePortraitClient({
        answers: state.answers,
        preferredLanguage: activeDNA.preferredLanguage,
        extractedPreferences: activeDNA,
        previousVersion: activeDNA.version,
      });
      const dna: ReadingDNA = portrait.readingDNA ?? {
        ...activeDNA,
        readingIdentity: portrait.title,
        note: portrait.note,
        interests: portrait.interestTags,
        readingStyle: portrait.readingStyle,
        firstStep: portrait.firstStep,
        searchQueries: portrait.searchQueries,
        preferredLanguage: portrait.languageCode,
        version: activeDNA.version + 1,
        updatedAt: new Date().toISOString(),
      };
      update({
        readingDNA: dna,
        portraitTitle: dna.readingIdentity,
        portraitNote: dna.note,
        interestTags: dna.interests,
        readingStyle: dna.readingStyle,
        firstStep: dna.firstStep,
        searchQueries: dna.searchQueries,
        dailyGoalMinutes: dna.dailyReadingMinutes,
        portraitGeneratedByAI: true,
      });
      syncDraftsFromDNA(dna);
      toast.success(`Reading DNA v${dna.version} shaped with Sarvam 105B.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not refresh Reading DNA right now.");
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    if (state.answers.length > 0 && !state.portraitGeneratedByAI) {
      void generateWithAI();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleInterest = (tag: string) => {
    const exists = state.interestTags.includes(tag);
    const nextInterests = exists ? state.interestTags.filter((x) => x !== tag) : [...state.interestTags, tag];
    update({
      interestTags: nextInterests,
      readingDNA: { ...activeDNA, interests: nextInterests, updatedAt: new Date().toISOString() },
    });
  };

  const saveDNAEdit = () => {
    const nextInterests = state.interestTags.length ? state.interestTags : activeDNA.interests;
    const nextMotivations = motivationsDraft.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4);
    const nextBarriers = barriersDraft.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4);
    const added = nextInterests.filter((t) => !activeDNA.interests.includes(t));
    const removed = activeDNA.interests.filter((t) => !nextInterests.includes(t));
    const changed: string[] = [];
    if ((styleDraft.trim() || activeDNA.preferredStyle) !== activeDNA.preferredStyle) changed.push(`style → ${styleDraft.trim()}`);
    if (expDraft !== activeDNA.readingExperience) changed.push(`experience → ${expDraft}`);
    if (Math.max(5, Math.min(120, Number(minutesDraft) || 10)) !== activeDNA.dailyReadingMinutes) changed.push(`pace → ${minutesDraft}m/day`);
    const revision: DNARevision = {
      version: activeDNA.version + 1,
      at: new Date().toISOString(),
      source: "manual",
      summary: "Edited your Reading DNA preferences directly.",
      added,
      changed,
      removed,
    };
    const nextDNA: ReadingDNA = {
      ...activeDNA,
      readingIdentity: identityDraft.trim() || activeDNA.readingIdentity,
      note: note.trim() || createInitialState().portraitNote,
      interests: nextInterests,
      preferredStyle: styleDraft.trim() || activeDNA.preferredStyle,
      readingExperience: expDraft,
      dailyReadingMinutes: Math.max(5, Math.min(120, Number(minutesDraft) || 10)),
      motivations: nextMotivations,
      readingBarriers: nextBarriers,
      preferredLanguage: langDraft,
      revisions: [revision, ...(activeDNA.revisions ?? [])].slice(0, 12),
      version: activeDNA.version + 1,
      updatedAt: new Date().toISOString(),
    };
    update({
      readingDNA: nextDNA,
      portraitTitle: nextDNA.readingIdentity,
      portraitNote: nextDNA.note,
      dailyGoalMinutes: nextDNA.dailyReadingMinutes,
    });
    setEditing(false);
    toast.success(`Reading DNA saved (v${nextDNA.version}).`);
  };

  return (
    <main className="portrait-page page-frame">
      <button className="back-link" onClick={() => go("/discover")}><ArrowLeft size={15} /> Back to your conversation</button>
      <div className="discovery-topline"><SectionLabel number="02">Reading DNA · v{activeDNA.version}</SectionLabel><span className="demo-label"><span /> {generating ? "Shaping with Sarvam 105B…" : state.portraitGeneratedByAI ? "Crafted by Sarvam 105B" : "A starting point, not a label"}</span></div>
      <div className="portrait-intro"><span className="portrait-overline"><Sparkles size={14} /> Your editable Reading DNA</span><h1>{title}<span className="portrait-period">.</span></h1><p>{activeDNA.note}</p></div>
      <div className="portrait-feature">
        <div className="portrait-map-panel"><div className="map-heading"><span>YOUR LIVING CURIOSITY MAP</span><span>V{activeDNA.version} — GROWING</span></div><CuriosityMap tags={state.interestTags} /><div className="map-caption"><Leaf size={14} /><span>Your interests can shift and branch as you do.</span></div></div>
        <div className="portrait-notes">
          <div className="portrait-section-head"><span className="eyebrow">THE THREADS WE HEARD</span><div className="portrait-head-actions">{state.answers.length > 0 && <button className="text-link" disabled={generating} onClick={() => void generateWithAI()}><RefreshCw size={12} /> {generating ? "Refreshing…" : "Refresh with AI"}</button>}<button className="text-link" onClick={() => { syncDraftsFromDNA(activeDNA); setEditing(true); }}><Pencil size={13} /> Edit Reading DNA</button></div></div>
          <h2>Things that seem to draw you in</h2>
          <div className="interest-list">{state.interestTags.map((tag) => <span className="interest-pill" key={tag}><span />{tag}</span>)}</div>
          <div className="dna-meta-grid">
            <div><span>STYLE</span><p>{activeDNA.preferredStyle}</p></div>
            <div><span>EXPERIENCE</span><p>{activeDNA.readingExperience}</p></div>
            <div><span>DAILY PACE</span><p>{activeDNA.dailyReadingMinutes} min / day</p></div>
            <div><span>LANGUAGE</span><p>{languageCodeToLabel(activeDNA.preferredLanguage)}</p></div>
            {activeDNA.motivations.length > 0 && <div><span>MOTIVATIONS</span><p>{activeDNA.motivations.join(" · ")}</p></div>}
            {activeDNA.readingBarriers.length > 0 && <div><span>AVOID / BARRIERS</span><p>{activeDNA.readingBarriers.join(" · ")}</p></div>}
          </div>
          <div className="evidence-note"><span className="evidence-mark">“</span><div><span>From your own words</span><p>{state.answers[0]?.answer ? `“${state.answers[0].answer}”` : "You gave yourself permission to leave a question open."}</p></div></div>
          <div className="portrait-observations"><div><span>HOW YOU MIGHT LIKE TO READ</span><p>{activeDNA.readingStyle}</p></div><div><span>A GENTLE FIRST STEP</span><p>{activeDNA.firstStep}</p></div></div>
        </div>
      </div>
      <EvidencePanel
        items={activeDNA.evidence ?? []}
        onSetStatus={(id, status) => {
          const nextEv = (activeDNA.evidence ?? []).map((item) => item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item);
          update({ readingDNA: { ...activeDNA, evidence: nextEv, updatedAt: new Date().toISOString() } });
        }}
      />
      <RevisionHistoryPanel revisions={activeDNA.revisions ?? []} />
      <div className="portrait-bottom"><p>Reading DNA is an editable preference sketch, not a psychological test. Keep what feels true; change what doesn’t.</p><div className="portrait-bottom-actions"><button className="button-dark-outline" onClick={() => { update({ answers: [], profileComplete: false, portraitGeneratedByAI: false }); go("/discover"); }}>Retake discovery</button><button className="button-primary" onClick={() => go("/explore")}>See what might meet you here <ArrowRight size={16} /></button></div></div>
      {editing && <div className="modal-backdrop" role="presentation" onClick={() => setEditing(false)}><section className="profile-modal" role="dialog" aria-modal="true" aria-labelledby="edit-portrait-title" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setEditing(false)} aria-label="Close"><X size={18} /></button><span className="eyebrow">EDIT READING DNA · V{activeDNA.version}</span><h2 id="edit-portrait-title">Keep what feels like you.</h2><p className="modal-copy">Every preference here directly shapes book search, ranking, and explanations.</p><label className="field-label" htmlFor="dna-identity">Reading identity</label><input id="dna-identity" className="modal-input" type="text" value={identityDraft} onChange={(e) => setIdentityDraft(e.target.value)} maxLength={64} /><div className="interest-options">{INTEREST_OPTIONS.map((tag) => <button key={tag} className={state.interestTags.includes(tag) ? "selected" : ""} onClick={() => toggleInterest(tag)}><span>{state.interestTags.includes(tag) ? <Check size={12} /> : <Plus size={12} />}</span>{tag}</button>)}</div><div className="dna-form-grid"><label className="field-label">Preferred style<input className="modal-input" type="text" value={styleDraft} onChange={(e) => setStyleDraft(e.target.value)} placeholder="e.g. practical storytelling" /></label><label className="field-label">Experience<select className="modal-input" value={expDraft} onChange={(e) => setExpDraft(e.target.value as ReadingExperience)}><option value="beginner">Beginner</option><option value="casual">Casual</option><option value="regular">Regular</option><option value="experienced">Experienced</option></select></label><label className="field-label">Daily minutes<input className="modal-input" type="number" min={5} max={120} value={minutesDraft} onChange={(e) => setMinutesDraft(Number(e.target.value))} /></label><label className="field-label">Language<select className="modal-input" value={langDraft} onChange={(e) => setLangDraft(e.target.value)}>{SARVAM_LANGUAGES.filter((l) => l.code !== "unknown").map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></label></div><label className="field-label">Motivations <span>comma-separated</span><input className="modal-input" type="text" value={motivationsDraft} onChange={(e) => setMotivationsDraft(e.target.value)} placeholder="e.g. build meaningful products, slow down" /></label><label className="field-label">Reading barriers <span>comma-separated</span><input className="modal-input" type="text" value={barriersDraft} onChange={(e) => setBarriersDraft(e.target.value)} placeholder="e.g. dense academic prose" /></label><label className="field-label" htmlFor="portrait-note">A note to yourself</label><textarea id="portrait-note" className="modal-textarea" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={320} /><div className="modal-actions"><button className="text-link" onClick={() => setEditing(false)}>Cancel</button><button className="button-primary" onClick={saveDNAEdit}>Save Reading DNA <Check size={15} /></button></div></section></div>}
    </main>
  );
}

type ExploreProps = { state: DemoState; update: (partial: Partial<DemoState>) => void; go: (path: string) => void };
function Explore({ state, update, go }: ExploreProps) {
  const [shelf, setShelf] = useState<Book[]>(books);
  const [loading, setLoading] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showComparison, setShowComparison] = useState(false);
  const [searchQuery, setSearchQuery] = useState(state.searchQueries?.[0] ?? "");
  const [searchingLive, setSearchingLive] = useState(false);
  const [liveLabel, setLiveLabel] = useState("");
  const [liveSources, setLiveSources] = useState<DiscoverBooksSources | null>(null);
  const [disagreeBook, setDisagreeBook] = useState<Book | null>(null);
  const [disagreeReason, setDisagreeReason] = useState("");
  const [disagreeNote, setDisagreeNote] = useState("");
  const [disagreeBusy, setDisagreeBusy] = useState(false);
  const [disagreeProposal, setDisagreeProposal] = useState<FeedbackAnalysisResponse | null>(null);
  const DISAGREE_REASONS = ["Too long for my pace", "Too theoretical / dense", "Not my topic", "Wrong writing style", "Already familiar"];
  const allBooks = useMemo(() => [...books, ...(state.discoveredBooks ?? [])], [state.discoveredBooks]);
  useEffect(() => { let alive = true; void mockServices.getBookShelf().then((items) => { if (alive) setShelf(items); }).finally(() => { if (alive) setLoading(false); }); return () => { alive = false; }; }, []);
  const runLiveSearch = async (event?: FormEvent) => {
    event?.preventDefault();
    if (searchingLive) return;
    setSearchingLive(true);
    try {
      const activeDNA = getActiveReadingDNA(state);
      const res = await discoverBooksLiveClient({
        query: searchQuery.trim() || undefined,
        interestTags: state.interestTags,
        readingDNA: activeDNA,
        excludeIds: state.rejectedBookIds ?? [],
        limit: 4,
      });
      if (res.books.length) {
        update({
          discoveredBooks: res.books,
          notPrioritizedBooks: res.notPrioritized ?? [],
        });
        setLiveLabel(res.query);
        setLiveSources(res.sources ?? null);
        toast.success(`Ranked ${res.books.length} books for “${res.query}”.`);
      } else {
        toast.info("No matching books found. Try another short phrase.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Live search unavailable right now.");
    } finally {
      setSearchingLive(false);
    }
  };
  const openDisagree = (book: Book) => {
    setDisagreeBook(book);
    setDisagreeReason("");
    setDisagreeNote("");
    setDisagreeProposal(null);
  };
  const analyzeDisagreement = async () => {
    if (!disagreeBook) return;
    const summaryReason = disagreeReason || disagreeNote.trim() || "Not the right fit right now";
    setDisagreeBusy(true);
    try {
      const res = await analyzeAuditionFeedbackClient({
        book: { title: disagreeBook.title, author: disagreeBook.author, form: disagreeBook.form, complexity: disagreeBook.complexity },
        reaction: summaryReason,
        topicFit: summaryReason.toLowerCase().includes("topic") ? "mismatch" : undefined,
        styleFit: summaryReason.toLowerCase().includes("style") ? "mismatch" : undefined,
        difficultyFit: summaryReason.toLowerCase().includes("dense") || summaryReason.toLowerCase().includes("theoretical") ? "too_hard" : undefined,
        note: disagreeNote.trim(),
        currentDNA: getActiveReadingDNA(state),
      });
      setDisagreeProposal(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not analyze disagreement right now.");
    } finally {
      setDisagreeBusy(false);
    }
  };
  const finishDisagreementAndRerank = async (applyDNAUpdate: boolean) => {
    if (!disagreeBook) return;
    const book = disagreeBook;
    const reasonText = [disagreeReason, disagreeNote.trim()].filter(Boolean).join(" — ") || "Not the right fit right now";
    const nextRejectedIds = Array.from(new Set([...(state.rejectedBookIds ?? []), book.id]));
    const nextHistory = [
      { bookId: book.id, title: book.title, author: book.author, reason: reasonText, at: new Date().toISOString() },
      ...(state.rejectedHistory ?? []),
    ].slice(0, 12);

    const baseDNA = getActiveReadingDNA(state);
    let nextDNA = baseDNA;
    let nextInterestTags = state.interestTags;

    if (applyDNAUpdate && disagreeProposal) {
      const pc = disagreeProposal.proposedChanges;
      const removeSet = new Set(pc.removeInterests.map((s) => s.toLowerCase()));
      const mergedInterests = Array.from(
        new Set([...baseDNA.interests.filter((i) => !removeSet.has(i.toLowerCase())), ...pc.addInterests]),
      ).slice(0, 6);
      const mergedBarriers = Array.from(new Set([...baseDNA.readingBarriers, ...pc.addBarriers])).slice(0, 4);
      const changed: string[] = [];
      if (pc.preferredStyle && pc.preferredStyle !== baseDNA.preferredStyle) changed.push(`style → ${pc.preferredStyle}`);
      if (pc.readingExperience && pc.readingExperience !== baseDNA.readingExperience) changed.push(`experience → ${pc.readingExperience}`);
      if (pc.tonePreference && pc.tonePreference !== baseDNA.tonePreference) changed.push(`tone → ${pc.tonePreference}`);
      const added = [
        ...pc.addInterests.filter((x) => !baseDNA.interests.includes(x)),
        ...pc.addBarriers.filter((x) => !baseDNA.readingBarriers.includes(x)).map((b) => `barrier: ${b}`),
      ];
      const revision: DNARevision = {
        version: baseDNA.version + 1,
        at: new Date().toISOString(),
        source: "audition",
        summary: `Refined after disagreeing with “${book.title}”: ${reasonText}.`,
        added,
        changed,
        removed: pc.removeInterests,
      };
      const newEvidence: DNAEvidenceItem = {
        id: crypto.randomUUID(),
        category: pc.addBarriers.length ? "barrier" : "style",
        value: pc.addBarriers[0] || pc.preferredStyle || reasonText.slice(0, 42),
        quote: `Disagreed with ${book.title}: ${reasonText}`.slice(0, 140),
        status: "confirmed",
        source: "audition",
        updatedAt: new Date().toISOString(),
      };
      nextDNA = {
        ...baseDNA,
        interests: mergedInterests,
        readingBarriers: mergedBarriers,
        preferredStyle: pc.preferredStyle || baseDNA.preferredStyle,
        readingExperience: pc.readingExperience ?? baseDNA.readingExperience,
        tonePreference: pc.tonePreference || baseDNA.tonePreference,
        evidence: [...(baseDNA.evidence ?? []), newEvidence].slice(-18),
        revisions: [revision, ...(baseDNA.revisions ?? [])].slice(0, 12),
        version: baseDNA.version + 1,
        updatedAt: new Date().toISOString(),
      };
      nextInterestTags = mergedInterests;
    }

    setDisagreeBusy(true);
    update({
      rejectedBookIds: nextRejectedIds,
      rejectedHistory: nextHistory,
      readingDNA: nextDNA,
      interestTags: nextInterestTags,
    });

    try {
      const res = await discoverBooksLiveClient({
        query: searchQuery.trim() || liveLabel || undefined,
        interestTags: nextInterestTags,
        readingDNA: nextDNA,
        excludeIds: nextRejectedIds,
        limit: 4,
      });
      update({
        discoveredBooks: res.books,
        notPrioritizedBooks: res.notPrioritized ?? [],
        rejectedBookIds: nextRejectedIds,
        rejectedHistory: nextHistory,
        readingDNA: nextDNA,
        interestTags: nextInterestTags,
      });
      toast.success(
        applyDNAUpdate
          ? `Reading DNA updated to v${nextDNA.version} & re-ranked alternatives without “${book.title}”.`
          : `Excluded “${book.title}” and re-ranked alternatives.`,
      );
    } catch {
      toast.info(`Excluded “${book.title}” locally.`);
    } finally {
      setDisagreeBusy(false);
      setDisagreeBook(null);
      setDisagreeProposal(null);
    }
  };
  const toggleCompare = (id: string) => setCompareIds((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length >= 3 ? (toast.info("Compare up to three books at a time."), current) : [...current, id]);
  const saved = (id: string) => state.savedBookIds.includes(id);
  const toggleSave = (id: string) => update({ savedBookIds: saved(id) ? state.savedBookIds.filter((x) => x !== id) : [...state.savedBookIds, id] });
  const grouped = useMemo(() => {
    const entries = [
      { title: "For the questions you haven't asked yet", note: "A gentle doorway into living systems and the ties between us.", ids: ["braiding-sweetgrass", "hidden-life-of-trees"] },
      { title: "For the things you want to build", note: "Small invitations to follow an idea toward something real.", ids: ["creative-act", "art-of-noticing"] },
      { title: "A little outside your usual world", note: "A different angle on attention, time, and the days we have.", ids: ["four-thousand-weeks", "hidden-life-of-trees"] },
    ];
    return entries.map((entry) => ({ ...entry, items: entry.ids.map((id) => shelf.find((book) => book.id === id)).filter((book): book is Book => Boolean(book)) }));
  }, [shelf]);
  return (
    <main className="explore-page page-frame">
      <div className="shop-top"><div><SectionLabel number="03">A small, personal bookshop</SectionLabel><h1>Follow what <em>tugs at you.</em></h1><p>These are possibilities, not prescriptions. Wander a little; keep what speaks to you.</p></div><button className="profile-peek" onClick={() => go("/portrait")}><span><Sparkles size={14} /> YOUR THREADS</span><b>{state.interestTags.slice(0, 2).join(" · ") || "A curiosity, still unfolding"}</b><span className="profile-peek-link">Revisit your portrait <ArrowRight size={13} /></span></button></div>
      <form className="live-search-bar" onSubmit={(e) => void runLiveSearch(e)}>
        <Search size={15} />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search live books by curiosity (or leave blank to use your portrait)…"
          aria-label="Search books by curiosity"
        />
        <button type="submit" className="button-primary live-search-btn" disabled={searchingLive}>
          {searchingLive ? "Searching…" : "Find books"}
        </button>
      </form>
      <div className="shelf-note"><span className="shelf-leaf"><Leaf size={17} /></span><p>We brought a few books toward your curiosity.<br /><span>Search uses Google Books + Open Library + Token Factory.</span></p><button type="button" className="sarvam-mini-button" onClick={() => go("/research")}><Sparkles size={12} /> Deep Research &amp; Roadmap</button></div>
      {state.discoveredBooks && state.discoveredBooks.length > 0 && (
        <section className="shelf-section">
          <div className="shelf-heading">
            <div>
              <span className="shelf-index">PERSONALIZED · GOOGLE BOOKS + OPEN LIBRARY</span>
              <h2>{liveLabel ? `Ranked for “${liveLabel}”` : "Found for your curiosity"}</h2>
              <p>
                {liveSources
                  ? `Sources: ${liveSources.openLibrary.count} Open Library · ${liveSources.googleBooks.count} Google Books${liveSources.fallbackCount ? ` · ${liveSources.fallbackCount} verified catalogue` : ""} · ${liveSources.deduplicated} after deduplication.`
                  : "Ranked against your Reading DNA across interests, goals, style, difficulty, tone, and time."}
              </p>
            </div>
            <button type="button" className="text-link" onClick={() => { update({ discoveredBooks: [] }); setLiveLabel(""); setLiveSources(null); setSearchQuery(""); }}>Clear results <X size={13} /></button>
          </div>
          <div className="book-row">
            {state.discoveredBooks.map((book) => (
              <BookCard key={book.id} book={book} saved={saved(book.id)} compared={compareIds.includes(book.id)} onOpen={() => go(`/books/${book.id}`)} onSave={() => toggleSave(book.id)} onCompare={() => toggleCompare(book.id)} onDisagree={() => openDisagree(book)} />
            ))}
          </div>
          {disagreeBook && (
            <section className="disagree-panel" aria-label="Understand disagreement and update Reading DNA">
              <div className="disagree-panel-head">
                <div>
                  <span className="eyebrow">UNDERSTAND DISAGREEMENT · STEP {disagreeProposal ? "2 OF 2" : "1 OF 2"}</span>
                  <h3>Why isn’t <em>{disagreeBook.title}</em> the right fit?</h3>
                </div>
                <button type="button" className="modal-close" onClick={() => { setDisagreeBook(null); setDisagreeProposal(null); }} aria-label="Close disagreement panel"><X size={16} /></button>
              </div>
              <div className="reaction-options">
                {DISAGREE_REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    className={disagreeReason === reason ? "selected" : ""}
                    onClick={() => setDisagreeReason(reason)}
                  >
                    {disagreeReason === reason && <Check size={12} />} {reason}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="modal-input"
                value={disagreeNote}
                onChange={(e) => setDisagreeNote(e.target.value)}
                placeholder="Optional note (e.g. I prefer concrete stories over abstract theory)…"
                maxLength={240}
              />
              {!disagreeProposal ? (
                <div className="disagree-actions">
                  <button type="button" className="button-primary" disabled={disagreeBusy || (!disagreeReason && !disagreeNote.trim())} onClick={() => void analyzeDisagreement()}>
                    {disagreeBusy ? <><span className="button-wait" /> Understanding…</> : <><Sparkles size={14} /> Suggest Reading DNA update</>}
                  </button>
                  <button type="button" className="text-link" disabled={disagreeBusy} onClick={() => void finishDisagreementAndRerank(false)}>
                    Just hide &amp; re-rank
                  </button>
                </div>
              ) : (
                <div className="dna-proposal-card">
                  <span className="eyebrow">CONFIRM PREFERENCE CHANGES · {disagreeProposal.model.toUpperCase()}</span>
                  <p>{disagreeProposal.summary}</p>
                  <div className="dna-proposal-diffs">
                    {disagreeProposal.proposedChanges.addInterests.length > 0 && <span>+ Interests: {disagreeProposal.proposedChanges.addInterests.join(", ")}</span>}
                    {disagreeProposal.proposedChanges.removeInterests.length > 0 && <span>− Interests: {disagreeProposal.proposedChanges.removeInterests.join(", ")}</span>}
                    {disagreeProposal.proposedChanges.preferredStyle && <span>Style → {disagreeProposal.proposedChanges.preferredStyle}</span>}
                    {disagreeProposal.proposedChanges.readingExperience && <span>Experience → {disagreeProposal.proposedChanges.readingExperience}</span>}
                    {disagreeProposal.proposedChanges.addBarriers.length > 0 && <span>+ Barrier: {disagreeProposal.proposedChanges.addBarriers.join(", ")}</span>}
                    {disagreeProposal.proposedChanges.tonePreference && <span>Tone → {disagreeProposal.proposedChanges.tonePreference}</span>}
                  </div>
                  <div className="disagree-actions">
                    <button type="button" className="button-primary reflection-save-btn" disabled={disagreeBusy} onClick={() => void finishDisagreementAndRerank(true)}>
                      {disagreeBusy ? <><span className="button-wait" /> Updating…</> : <><Check size={13} /> Approve update &amp; re-rank</>}
                    </button>
                    <button type="button" className="sarvam-mini-button" disabled={disagreeBusy} onClick={() => void finishDisagreementAndRerank(false)}>
                      Skip DNA update, just hide
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
          {state.notPrioritizedBooks && state.notPrioritizedBooks.length > 0 && (
            <div className="not-prioritized-box">
              <span className="eyebrow">WHY THESE WEREN’T PRIORITIZED</span>
              <div className="not-prioritized-list">
                {state.notPrioritizedBooks.map((item) => (
                  <div key={item.id}>
                    <strong>{item.title}</strong> <span>by {item.author}</span>
                    <p>{item.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {state.rejectedHistory && state.rejectedHistory.length > 0 && (
            <div className="rejected-history-box">
              <span className="eyebrow">YOUR DISAGREEMENTS ({state.rejectedHistory.length})</span>
              <p>Excluded from re-ranking: {state.rejectedHistory.slice(0, 3).map((r) => `${r.title} (“${r.reason}”)`).join(" · ")}</p>
              <button type="button" className="text-link" onClick={() => { update({ rejectedBookIds: [], rejectedHistory: [] }); toast("Restored dismissed titles."); }}>Restore dismissed books</button>
            </div>
          )}
        </section>
      )}
      {loading ? <div className="loading-shelf"><span className="button-wait" /> Gathering a few possibilities…</div> : <>
        {compareIds.length > 0 && <div className="compare-tray"><div><span className="eyebrow">A CLOSER LOOK</span><p>{compareIds.length} of up to 3 selected to compare</p></div><div className="compare-titles">{compareIds.map((id) => <span key={id}>{bookById(id, allBooks).title}<button aria-label={`Remove ${bookById(id, allBooks).title} from comparison`} onClick={() => toggleCompare(id)}><X size={12} /></button></span>)}</div>{compareIds.length >= 2 && <button className="button-dark-outline" onClick={() => setShowComparison((value) => !value)}>{showComparison ? "Close comparison" : "Compare these"} <ArrowRight size={15} /></button>}</div>}
        {showComparison && compareIds.length >= 2 && <section className="comparison-panel" aria-label="Book comparison"><div className="comparison-heading"><div><span className="eyebrow">SIDE BY SIDE</span><h2>Different doors, different rooms.</h2></div><button className="modal-close" onClick={() => setShowComparison(false)} aria-label="Close comparison"><X size={17} /></button></div><div className="comparison-columns">{compareIds.map((id) => { const book = bookById(id, allBooks); return <article className="comparison-column" key={id}><BookCover book={book} /><h3>{book.title}</h3><span className="continue-author">{book.author}</span><div><span className="eyebrow">THE READING FEEL</span><p>{book.experience}</p></div><div><span className="eyebrow">A CAVEAT TO CONSIDER</span><p>{book.caveat}</p></div><button className="text-link" onClick={() => go(`/books/${book.id}`)}>Meet this book <ArrowRight size={13} /></button></article>; })}</div></section>}
        {grouped.map((group, groupIndex) => <section className="shelf-section" key={group.title}><div className="shelf-heading"><div><span className="shelf-index">{String(groupIndex + 1).padStart(2, "0")} / A DIRECTION</span><h2>{group.title}</h2><p>{group.note}</p></div><span className="shelf-flourish"><Leaf size={17} /></span></div><div className="book-row">{group.items.map((book) => <BookCard key={`${group.title}-${book.id}`} book={book} saved={saved(book.id)} compared={compareIds.includes(book.id)} onOpen={() => go(`/books/${book.id}`)} onSave={() => toggleSave(book.id)} onCompare={() => toggleCompare(book.id)} />)}</div></section>)}
        <section className="wild-card"><div className="wild-mark"><Sprout size={24} /></div><div><span className="eyebrow">A DIFFERENT KIND OF DISCOVERY</span><h2>Something not quite like you expected.</h2><p>Try a topic a little beyond the threads you already know. Curiosity can grow sideways.</p></div><button className="text-link" onClick={() => { go("/books/art-of-noticing"); }}>Take a small detour <ArrowRight size={15} /></button></section>
      </>}
      <p className="sample-disclaimer">Curated shelves are illustrative editorial picks; live search results come directly from Open Library. Covers load by ISBN where available.</p>
    </main>
  );
}

function BookCard({ book, saved, compared, onOpen, onSave, onCompare, onDisagree }: { book: Book; saved: boolean; compared: boolean; onOpen: () => void; onSave: () => void; onCompare: () => void; onDisagree?: () => void }) {
  const [showWhy, setShowWhy] = useState(false);
  const roleLabel =
    book.selectionRole === "primary"
      ? "Primary pick"
      : book.selectionRole === "exploration"
        ? "Outside your usual"
        : book.selectionRole === "alternative"
          ? "Alternative"
          : null;
  return (
    <article className="book-card">
      <button className="book-cover-button" onClick={onOpen} aria-label={`View details for ${book.title}`}><BookCover book={book} /></button>
      <div className="book-card-copy">
        {roleLabel && <span className={`role-badge role-${book.selectionRole}`}>{roleLabel}{book.estimatedDays ? ` · ~${book.estimatedDays}d` : ""}</span>}
        <span className="book-card-author">{book.author}</span>
        <button className="book-title-button" onClick={onOpen}>{book.title}</button>
        <p>{book.resonates}</p>
        <div className="book-card-meta"><span>{book.form.split(" · ")[0]}</span><span>{book.complexity.split(";")[0]}</span></div>
        <div className="book-card-actions"><button className="text-link" onClick={onOpen}>Meet this book <ArrowRight size={13} /></button><button className={`save-icon ${saved ? "saved" : ""}`} onClick={onSave} aria-label={saved ? `Remove ${book.title} from library` : `Save ${book.title} to library`}>{saved ? <BookMarked size={16} /> : <Bookmark size={16} />}</button></div>
        <div className="book-card-extra-actions">
          <button className={`compare-toggle ${compared ? "selected" : ""}`} onClick={onCompare}>{compared ? <Check size={12} /> : <Plus size={12} />} {compared ? "Comparing" : "Compare"}</button>
          <button type="button" className="why-toggle" onClick={() => setShowWhy((v) => !v)}>{showWhy ? "Hide why" : "Why this?"}</button>
          {onDisagree && <button type="button" className="disagree-toggle" onClick={onDisagree}>Not for me</button>}
        </div>
        {showWhy && (
          <div className="why-drawer">
            <p><b>Source:</b> {book.source === "google_books" ? "Google Books" : book.source === "openlibrary" ? "Open Library" : "Verified catalogue"}{book.pagesIsEstimate ? " (length estimated)" : ""}</p>
            <p><b>Caveat:</b> {book.caveat}</p>
            {book.rankFactors && (
              <p><b>Criteria:</b> Interests {book.rankFactors.interests}% · Style {book.rankFactors.style}% · Pace {book.rankFactors.time}% · Difficulty {book.rankFactors.difficulty}%</p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function BookDetail({ book, state, update, go }: { book: Book; state: DemoState; update: (partial: Partial<DemoState>) => void; go: (path: string) => void }) {
  const saved = state.savedBookIds.includes(book.id);
  const isCurrent = state.currentBookId === book.id;
  const readingStatus: ReadingStatus = state.libraryStatus?.[book.id] ?? (isCurrent ? "reading" : "want_to_read");
  const setStatus = (nextStatus: ReadingStatus) => {
    const nextSaved = saved ? state.savedBookIds : [...state.savedBookIds, book.id];
    update({
      savedBookIds: nextSaved,
      libraryStatus: { ...(state.libraryStatus ?? {}), [book.id]: nextStatus },
      ...(nextStatus === "reading" ? { currentBookId: book.id } : {}),
    });
    toast.success(`Marked “${book.title}” as ${READING_STATUS_LABELS[nextStatus]}.`);
  };
  const previewHref = book.previewUrl ?? book.googleBooksUrl ?? book.openLibraryUrl;
  return (
    <main className="book-detail-page page-frame">
      <button className="back-link" onClick={() => go("/explore")}><ArrowLeft size={15} /> Back to the bookshop</button>
      <div className="detail-layout"><div className="detail-cover-wrap"><BookCover book={book} className="detail-cover" priority /><span className="cover-caption">{isCurrent ? "Currently reading" : book.source === "google_books" ? "Google Books edition" : book.source === "openlibrary" ? "Open Library edition" : "Verified curated pick"}</span></div><div className="detail-copy"><span className="eyebrow">{book.shelf}</span><h1>{book.title}</h1><p className="detail-author">by {book.author} <span>·</span> {book.year}</p><p className="detail-intro">{book.description}</p><div className="metadata-line"><span>{book.form}</span><span>{book.complexity.split(";")[0]}</span>{book.rankFactors && <span>Interests · Style · Pace matched</span>}</div><div className="detail-main-actions"><button className="button-primary" onClick={() => go(`/audition/${book.id}`)}>Try a Book Audition <ArrowRight size={16} /></button><button className={`save-detail ${saved ? "saved" : ""}`} onClick={() => update({ savedBookIds: saved ? state.savedBookIds.filter((id) => id !== book.id) : [...state.savedBookIds, book.id] })}>{saved ? <BookMarked size={16} /> : <Bookmark size={16} />}{saved ? "In your library" : "Save for later"}</button><label className="status-select-wrap"><span className="sr-only">Reading status</span><select value={readingStatus} onChange={(e) => setStatus(e.target.value as ReadingStatus)}>{(Object.keys(READING_STATUS_LABELS) as ReadingStatus[]).map((k) => <option key={k} value={k}>{READING_STATUS_LABELS[k]}</option>)}</select></label>{previewHref && <a className="text-link" href={previewHref} target="_blank" rel="noreferrer">{book.previewAuthorized ? "Authorized preview" : "View edition"} <ExternalLink size={13} /></a>}</div><BookTranslateBar title={book.title} text={`${book.description} ${book.resonates}`} /><span className="metadata-honesty">{book.source === "openlibrary" ? "Edition metadata fetched live from Open Library." : book.source === "google_books" ? "Edition metadata fetched live from Google Books." : "Verified local catalogue entry. No unauthorized excerpt is reproduced."}</span></div></div>
      <div className="detail-reading-notes"><section><span className="eyebrow">WHY THIS MIGHT SPEAK TO YOU</span><p>{book.resonates}</p></section><section><span className="eyebrow">WHAT READING IT FEELS LIKE</span><p>{book.experience}</p></section><section><span className="eyebrow">A THOUGHTFUL CAVEAT</span><p>{book.caveat}</p></section><section><span className="eyebrow">STYLE &amp; PACE</span><p>{book.complexity}</p><p className="detail-meta-inline">{book.form}</p></section><section className="detail-question"><span className="eyebrow">A QUESTION WORTH KEEPING</span><p>“{book.question}”</p><button className="text-link" onClick={() => go("/reflect")}>Carry this to Reflection Studio <ArrowRight size={14} /></button></section></div>
    </main>
  );
}

function Audition({ book, state, update, go }: { book: Book; state: DemoState; update: (partial: Partial<DemoState>) => void; go: (path: string) => void }) {
  const prevFeedback = state.auditionFeedback?.[book.id];
  const [reaction, setReaction] = useState(prevFeedback?.reaction ?? state.feedback[book.id] ?? "");
  const [topicFit, setTopicFit] = useState<AuditionFeedbackEntry["topicFit"]>(prevFeedback?.topicFit);
  const [styleFit, setStyleFit] = useState<AuditionFeedbackEntry["styleFit"]>(prevFeedback?.styleFit);
  const [difficultyFit, setDifficultyFit] = useState<AuditionFeedbackEntry["difficultyFit"]>(prevFeedback?.difficultyFit);
  const [note, setNote] = useState(prevFeedback?.note ?? "");
  const [fontScale, setFontScale] = useState(1);
  const [warm, setWarm] = useState(false);
  const [analyzingDNA, setAnalyzingDNA] = useState(false);
  const [proposal, setProposal] = useState<FeedbackAnalysisResponse | null>(null);

  const persistFeedback = (override?: Partial<AuditionFeedbackEntry>) => {
    const entry: AuditionFeedbackEntry = {
      bookId: book.id,
      reaction: override?.reaction ?? reaction,
      topicFit: override?.topicFit ?? topicFit,
      styleFit: override?.styleFit ?? styleFit,
      difficultyFit: override?.difficultyFit ?? difficultyFit,
      note: override?.note ?? note,
      updatedAt: new Date().toISOString(),
    };
    update({
      feedback: { ...state.feedback, [book.id]: entry.reaction },
      auditionFeedback: { ...(state.auditionFeedback ?? {}), [book.id]: entry },
    });
  };

  const choose = (value: string) => {
    setReaction(value);
    persistFeedback({ reaction: value });
    toast.success("Your reaction is a useful discovery. No book is a wrong fit.");
  };

  const interpretFeedback = async () => {
    if (!reaction && !note.trim() && !topicFit && !styleFit && !difficultyFit) {
      toast.info("Choose a reaction or add a short note first.");
      return;
    }
    persistFeedback();
    setAnalyzingDNA(true);
    try {
      const res = await analyzeAuditionFeedbackClient({
        book: { title: book.title, author: book.author, form: book.form, complexity: book.complexity },
        reaction,
        topicFit,
        styleFit,
        difficultyFit,
        note: note.trim(),
        currentDNA: getActiveReadingDNA(state),
      });
      setProposal(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not interpret feedback right now.");
    } finally {
      setAnalyzingDNA(false);
    }
  };

  const applyProposedDNA = () => {
    if (!proposal) return;
    const base = getActiveReadingDNA(state);
    const removeSet = new Set(proposal.proposedChanges.removeInterests.map((s) => s.toLowerCase()));
    const mergedInterests = Array.from(
      new Set([
        ...base.interests.filter((i) => !removeSet.has(i.toLowerCase())),
        ...proposal.proposedChanges.addInterests,
      ]),
    ).slice(0, 6);
    const mergedBarriers = Array.from(
      new Set([...base.readingBarriers, ...proposal.proposedChanges.addBarriers]),
    ).slice(0, 4);

    const nextDNA: ReadingDNA = {
      ...base,
      interests: mergedInterests,
      readingBarriers: mergedBarriers,
      preferredStyle: proposal.proposedChanges.preferredStyle || base.preferredStyle,
      readingExperience: proposal.proposedChanges.readingExperience ?? base.readingExperience,
      tonePreference: proposal.proposedChanges.tonePreference || base.tonePreference,
      version: base.version + 1,
      updatedAt: new Date().toISOString(),
    };

    update({
      readingDNA: nextDNA,
      interestTags: nextDNA.interests,
    });
    setProposal(null);
    toast.success(`Reading DNA updated to v${nextDNA.version}.`);
  };

  const previewHref = book.previewUrl ?? book.googleBooksUrl ?? book.openLibraryUrl;

  return (
    <main className={`audition-page page-frame ${warm ? "audition-warm" : ""}`}>
      <button className="back-link" onClick={() => go(`/books/${book.id}`)}><ArrowLeft size={15} /> Back to {book.title}</button>
      <div className="discovery-topline"><SectionLabel number="04">Book Audition</SectionLabel><span className="demo-label"><span /> Original description · not a book excerpt</span></div>
      <div className="audition-heading"><div><span className="eyebrow">A QUIET FIRST IMPRESSION</span><h1>Spend a moment<br />with <em>{book.title}.</em></h1></div><div className="audition-tools"><button onClick={() => setFontScale((value) => value >= 1.2 ? .9 : +(value + .1).toFixed(1))} aria-label="Adjust text size">Aa <span>Text size</span></button><button onClick={() => setWarm((value) => !value)} aria-pressed={warm} aria-label="Toggle warm reading theme"><Moon size={15} /> <span>Warm page</span></button>{previewHref && <a className="sarvam-mini-button" href={previewHref} target="_blank" rel="noreferrer"><ExternalLink size={12} /> {book.previewAuthorized ? "Authorized preview" : "Edition"}</a>}</div></div>
      <div className="audition-reading-surface" style={{ "--reader-scale": fontScale } as CSSProperties}>
        <img src={AUDITION_IMAGE} alt="A book and tea on a sunlit reading table" className="audition-photo" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = AUDITION_FALLBACK; }} />
        <div className="audition-text"><span className="eyebrow">AN ORIGINAL ORIENTATION — NOT EXCERPTED TEXT</span><h2>{book.title}</h2><p className="audition-byline">A few thoughts on the kind of reading experience this book offers</p><div className="reader-rule" /><p>{book.description}</p><p>{book.experience}</p><BookTranslateBar title={book.title} text={`${book.description} ${book.experience}`} /><p className="reader-note">This app never fabricates book excerpts. Use the authorized preview link when available.</p><div className="reader-footer"><span>Take your time</span><span>01 / 01 · orientation</span></div></div>
      </div>
      <section className="audition-rubric">
        <span className="eyebrow">EVIDENCE-BASED AUDITION RUBRIC</span>
        <div className="rubric-grid">
          <div><b>Length &amp; commitment</b><span>{book.pages ? `${book.pages} pages (verified)` : "Edition-specific length (~280 est.)"} · ~{book.estimatedDays ?? Math.max(4, Math.ceil((book.pages ?? 280) / Math.max(6, Math.round((getActiveReadingDNA(state).dailyReadingMinutes || 15) * 1.15))))} days at {getActiveReadingDNA(state).dailyReadingMinutes} min/day</span></div>
          <div><b>Difficulty &amp; tone</b><span>{book.complexity.split(";")[0]} (labelled estimate)</span></div>
          <div><b>Topic &amp; style</b><span>{book.form} · Caveat: {book.caveat}</span></div>
          <div><b>Preview &amp; language</b><span>{book.previewAuthorized ? "Authorized preview link available" : "Edition metadata link only"} · No fabricated excerpt</span></div>
        </div>
      </section>
      <section className="reaction-section">
        <div className="reaction-heading"><div><span className="eyebrow">WHEN YOU’RE READY</span><h2>How did that experience feel?</h2><p>There’s no wrong reaction—even “not today” refines your Reading DNA.</p></div></div>
        <div className="reaction-options">{auditionReactions.map((option) => <button key={option} className={reaction === option ? "selected" : ""} onClick={() => choose(option)}>{reaction === option && <Check size={13} />}{option}</button>)}</div>
        <div className="structured-fit-grid">
          <label className="field-label">Topic fit<select className="modal-input" value={topicFit ?? ""} onChange={(e) => { const v = (e.target.value || undefined) as AuditionFeedbackEntry["topicFit"]; setTopicFit(v); persistFeedback({ topicFit: v }); }}><option value="">Unset</option><option value="match">Exciting match</option><option value="neutral">Neutral</option><option value="mismatch">Not my curiosity</option></select></label>
          <label className="field-label">Writing style<select className="modal-input" value={styleFit ?? ""} onChange={(e) => { const v = (e.target.value || undefined) as AuditionFeedbackEntry["styleFit"]; setStyleFit(v); persistFeedback({ styleFit: v }); }}><option value="">Unset</option><option value="match">Feels comfortable</option><option value="neutral">Okay</option><option value="mismatch">Doesn’t click</option></select></label>
          <label className="field-label">Difficulty<select className="modal-input" value={difficultyFit ?? ""} onChange={(e) => { const v = (e.target.value || undefined) as AuditionFeedbackEntry["difficultyFit"]; setDifficultyFit(v); persistFeedback({ difficultyFit: v }); }}><option value="">Unset</option><option value="too_easy">Too light</option><option value="just_right">Just right</option><option value="too_hard">Too dense</option></select></label>
        </div>
        <label htmlFor="audition-note" className="field-label">Anything else you noticed? <span>optional</span></label>
        <textarea id="audition-note" className="reflection-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="A word, a feeling, a question…" rows={3} />
        <div className="dna-update-bar">
          <button type="button" className="button-dark-outline" disabled={analyzingDNA} onClick={() => void interpretFeedback()}>
            <Sparkles size={14} /> {analyzingDNA ? "Interpreting feedback…" : "Refine my Reading DNA from this"}
          </button>
        </div>
        {proposal && (
          <div className="dna-proposal-card">
            <span className="eyebrow">SUGGESTED READING DNA UPDATE · {proposal.model.toUpperCase()}</span>
            <p>{proposal.summary}</p>
            <div className="dna-proposal-diffs">
              {proposal.proposedChanges.addInterests.length > 0 && <span>+ Interests: {proposal.proposedChanges.addInterests.join(", ")}</span>}
              {proposal.proposedChanges.removeInterests.length > 0 && <span>− Interests: {proposal.proposedChanges.removeInterests.join(", ")}</span>}
              {proposal.proposedChanges.preferredStyle && <span>Style → {proposal.proposedChanges.preferredStyle}</span>}
              {proposal.proposedChanges.readingExperience && <span>Experience → {proposal.proposedChanges.readingExperience}</span>}
              {proposal.proposedChanges.addBarriers.length > 0 && <span>+ Barrier: {proposal.proposedChanges.addBarriers.join(", ")}</span>}
              {proposal.proposedChanges.tonePreference && <span>Tone → {proposal.proposedChanges.tonePreference}</span>}
            </div>
            <div className="recall-review-row">
              <button type="button" className="sarvam-mini-button" onClick={() => setProposal(null)}>Keep current DNA</button>
              <button type="button" className="button-primary reflection-save-btn" onClick={applyProposedDNA}><Check size={13} /> Approve update</button>
            </div>
          </div>
        )}
        <SarvamVoicePanel mode="audition" language="Auto-detect" textDraft={note || reaction} onTranscript={(transcript) => setNote(transcript)} context={{ bookTitle: book.title, bookAuthor: book.author, interestTags: state.interestTags, catalogSummary: summarizeCatalog(books) }} voiceLabel="Speak your reaction" askLabel="Reflect with Sarvam" enablePrism compact />
        <div className="reaction-actions"><button className="text-link" onClick={() => { if (note.trim() && !window.confirm("Leave without keeping your note about this book?")) return; go("/explore"); }}>Try another direction <ArrowRight size={14} /></button><button className="button-primary" onClick={() => { persistFeedback(); if (!state.savedBookIds.includes(book.id)) update({ savedBookIds: [...state.savedBookIds, book.id], libraryStatus: { ...(state.libraryStatus ?? {}), [book.id]: "want_to_read" } }); if (note.trim()) update({ reflections: [{ id: crypto.randomUUID(), text: note.trim(), bookId: book.id, createdAt: new Date().toISOString() }, ...state.reflections] }); toast.success("The book is waiting in your library whenever you are."); go("/library"); }}>Keep this possibility <Bookmark size={15} /></button></div>
      </section>
    </main>
  );
}

function SanctuaryHome({ state, update, go }: ExploreProps) {
  const allBooks = [...books, ...(state.discoveredBooks ?? [])];
  const currentBook = bookById(state.currentBookId, allBooks);
  const goalProgress = Math.min(100, Math.round((state.dailyMinutes / Math.max(1, state.dailyGoalMinutes)) * 100));
  return (
    <main className="sanctuary-page page-frame">
      <div className="sanctuary-greeting"><div><span className="eyebrow"><span className="eyebrow-line" /> YOUR READING SANCTUARY</span><h1>Where will your curiosity<br /><em>take you today?</em></h1><p>{state.remindersEnabled && state.dailyMinutes === 0 ? "Gentle reminder: even five quiet minutes with a page counts today." : "A little time, whenever it feels right."}</p></div><div className="date-note"><span className="tiny-sun">✳</span><span>Make yourself at home.</span></div></div>
      <div className="home-editorial-grid"><section className="continue-reading"><div className="continue-header"><SectionLabel number="TODAY">A quiet invitation</SectionLabel><span className="gentle-status"><span /> Whenever you’re ready</span></div><div className="continue-book"><BookCover book={currentBook} /><div><span className="eyebrow">A BOOK YOU’RE EXPLORING</span><h2>{currentBook.title}</h2><p className="continue-author">{currentBook.author}</p><p className="continue-note">{currentBook.experience}</p><div className="reading-progress-label"><span>Where you left off</span><span>{state.readingProgress}%</span></div><div className="reading-progress-bar"><span style={{ width: `${state.readingProgress}%` }} /></div><button className="text-link" onClick={() => go(`/audition/${currentBook.id}`)}>Return to this book <ArrowRight size={14} /></button></div></div></section>
        <section className="daily-garden"><div className="daily-heading"><SectionLabel number="A GENTLE RHYTHM">Your reading garden</SectionLabel><Sprout size={18} /></div><div className="garden-growth"><div className="garden-stem"><span /><span /><span /></div><div><span className="daily-amount">{state.dailyMinutes}<small> / {state.dailyGoalMinutes} min</small></span><p>Today, at your own pace.</p></div></div><div className="reading-progress-bar goal-bar"><span style={{ width: `${goalProgress}%` }} /></div><button className="text-link" onClick={() => go("/journey")}>Open timer &amp; reading journey <ArrowRight size={14} /></button></section></div>
      <div className="home-lower-grid"><section className="home-discovery-prompt"><span className="eyebrow">A THREAD TO FOLLOW</span><h2>“{state.answers[0]?.answer ? state.answers[0].answer : "What have you been quietly curious about?"}”</h2><p>Your reading portrait is a sketch that can keep changing.</p><div className="home-thread-tags">{state.interestTags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div><button className="text-link" onClick={() => go("/portrait")}>Revisit your portrait <ArrowRight size={14} /></button></section><section className="home-new-path"><div className="new-path-mark"><Compass size={24} /></div><span className="eyebrow">A DIFFERENT DIRECTION</span><h2>A question you haven’t asked yet.</h2><p>Find something new—or explore a little outside the paths you know.</p><button className="button-dark-outline" onClick={() => go("/explore")}>Wander the bookshop <ArrowRight size={14} /></button></section></div>
      <section className="recent-reflections"><div><SectionLabel number="A MOMENT TO KEEP">Recent reflections</SectionLabel><h2>Ideas that stayed with you.</h2></div>{state.reflections.length ? <div className="recent-reflection-list">{state.reflections.slice(0, 2).map((item) => <p key={item.id}>“{item.text}” <span>{item.bookId ? bookById(item.bookId, allBooks).title : "A thought of your own"}</span></p>)}</div> : <button className="text-link" onClick={() => go("/reflect")}>Leave yourself a thought <ArrowRight size={14} /></button>}</section>
    </main>
  );
}

function Library({ state, update, go }: ExploreProps) {
  const [filter, setFilter] = useState<"all" | ReadingStatus>("all");
  const allBooks = [...books, ...(state.discoveredBooks ?? [])];
  const getStatus = (id: string): ReadingStatus => state.libraryStatus?.[id] ?? (state.currentBookId === id ? "reading" : "want_to_read");
  const savedAll = allBooks.filter((book) => state.savedBookIds.includes(book.id));
  const saved = filter === "all" ? savedAll : savedAll.filter((b) => getStatus(b.id) === filter);
  const setStatus = (id: string, nextStatus: ReadingStatus) => {
    update({
      libraryStatus: { ...(state.libraryStatus ?? {}), [id]: nextStatus },
      ...(nextStatus === "reading" ? { currentBookId: id } : {}),
    });
    toast.success(`Status saved: ${READING_STATUS_LABELS[nextStatus]}.`);
  };
  return (
    <main className="library-page page-frame"><div className="page-heading-row"><div><SectionLabel number="05">Your personal shelves</SectionLabel><h1>A place for <em>possibilities.</em></h1><p>Books can wait here until you feel like meeting them.</p></div><span className="library-count"><BookMarked size={17} /> {savedAll.length} {savedAll.length === 1 ? "book" : "books"}</span></div>
      {savedAll.length > 0 && (
        <div className="library-filters">
          {(["all", "want_to_read", "reading", "paused", "finished"] as const).map((key) => (
            <button key={key} className={filter === key ? "selected" : ""} onClick={() => setFilter(key)}>
              {key === "all" ? `All (${savedAll.length})` : `${READING_STATUS_LABELS[key]} (${savedAll.filter((b) => getStatus(b.id) === key).length})`}
            </button>
          ))}
        </div>
      )}
      {saved.length ? <div className="library-shelf">{saved.map((book) => <article className="library-book" key={book.id}><button className="library-cover-button" onClick={() => go(`/books/${book.id}`)}><BookCover book={book} /></button><div className="library-book-copy"><span className="eyebrow">{book.shelf}</span><h2>{book.title}</h2><p className="continue-author">{book.author}</p><p>{book.resonates}</p><div className="library-book-actions"><label className="status-select-wrap"><span className="sr-only">Reading status for {book.title}</span><select value={getStatus(book.id)} onChange={(e) => setStatus(book.id, e.target.value as ReadingStatus)}>{(Object.keys(READING_STATUS_LABELS) as ReadingStatus[]).map((k) => <option key={k} value={k}>{READING_STATUS_LABELS[k]}</option>)}</select></label><button className="text-link" onClick={() => go(`/books/${book.id}`)}>Get to know it <ArrowRight size={14} /></button><button className="text-link muted-action" onClick={() => go(`/audition/${book.id}`)}>Book Audition <ArrowRight size={13} /></button><button className="remove-saved" onClick={() => { update({ savedBookIds: state.savedBookIds.filter((id) => id !== book.id) }); toast("Removed from your shelves."); }}><Trash2 size={14} /> Remove</button></div></div></article>)}</div> : <div className="empty-shelf"><div className="empty-mark"><BookOpen size={27} /></div><span className="eyebrow">AN OPEN PAGE</span><h2>{savedAll.length ? "No books with this status yet." : "Your shelves are ready when you are."}</h2><p>{savedAll.length ? "Switch the filter above to see the rest of your library." : "Explore a few thoughtful possibilities, then save the ones you’d like to return to. Nothing needs to be decided today."}</p><button className="button-primary" onClick={() => savedAll.length ? setFilter("all") : go("/explore")}>{savedAll.length ? "Show all saved books" : "Explore a little"} <ArrowRight size={15} /></button></div>}
    </main>
  );
}

function ReflectionStudio({ state, update, go }: { state: DemoState; update: (partial: Partial<DemoState>) => void; go: (path: string) => void }) {
  const DRAFT_KEY = "readcompass-reflect-draft-v1";
  const [draft, setDraft] = useState(() => {
    try { return window.localStorage.getItem(DRAFT_KEY) ?? ""; } catch { return ""; }
  });
  const [selectedBook, setSelectedBook] = useState(state.currentBookId || "");
  const [language, setLanguage] = useState("English");
  const [docStatus, setDocStatus] = useState<string | null>(null);
  const [recallModel, setRecallModel] = useState<string>(TOKEN_FACTORY_MODEL_OPTIONS[0].id);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingEntryText, setEditingEntryText] = useState("");
  const [attemptDrafts, setAttemptDrafts] = useState<Record<string, string>>({});
  const [secondDrafts, setSecondDrafts] = useState<Record<string, string>>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [draftSource, setDraftSource] = useState<"typed" | "dictate" | "document_ai">("typed");
  const [journalFilter, setJournalFilter] = useState<"all" | "due" | "insights">("all");
  const [journalSearch, setJournalSearch] = useState("");
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    entryId: string;
    title: string;
    trigger: string;
    whyItMatters: string;
    sourceBook: string;
    estimatedMinutes: number;
    effort: "tiny" | "small" | "focused";
  } | null>(null);
  const allBooks = [...books, ...(state.discoveredBooks ?? [])];
  useEffect(() => {
    try {
      if (draft) window.localStorage.setItem(DRAFT_KEY, draft);
      else window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
  }, [draft]);
  const dueReflections = state.reflections.filter(
    (entry) => entry.recallQuestions?.length && (!entry.nextReviewAt || new Date(entry.nextReviewAt).getTime() <= Date.now()),
  );
  const handleDocumentImport = async (file: File | undefined) => {
    if (!file) return;
    setDocStatus("Uploading to Document AI…");
    try {
      const result = await parseDocumentNoteWithSarvam(file, (s) => setDocStatus(s));
      if (result.extractedText) {
        setDraft((current) => current ? `${current}\n\n${result.extractedText}` : result.extractedText);
        setDraftSource("document_ai");
        toast.success(`Imported ${result.pagesProcessed || 1} page(s) via Sarvam Document AI.`);
      } else {
        toast.info("Document AI finished, but no readable text was found in that file.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not import document note.");
    } finally {
      setDocStatus(null);
    }
  };
  const generateRecallForEntry = async (entryId: string) => {
    const entry = state.reflections.find((item) => item.id === entryId);
    if (!entry || generatingId) return;
    setGeneratingId(entryId);
    try {
      const quiz = await generateRecallClient({
        reflectionText: entry.text,
        bookTitle: entry.bookId ? bookById(entry.bookId, allBooks).title : undefined,
        model: recallModel,
      });
      const nextReviewAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      update({
        reflections: state.reflections.map((item) =>
          item.id === entryId
            ? {
                ...item,
                recallQuestions: quiz.questions,
                realLifePrompt: quiz.realLifePrompt,
                recallModel: quiz.model,
                reviewIntervalDays: item.reviewIntervalDays ?? 1,
                nextReviewAt,
              }
            : item,
        ),
      });
      toast.success(`Active-recall quiz created with ${quiz.model} (Token Factory).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create recall questions.");
    } finally {
      setGeneratingId(null);
    }
  };
  const markReviewed = (entryId: string, remembered: boolean) => {
    update({
      reflections: state.reflections.map((item) => {
        if (item.id !== entryId) return item;
        const current = item.reviewIntervalDays ?? 1;
        const nextInterval = remembered ? (current === 1 ? 3 : current === 3 ? 7 : 14) : 1;
        const nextReviewAt = new Date(Date.now() + nextInterval * 24 * 60 * 60 * 1000).toISOString();
        return { ...item, reviewIntervalDays: nextInterval, nextReviewAt };
      }),
    });
    toast.success(remembered ? "Nice — scheduled gently for a few days from now." : "We’ll bring this note back gently tomorrow.");
  };
  const addReflection = () => {
    if (!draft.trim()) return;
    const reflection = {
      id: crypto.randomUUID(),
      text: draft.trim(),
      bookId: selectedBook || undefined,
      sourceType: draftSource,
      createdAt: new Date().toISOString(),
    };
    update({ reflections: [reflection, ...state.reflections] });
    setDraft("");
    setDraftSource("typed");
    try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    toast.success("A thought worth keeping, saved here.");
  };
  const runEvidenceCheck = async (entryId: string) => {
    const entry = state.reflections.find((i) => i.id === entryId);
    const firstAttempt = (attemptDrafts[entryId] ?? entry?.firstAttempt ?? "").trim();
    if (!entry || !firstAttempt) {
      toast.info("Explain one idea in your own words first before checking.");
      return;
    }
    setCheckingId(entryId);
    try {
      const dna = getActiveReadingDNA(state);
      const linked = entry.bookId ? bookById(entry.bookId, allBooks) : undefined;
      const check = await evidenceCheckRecallClient({
        firstAttempt,
        reflectionText: entry.text,
        bookTitle: linked?.title,
        bookAuthor: linked?.author,
        bookDescription: linked?.description,
        readerInterests: dna.interests,
        readerGoals: dna.motivations,
      });
      update({
        reflections: state.reflections.map((item) =>
          item.id === entryId
            ? {
                ...item,
                firstAttempt,
                extractedInsight: check.extractedInsight || item.extractedInsight,
                evidenceCheck: {
                  correct: check.correct,
                  missing: check.missing,
                  misunderstandings: check.misunderstandings ?? [],
                  extractedInsight: check.extractedInsight,
                  nuance: check.nuance,
                  followUp: check.followUp,
                  groundedIn: check.groundedIn,
                  sourceAvailable: check.sourceAvailable,
                  sourceWarning: check.sourceWarning,
                  dnaHint: check.dnaHint,
                },
                reviewIntervalDays: item.reviewIntervalDays ?? 1,
                nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
              }
            : item,
        ),
      });
      toast.success("Evidence check complete — insight extracted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Evidence check unavailable.");
    } finally {
      setCheckingId(null);
    }
  };
  const connectInsightToDNA = (entryId: string, hint: { interest?: string; barrier?: string }) => {
    const base = getActiveReadingDNA(state);
    const nextInterests = hint.interest
      ? Array.from(new Set([...base.interests, hint.interest])).slice(0, 6)
      : base.interests;
    const nextBarriers = hint.barrier
      ? Array.from(new Set([...base.readingBarriers, hint.barrier])).slice(0, 4)
      : base.readingBarriers;
    const label = hint.interest || hint.barrier || "reflection insight";
    const evidence: DNAEvidenceItem = {
      id: crypto.randomUUID(),
      category: hint.barrier && !hint.interest ? "barrier" : "curiosity",
      value: label,
      quote: (state.reflections.find((r) => r.id === entryId)?.text ?? label).slice(0, 140),
      status: "confirmed",
      source: "reflection",
      updatedAt: new Date().toISOString(),
    };
    const revision: DNARevision = {
      version: base.version + 1,
      at: new Date().toISOString(),
      source: "audition",
      summary: `Updated from Reflection Studio insight: ${label}.`,
      added: [label],
      changed: [],
      removed: [],
    };
    update({
      interestTags: nextInterests,
      readingDNA: {
        ...base,
        interests: nextInterests,
        readingBarriers: nextBarriers,
        evidence: [...(base.evidence ?? []), evidence].slice(-18),
        revisions: [revision, ...(base.revisions ?? [])].slice(0, 12),
        version: base.version + 1,
        updatedAt: new Date().toISOString(),
      },
    });
    toast.success(`Added “${label}” to Reading DNA v${base.version + 1}.`);
  };
  const proposeActionForEntry = async (entryId: string) => {
    const entry = state.reflections.find((r) => r.id === entryId);
    if (!entry || actionBusyId) return;
    setActionBusyId(entryId);
    try {
      const dna = getActiveReadingDNA(state);
      const res = await generateActionTasksClient({
        reflections: [{ text: entry.extractedInsight || entry.text, bookTitle: entry.bookId ? bookById(entry.bookId, allBooks).title : undefined }],
        goals: dna.motivations,
        interests: dna.interests,
        count: 1,
      });
      const t = res.tasks[0];
      if (!t) {
        toast.info("Could not generate an action for this note.");
        return;
      }
      setPendingAction({
        entryId,
        title: t.title,
        trigger: t.trigger || "Before your next quiet pause",
        whyItMatters: t.whyItMatters,
        sourceBook: t.sourceBook,
        estimatedMinutes: t.estimatedMinutes ?? 10,
        effort: t.effort,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action generation failed.");
    } finally {
      setActionBusyId(null);
    }
  };
  const acceptPendingAction = () => {
    if (!pendingAction || !pendingAction.title.trim()) return;
    const taskId = crypto.randomUUID();
    const newTask = {
      id: taskId,
      title: pendingAction.title.trim(),
      sourceBook: pendingAction.sourceBook,
      whyItMatters: pendingAction.whyItMatters,
      trigger: pendingAction.trigger.trim(),
      timeframe: `Today · ~${pendingAction.estimatedMinutes} min`,
      estimatedMinutes: pendingAction.estimatedMinutes,
      effort: pendingAction.effort,
      done: false,
      createdAt: new Date().toISOString(),
    };
    update({
      actionTasks: [newTask, ...(state.actionTasks ?? [])].slice(0, 20),
      reflections: state.reflections.map((r) => r.id === pendingAction.entryId ? { ...r, linkedActionId: taskId } : r),
    });
    setPendingAction(null);
    toast.success("Action accepted and added to your Knowledge-to-Action list.");
  };
  const filteredReflections = state.reflections.filter((entry) => {
    if (journalFilter === "due") {
      const isDue = entry.recallQuestions?.length && (!entry.nextReviewAt || new Date(entry.nextReviewAt).getTime() <= Date.now());
      if (!isDue) return false;
    }
    if (journalFilter === "insights" && !entry.extractedInsight && !entry.evidenceCheck) return false;
    if (journalSearch.trim()) {
      const q = journalSearch.toLowerCase();
      const bookTitle = entry.bookId ? bookById(entry.bookId, allBooks).title.toLowerCase() : "";
      if (!entry.text.toLowerCase().includes(q) && !bookTitle.includes(q) && !(entry.extractedInsight ?? "").toLowerCase().includes(q)) return false;
    }
    return true;
  });
  const saveSecondAttempt = (entryId: string) => {
    const second = (secondDrafts[entryId] ?? "").trim();
    if (!second) return;
    update({
      reflections: state.reflections.map((item) =>
        item.id === entryId ? { ...item, secondAttempt: second } : item,
      ),
    });
    toast.success("Saved before-and-after understanding comparison.");
  };
  const saveEditedReflection = (entryId: string) => {
    const trimmed = editingEntryText.trim();
    if (!trimmed) return;
    update({
      reflections: state.reflections.map((item) => item.id === entryId ? { ...item, text: trimmed } : item),
    });
    setEditingEntryId(null);
    setEditingEntryText("");
    toast.success("Reflection updated.");
  };
  return (
    <main className="reflection-page page-frame"><div className="reflection-header"><div><SectionLabel number="06">Reflection Studio</SectionLabel><h1>What stayed with <em>you today?</em></h1><p>Write, speak, or import a note—then pause with a quiet reflection and active recall.</p></div><div className="reflection-header-links"><button className="sarvam-mini-button" onClick={() => go("/companion/reflect")}><Mic size={13} /> Voice discussion</button><button className="sarvam-mini-button" onClick={() => go("/research/actions")}><Sparkles size={13} /> Turn into tasks</button></div></div>{dueReflections.length > 0 && <section className="recall-due-banner"><div><span className="eyebrow">DUE TO REVISIT · {dueReflections.length}</span><h3>{dueReflections[0].recallQuestions?.[0]?.prompt}</h3><p>{dueReflections[0].realLifePrompt}</p></div><div className="recall-due-actions"><button type="button" className="sarvam-mini-button" onClick={() => markReviewed(dueReflections[0].id, false)}>Revisit tomorrow</button><button type="button" className="button-primary reflection-save-btn" onClick={() => markReviewed(dueReflections[0].id, true)}>Remembered <Check size={13} /></button></div></section>}<div className="reflection-workspace"><section className="reflection-write"><div className="reflection-prompt-list"><span className="eyebrow">IF A QUESTION HELPS</span><div className="reflection-prompt-chips">{REFLECTION_PROMPTS.map((prompt) => <button key={prompt} onClick={() => setDraft((current) => current ? `${current}\n\n${prompt} ` : `${prompt} `)}>{prompt}<ArrowDownRight size={13} /></button>)}</div></div><div className="reflection-editor"><div className="editor-topline"><span><span className="privacy-dot" /> Private on this device</span><div className="editor-topline-controls"><label className="language-select"><span className="sr-only">Link reflection to book</span><select value={selectedBook} onChange={(e) => setSelectedBook(e.target.value)}><option value="">No specific book</option>{allBooks.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}</select></label><label className="language-select"><span className="sr-only">Reflection language</span><select value={language} onChange={(e) => setLanguage(e.target.value)}>{SARVAM_LANGUAGES.map((lang) => <option key={lang.code} value={lang.label}>{lang.label}</option>)}</select></label></div></div><label htmlFor="reflection-input" className="sr-only">Write your reflection</label><textarea id="reflection-input" className="reflection-input main-reflection-input" rows={7} maxLength={1600} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="A thought, a question, a connection to your own life…" /><div className="reflection-char-row"><span>Draft auto-saved locally</span><span>{draft.length}/1600</span></div><SarvamVoicePanel mode="reflection" language={language} textDraft={draft} useDictate dictateReference={summarizeCatalog(allBooks)} onTranscript={(transcript, code) => { setDraft((current) => current ? `${current}\n${transcript}` : transcript); setDraftSource("dictate"); if (code && code !== "unknown") { const label = languageCodeToLabel(code); if (SARVAM_LANGUAGES.some((item) => item.label === label)) setLanguage(label); } }} context={{ interestTags: state.interestTags, answers: state.answers, bookTitle: selectedBook ? bookById(selectedBook, allBooks).title : undefined, bookAuthor: selectedBook ? bookById(selectedBook, allBooks).author : undefined, catalogSummary: summarizeCatalog(allBooks) }} voiceLabel="Dictate" askLabel="Pause with AI" leadingAction={<label className="sarvam-upload-button" aria-disabled={Boolean(docStatus)}><FileUp size={14} /> {docStatus || "Import note"}<input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" hidden disabled={Boolean(docStatus)} onChange={(e) => { void handleDocumentImport(e.target.files?.[0]); e.target.value = ""; }} /></label>} trailingAction={<button type="button" className="button-primary reflection-save-btn" disabled={!draft.trim()} onClick={addReflection}>Keep note <ArrowRight size={14} /></button>} /></div><div className="reflection-honesty"><span className="sarvam-dot" /><p>Powered by Sarvam AI — Dictate, Document AI, Mayura, Sarvam 105B, Token Factory (GLM / Gemma / Qwen) &amp; Bulbul.</p></div></section><aside className="reflection-side"><div className="reflection-plant"><Flower2 size={24} strokeWidth={1.3} /><span>✳</span></div><p>“An idea becomes yours when you give it a place to land.”</p><span className="aside-attribution">A thought to carry gently</span><div className="reflection-count"><span>{state.reflections.length}</span><p>{state.reflections.length === 1 ? "thought" : "thoughts"} you’ve kept</p></div></aside></div><section className="saved-reflections"><div className="reflection-list-heading"><div><SectionLabel number="A PRIVATE NOTEBOOK">Personal knowledge journal</SectionLabel><h2>Thoughts you’ve gathered.</h2></div><label className="recall-model-select"><span>Recall model:</span><select aria-label="Token Factory model for recall quiz" value={recallModel} onChange={(e) => setRecallModel(e.target.value)}>{TOKEN_FACTORY_MODEL_OPTIONS.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}</select></label></div>{state.reflections.length > 0 && <div className="journal-toolbar"><div className="library-filters">{([["all", `All (${state.reflections.length})`], ["insights", `With insights (${state.reflections.filter((r) => r.extractedInsight || r.evidenceCheck).length})`], ["due", `Due for review (${dueReflections.length})`]] as const).map(([key, label]) => <button key={key} type="button" className={journalFilter === key ? "selected" : ""} onClick={() => setJournalFilter(key)}>{label}</button>)}</div><input type="text" className="journal-search" value={journalSearch} onChange={(e) => setJournalSearch(e.target.value)} placeholder="Search notes, books, or insights…" aria-label="Search knowledge journal" /></div>}{filteredReflections.length ? <div className="reflection-list">{filteredReflections.map((entry) => { const linkedAction = entry.linkedActionId ? (state.actionTasks ?? []).find((t) => t.id === entry.linkedActionId) : undefined; return <article className="reflection-entry" key={entry.id}><div className="reflection-entry-date">{new Date(entry.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}<span>{entry.bookId ? bookById(entry.bookId, allBooks).title : "Your own thought"}</span>{entry.sourceType && entry.sourceType !== "typed" && <small className="source-type-badge">{entry.sourceType === "document_ai" ? "Document AI" : "Dictate"}</small>}</div><div className="reflection-entry-body">{editingEntryId === entry.id ? <div className="reflection-edit-box"><textarea className="reflection-input" rows={3} maxLength={1600} value={editingEntryText} onChange={(e) => setEditingEntryText(e.target.value)} /><div className="recall-review-row"><button type="button" className="sarvam-mini-button" onClick={() => setEditingEntryId(null)}>Cancel</button><button type="button" className="button-primary reflection-save-btn" onClick={() => saveEditedReflection(entry.id)}>Save edit</button></div></div> : <p>{entry.text}</p>}{entry.extractedInsight && <p className="extracted-insight-pill"><b>Key insight:</b> {entry.extractedInsight}</p>}<div className="reflection-entry-actions"><button type="button" className="sarvam-mini-button" disabled={generatingId === entry.id} onClick={() => void generateRecallForEntry(entry.id)}><Sparkles size={12} /> {generatingId === entry.id ? "Creating…" : entry.recallQuestions?.length ? "Refresh recall quiz" : "Create recall quiz"}</button><button type="button" className="sarvam-mini-button" disabled={actionBusyId === entry.id} onClick={() => void proposeActionForEntry(entry.id)}><ArrowRight size={12} /> {actionBusyId === entry.id ? "Drafting…" : "Turn into 1 action"}</button>{entry.nextReviewAt && <span className="recall-schedule-pill">Next review: {new Date(entry.nextReviewAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })} ({entry.reviewIntervalDays ?? 1}d)</span>}</div>{pendingAction && pendingAction.entryId === entry.id && <div className="action-proposal-box"><span className="eyebrow">PROPOSED PRACTICAL ACTION · EDIT BEFORE ACCEPTING</span><input type="text" className="modal-input" value={pendingAction.title} onChange={(e) => setPendingAction({ ...pendingAction, title: e.target.value })} placeholder="Action title" /><input type="text" className="modal-input" value={pendingAction.trigger} onChange={(e) => setPendingAction({ ...pendingAction, trigger: e.target.value })} placeholder="When / trigger cue" /><div className="action-proposal-meta"><label>Minutes <input type="number" min={5} max={60} value={pendingAction.estimatedMinutes} onChange={(e) => setPendingAction({ ...pendingAction, estimatedMinutes: Math.max(5, Math.min(60, Number(e.target.value) || 5)) })} /></label><select value={pendingAction.effort} onChange={(e) => setPendingAction({ ...pendingAction, effort: e.target.value as "tiny" | "small" | "focused" })}><option value="tiny">Tiny</option><option value="small">Small</option><option value="focused">Focused</option></select></div><div className="recall-review-row"><button type="button" className="sarvam-mini-button" onClick={() => setPendingAction(null)}>Dismiss</button><button type="button" className="button-primary reflection-save-btn" onClick={acceptPendingAction}><Check size={12} /> Accept action</button></div></div>}{linkedAction && <div className="linked-action-note"><Check size={12} /> <span><b>{linkedAction.done ? "Done:" : "Action:"}</b> {linkedAction.title}{linkedAction.trigger ? ` · Trigger: ${linkedAction.trigger}` : ""}</span></div>}<div className="evidence-recall-box"><span className="eyebrow">EVIDENCE-BASED RECALL · EXPLAIN FIRST</span><textarea className="reflection-input" rows={2} placeholder="Explain one idea from this note in your own words before checking…" value={attemptDrafts[entry.id] ?? entry.firstAttempt ?? ""} onChange={(e) => setAttemptDrafts((prev) => ({ ...prev, [entry.id]: e.target.value }))} /><button type="button" className="sarvam-mini-button" disabled={checkingId === entry.id} onClick={() => void runEvidenceCheck(entry.id)}><Check size={12} /> {checkingId === entry.id ? "Checking…" : "Check against note"}</button>{entry.evidenceCheck && <div className="evidence-check-result">{entry.evidenceCheck.sourceWarning && <p className="source-warning-note">{entry.evidenceCheck.sourceWarning}</p>}<small className="grounding-tag">Grounded in: {entry.evidenceCheck.groundedIn}</small><p><b>Accurate:</b> {entry.evidenceCheck.correct.join(" · ")}</p>{entry.evidenceCheck.missing.length > 0 && <p><b>Missing concepts:</b> {entry.evidenceCheck.missing.join(" · ")}</p>}{entry.evidenceCheck.misunderstandings && entry.evidenceCheck.misunderstandings.length > 0 && <p className="misunderstanding-note"><b>Check this nuance:</b> {entry.evidenceCheck.misunderstandings.join(" · ")}</p>}<p><em>{entry.evidenceCheck.nuance}</em></p><p><b>Follow-up:</b> {entry.evidenceCheck.followUp}</p>{entry.evidenceCheck.dnaHint && (entry.evidenceCheck.dnaHint.interest || entry.evidenceCheck.dnaHint.barrier) && <button type="button" className="sarvam-mini-button" onClick={() => connectInsightToDNA(entry.id, entry.evidenceCheck!.dnaHint!)}><Sparkles size={11} /> Save “{entry.evidenceCheck.dnaHint.interest || entry.evidenceCheck.dnaHint.barrier}” to Reading DNA</button>}<textarea className="reflection-input" rows={2} placeholder="Second attempt — explain it again with this new clarity…" value={secondDrafts[entry.id] ?? entry.secondAttempt ?? ""} onChange={(e) => setSecondDrafts((prev) => ({ ...prev, [entry.id]: e.target.value }))} /><button type="button" className="sarvam-mini-button recall-ok" onClick={() => saveSecondAttempt(entry.id)}>Save before &amp; after</button>{entry.secondAttempt && <div className="before-after-grid"><div><span>BEFORE</span><p>{entry.firstAttempt}</p></div><div><span>AFTER</span><p>{entry.secondAttempt}</p></div></div>}</div>}</div>{entry.recallQuestions && entry.recallQuestions.length > 0 && <div className="recall-box"><span className="eyebrow">ACTIVE RECALL · {entry.recallModel || "TOKEN FACTORY"}</span>{entry.recallQuestions.map((q, idx) => { const hintKey = `${entry.id}-${idx}`; return <div key={hintKey} className="recall-item"><p><strong>Q{idx + 1}.</strong> {q.prompt}</p><button type="button" className="text-link recall-hint-btn" onClick={() => setRevealedHints((prev) => ({ ...prev, [hintKey]: !prev[hintKey] }))}>{revealedHints[hintKey] ? "Hide cue" : "Show cue"}</button>{revealedHints[hintKey] && <p className="recall-hint-text">{q.hint}</p>}</div>; })}{entry.realLifePrompt && <p className="recall-real-life"><em>Try noticing:</em> {entry.realLifePrompt}</p>}<div className="recall-review-row"><button type="button" className="sarvam-mini-button" onClick={() => markReviewed(entry.id, false)}>Revisit tomorrow</button><button type="button" className="sarvam-mini-button recall-ok" onClick={() => markReviewed(entry.id, true)}><Check size={12} /> Remembered</button></div></div>}</div><div className="reflection-entry-tools"><button className="remove-saved" onClick={() => { setEditingEntryId(entry.id); setEditingEntryText(entry.text); }} aria-label="Edit reflection"><Pencil size={13} /> Edit</button><button className="remove-saved" onClick={() => { update({ reflections: state.reflections.filter((item) => item.id !== entry.id) }); toast("Reflection deleted."); }} aria-label="Delete reflection"><Trash2 size={14} /> Delete</button></div></article>; })}</div> : <p className="empty-reflections">{state.reflections.length ? "No reflections match that filter." : "Your first reflection can be as small as one sentence."}</p>}</section></main>
  );
}

function ReadingTimer({ book, onFinish }: { book: Book; onFinish: (minutes: number) => void }) {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  const finish = () => {
    if (!seconds) { toast.info("Start the timer when you begin. You can also log time from a physical book."); return; }
    const minutes = Math.max(1, Math.round(seconds / 60));
    onFinish(minutes);
    setSeconds(0);
    setRunning(false);
  };
  const display = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  return <div className="timer-card"><div className="timer-top"><span className="eyebrow">A LITTLE TIME FOR YOURSELF</span><Timer size={17} /></div><p className="timer-book">Reading <em>{book.title}</em></p><div className="timer-display" aria-live="polite">{display}</div><div className="timer-actions"><button className="button-primary" onClick={() => setRunning((value) => !value)}>{running ? <><Pause size={15} /> Pause</> : <><Play size={15} /> {seconds ? "Continue" : "Begin a session"}</>}</button><button className="text-link" onClick={finish}>Finish & keep a note <ArrowRight size={13} /></button></div><span className="timer-note">Reading can be from a print book, ebook, or anywhere you enjoy it.</span></div>;
}

function Journey({ state, update, go }: ExploreProps) {
  const allBooks = [...books, ...(state.discoveredBooks ?? [])];
  const currentBook = bookById(state.currentBookId, allBooks);
  const logSession = (minutes: number) => {
    const session = { id: crypto.randomUUID(), minutes, bookId: currentBook.id, createdAt: new Date().toISOString() };
    update({ sessions: [session, ...state.sessions], dailyMinutes: state.dailyMinutes + minutes, readingProgress: Math.min(100, state.readingProgress + Math.max(1, Math.round(minutes * .55))) });
    toast.success(`${minutes} quiet ${minutes === 1 ? "minute" : "minutes"} saved. Your garden keeps growing.`);
  };
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const weekBars = days.map((day, index) => {
    const date = new Date();
    const shift = (date.getDay() + 6) % 7;
    date.setDate(date.getDate() - shift + index);
    const key = date.toDateString();
    const minutes = state.sessions.filter((session) => new Date(session.createdAt).toDateString() === key).reduce((sum, session) => sum + session.minutes, 0);
    return { day, minutes, today: date.toDateString() === new Date().toDateString() };
  });
  const goalPercentage = Math.min(100, Math.round((state.dailyMinutes / Math.max(1, state.dailyGoalMinutes)) * 100));
  return <main className="journey-page page-frame"><div className="page-heading-row"><div><SectionLabel number="07">Your reading journey</SectionLabel><h1>A rhythm, <em>not a race.</em></h1><p>Whenever you’re ready, your book is waiting.</p></div><div className="journey-top-links"><button className="text-link" onClick={() => go("/companion/reflect")}>Reflect by voice <Mic size={14} /></button><button className="text-link" onClick={() => go("/research/report")}>Weekly report <ArrowRight size={14} /></button><button className="text-link" onClick={() => go("/garden")}>Knowledge Garden <ArrowRight size={14} /></button></div></div><div className="journey-grid"><section className="timer-area"><ReadingTimer book={currentBook} onFinish={logSession} /><div className="gentle-goal"><div><span className="eyebrow">TODAY’S GENTLE GOAL</span><h2>{state.dailyGoalMinutes} minutes, if it feels right.</h2><p>You’ve spent {state.dailyMinutes} minutes with a book today. There’s no catching up to do.</p></div><div className="goal-ring" style={{ "--goal": `${goalPercentage * 3.6}deg` } as CSSProperties}><span>{goalPercentage}<small>%</small></span></div></div><div className="goal-adjust"><span>A comfortable daily invitation</span><div><button onClick={() => update({ dailyGoalMinutes: Math.max(5, state.dailyGoalMinutes - 5) })} aria-label="Reduce daily reading goal">−</button><span>{state.dailyGoalMinutes} min</span><button onClick={() => update({ dailyGoalMinutes: Math.min(60, state.dailyGoalMinutes + 5) })} aria-label="Increase daily reading goal">+</button></div></div></section><section className="week-panel"><div className="week-panel-heading"><SectionLabel number="A WEEK AT YOUR PACE">Reading, gently</SectionLabel><Leaf size={18} /></div><div className="week-bars" role="img" aria-label="Reading activity for the current week">{weekBars.map((item, index) => <div className={`week-day ${item.today ? "today" : ""}`} key={index}><div className="week-bar-track"><span style={{ height: `${item.minutes ? Math.min(100, Math.max(8, item.minutes * 9)) : 0}%` }} /></div><span>{item.day}</span></div>)}</div><p className="week-caption">A small moment counts. A quiet week is still yours.</p><div className="week-total"><span>{state.sessions.reduce((sum, session) => sum + session.minutes, 0)}</span><p>minutes shared with books<br /><small>since you began exploring</small></p></div><div className="session-history"><span className="eyebrow">RECENT MOMENTS</span>{state.sessions.slice(0, 3).length ? state.sessions.slice(0, 3).map((session) => <div className="session-row" key={session.id}><span><BookOpen size={14} />{bookById(session.bookId, allBooks).title}</span><b>{session.minutes} min</b></div>) : <p>Nothing to log until you feel like reading.</p>}</div></section></div><AdaptivePlanPanel book={currentBook} state={state} update={update} /><div className="journey-encouragement"><Sprout size={18} /><p>“{state.dailyMinutes ? "A moment of attention is a real beginning." : "Whenever you’re ready, your book is waiting."}”</p><span>There’s no streak to lose.</span></div></main>;
}

function VoiceStudioCard() {
  const [voices, setVoices] = useState<ClonedVoice[]>([]);
  const [recording, setRecording] = useState(false);
  const [consent, setConsent] = useState(false);
  const [voiceName, setVoiceName] = useState("My Reading Voice");
  const [busy, setBusy] = useState(false);
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    void listCustomVoicesClient().then((list) => {
      setVoices(list);
      if (list[0]?.id) setSelectedVoiceId(list[0].id);
    });
  }, []);

  const stopSample = () => {
    if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
  };

  const startSample = async () => {
    if (!consent) {
      toast.info("Please tick the voice consent box first.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      recRef.current = rec;
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        streamRef.current?.getTracks().forEach((t) => t.stop());
        setRecording(false);
        if (blob.size < 2000) {
          toast.info("Record 10–15 seconds reading aloud so Sarvam can clone clearly.");
          return;
        }
        setBusy(true);
        void blobToWav16k(blob)
          .then((wav) => createCustomVoiceClient({
            name: voiceName || "My Reading Voice",
            languageCode: "en-IN",
            audioBase64: wav.base64,
            audioMimeType: wav.mimeType,
          }))
          .then((created) => {
            toast.success("Custom voice saved in Content Studio.");
            return listCustomVoicesClient().then((list) => {
              setVoices(list);
              if (created.voiceId) setSelectedVoiceId(created.voiceId);
            });
          })
          .catch((err) => toast.error(err instanceof Error ? err.message : "Could not create voice."))
          .finally(() => setBusy(false));
      };
      rec.start();
      setRecording(true);
      window.setTimeout(stopSample, 13000);
    } catch {
      toast.error("Microphone permission was not granted.");
    }
  };

  const previewClone = async () => {
    if (!selectedVoiceId || busy) return;
    setBusy(true);
    try {
      const audio = await speakWithClonedVoiceClient({
        voiceId: selectedVoiceId,
        text: "A small beginning is still a beginning. Keep what stays with you.",
        languageCode: "en-IN",
      });
      await createAudioFromBase64(audio.audioBase64, audio.audioMimeType).play();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Voice preview failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="voice-studio-card">
      <div className="voice-studio-head">
        <div>
          <span className="eyebrow">SARVAM CONTENT STUDIO · OPTIONAL</span>
          <h3>Instant Voice Cloning</h3>
          <p>Create your own consented voice profile to hear reflections read aloud in your voice.</p>
        </div>
      </div>
      <div className="voice-studio-row">
        <input
          type="text"
          value={voiceName}
          onChange={(e) => setVoiceName(e.target.value)}
          placeholder="Voice label"
          aria-label="Custom voice name"
        />
        <label className="voice-consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>I consent to cloning my own voice sample</span>
        </label>
        <button type="button" className="sarvam-mini-button" disabled={busy} onClick={recording ? stopSample : () => void startSample()}>
          <Mic size={13} /> {recording ? "Stop sample (max 13s)" : busy ? "Working…" : "Record 12s sample"}
        </button>
      </div>
      {voices.length > 0 && (
        <div className="voice-studio-row">
          <select aria-label="Saved cloned voices" value={selectedVoiceId} onChange={(e) => setSelectedVoiceId(e.target.value)}>
            {voices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          <button type="button" className="sarvam-mini-button" disabled={busy} onClick={() => void previewClone()}>
            <Volume2 size={13} /> Preview in my voice
          </button>
        </div>
      )}
    </div>
  );
}

function YouPage({
  state,
  update,
  go,
  supabaseSession,
  onSupabaseSessionChange,
  onReplaceState,
  syncStatus,
  lastSyncedAt,
}: ExploreProps & {
  supabaseSession: SupabaseSession | null;
  onSupabaseSessionChange: (session: SupabaseSession | null) => void;
  onReplaceState: (next: DemoState) => void;
  syncStatus: "idle" | "syncing" | "synced" | "error";
  lastSyncedAt: string | null;
}) {
  const allBooks = [...books, ...(state.discoveredBooks ?? [])];
  const currentBook = bookById(state.currentBookId, allBooks);
  const toggleReminders = () => {
    const next = !state.remindersEnabled;
    update({ remindersEnabled: next });
    if (next) {
      toast.success("Gentle in-app reading invitations enabled on your Home page.");
    } else {
      toast("Gentle invitations paused.");
    }
  };
  return <main className="you-page page-frame"><div className="you-heading"><span className="eyebrow"><span className="eyebrow-line" /> A space to make your own</span><h1>Your reading life,<br /><em>still unfolding.</em></h1><p>Your curiosity has room to change here.</p></div><div className="you-profile"><div className="you-profile-mark"><Sprout size={30} strokeWidth={1.3} /></div><div><span className="eyebrow">YOUR CURRENT READING PORTRAIT</span><h2>{getPortraitTitle(state)}</h2><p>{state.portraitNote}</p><div className="interest-list">{state.interestTags.slice(0, 4).map((tag) => <span className="interest-pill" key={tag}><span />{tag}</span>)}</div></div><button className="text-link" onClick={() => go("/portrait")}>Refine your portrait <ArrowRight size={14} /></button></div><div className="you-sections"><section className="you-book-section"><SectionLabel number="YOUR CURRENT BOOK">A page to return to</SectionLabel><div className="you-book-row"><BookCover book={currentBook} /><div><h3>{currentBook.title}</h3><p>{currentBook.author}</p><span>{state.readingProgress}% of your reading journey</span></div><button className="text-link" onClick={() => go(`/audition/${currentBook.id}`)}>Continue <ArrowRight size={14} /></button></div><button className="button-dark-outline you-timer-link" onClick={() => go("/journey")}><Timer size={14} /> Open reading timer &amp; weekly log</button></section><section className="you-settings"><SectionLabel number="YOUR PREFERENCES">Make it comfortable</SectionLabel><div className="setting-row"><div><b>Gentle reminders</b><span>Shows a calm daily nudge on your Home page (no push spam).</span></div><button className={`switch-control ${state.remindersEnabled ? "on" : ""}`} role="switch" aria-checked={state.remindersEnabled} onClick={toggleReminders}><span /></button></div><div className="setting-row"><div><b>Warm reading page</b><span>A softer parchment tone for quieter hours.</span></div><button className={`switch-control ${state.warmMode ? "on" : ""}`} role="switch" aria-checked={state.warmMode} onClick={() => update({ warmMode: !state.warmMode })}><span /></button></div><div className="account-note"><span className="privacy-mark"><Check size={13} /></span><p>{supabaseSession ? `Cloud sync active (${supabaseSession.user.email ?? "signed in"}) with local offline backup.` : "Saved in this browser. Sign in below to sync across devices with Supabase."}</p></div></section></div><CloudSyncCard session={supabaseSession} onSessionChange={onSupabaseSessionChange} state={state} onReplaceState={onReplaceState} syncStatus={syncStatus} lastSyncedAt={lastSyncedAt} /><VoiceStudioCard /><div className="you-bottom-links"><button className="text-link" onClick={() => go("/garden")}><Sprout size={15} /> Explore your Knowledge Garden <ArrowRight size={14} /></button><button className="text-link reset-link" onClick={() => { if (window.confirm("Clear this browser’s Page & Pause journey? This removes saved answers, books, sessions, and reflections.")) { update(createInitialState()); try { window.localStorage.removeItem("readcompass-reflect-draft-v1"); } catch { /* ignore */ } go("/"); toast("Your demo journey has been cleared."); } }}><RotateCcw size={14} /> Clear demo journey</button></div></main>;
}

function KnowledgeGarden({ state, go }: { state: DemoState; go: (path: string) => void }) {
  const center = state.interestTags[0] ?? "Curiosity";
  const branches = state.interestTags.slice(1, 5);
  return <main className="knowledge-page page-frame"><button className="back-link" onClick={() => go("/you")}><ArrowLeft size={15} /> Back to your reading journey</button><div className="knowledge-heading"><SectionLabel number="08">Your Knowledge Garden</SectionLabel><h1>An idea can <em>grow roots.</em></h1><p>Click any thread to explore books or jump straight to your reflections.</p></div><div className="knowledge-map-wrap"><button type="button" className="knowledge-root" onClick={() => go("/explore")}><span className="root-halo"><Sprout size={24} /></span><b>{center}</b><small>explore books</small></button><div className="knowledge-branches">{branches.length ? branches.map((tag, index) => <button type="button" className={`knowledge-branch branch-${index}`} key={tag} onClick={() => go("/explore")}><span className="branch-dot"><Leaf size={13} /></span><b>{tag}</b><small>{index === 0 ? "Explore related books" : index === 1 ? "Follow this thread" : "See possibilities"}</small></button>) : <button type="button" className="knowledge-branch branch-0" onClick={() => go("/explore")}><span className="branch-dot"><Leaf size={13} /></span><b>A new interest</b><small>Your garden grows as you explore.</small></button>}<button type="button" className="knowledge-branch branch-reflections" onClick={() => go("/reflect")}><span className="branch-dot reflection-dot"><Feather size={13} /></span><b>{state.reflections.length ? `${state.reflections.length} reflection${state.reflections.length === 1 ? "" : "s"}` : "Space for a reflection"}</b><small>{state.reflections[0]?.text?.slice(0, 62) || "What stays with you can take root here."}</small></button></div><LeafLine className="knowledge-botanical" /></div><div className="knowledge-foot"><p>These connections are a gentle visual aid, not a verified summary of any book.</p><button className="button-primary" onClick={() => go("/reflect")}>Add a thought <ArrowRight size={14} /></button><button className="text-link" onClick={() => go("/explore")}>Find another thread <ArrowRight size={14} /></button></div></main>;
}

export default function Home() {
  const [state, setState] = useState<DemoState>(() => loadDemoState());
  const [location, setLocation] = useLocation();
  const [supabaseSession, setSupabaseSession] = useState<SupabaseSession | null>(() => loadStoredSession());
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const skipNextSyncRef = useRef(false);
  const hydratedSessionRef = useRef<string | null>(null);

  useEffect(() => {
    saveDemoState(state);
    document.documentElement.classList.toggle("warm-reader", state.warmMode);
  }, [state]);

  // Initial pull from Supabase on mount when a stored session exists
  useEffect(() => {
    if (!supabaseSession || !isSupabaseConfigured()) return;
    if (hydratedSessionRef.current === supabaseSession.user.id) return;
    hydratedSessionRef.current = supabaseSession.user.id;
    let active = true;
    setSyncStatus("syncing");
    void pullStateFromSupabase(supabaseSession)
      .then((res) => {
        if (!active) return;
        if (res.hasRemoteData && res.state) {
          skipNextSyncRef.current = true;
          setState(res.state);
        }
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
      })
      .catch(() => {
        if (active) setSyncStatus("error");
      });
    return () => {
      active = false;
    };
  }, [supabaseSession]);

  // Debounced auto-push whenever signed-in user updates state
  useEffect(() => {
    if (!supabaseSession || !isSupabaseConfigured()) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      setSyncStatus("syncing");
      void pushStateToSupabase(supabaseSession, state)
        .then(() => {
          setSyncStatus("synced");
          setLastSyncedAt(new Date().toISOString());
        })
        .catch(() => {
          setSyncStatus("error");
        });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [state, supabaseSession]);

  const replaceState = (next: DemoState) => {
    skipNextSyncRef.current = true;
    setState(next);
  };
  const go = (path: string) => { setLocation(path); window.scrollTo({ top: 0, behavior: "auto" }); };
  const update = (partial: Partial<DemoState>) => setState((previous) => ({ ...previous, ...partial }));
  const dynamicBookMatch = location.match(/^\/(?:books|audition)\/([^/]+)/);
  const dynamicBook = dynamicBookMatch ? bookById(decodeURIComponent(dynamicBookMatch[1]), state.discoveredBooks ?? []) : null;
  const landing = location === "/" && !state.profileComplete;
  const mainContent = (() => {
    if (landing) return <Landing go={go} />;
    if (location === "/discover") return <Discovery state={state} update={update} go={go} />;
    if (location === "/portrait") return state.profileComplete ? <Portrait state={state} update={update} go={go} /> : <Discovery state={state} update={update} go={go} />;
    if (location === "/explore") return state.profileComplete ? <Explore state={state} update={update} go={go} /> : <Discovery state={state} update={update} go={go} />;
    if (location.startsWith("/books/") && dynamicBook) return <BookDetail book={dynamicBook} state={state} update={update} go={go} />;
    if (location.startsWith("/audition/") && dynamicBook) return <Audition book={dynamicBook} state={state} update={update} go={go} />;
    if (location === "/library") return <Library state={state} update={update} go={go} />;
    if (location === "/reflect") return <ReflectionStudio state={state} update={update} go={go} />;
    if (location === "/companion" || location === "/companion/reflect") {
      return <TalkToPause state={state} update={update} go={go} initialMode={location.endsWith("/reflect") ? "session_reflection" : "companion"} />;
    }
    if (location === "/cowork" || location === "/research" || location === "/research/actions" || location === "/research/roadmap" || location === "/research/report") {
      const initialTab = location === "/cowork" ? "cowork" : location.endsWith("/actions") ? "actions" : location.endsWith("/roadmap") ? "roadmap" : location.endsWith("/report") ? "report" : "cowork";
      return <ResearchWorkbench state={state} update={update} go={go} initialTab={initialTab} />;
    }
    if (location === "/journey") return <Journey state={state} update={update} go={go} />;
    if (location === "/you") {
      return (
        <YouPage
          state={state}
          update={update}
          go={go}
          supabaseSession={supabaseSession}
          onSupabaseSessionChange={(next) => {
            hydratedSessionRef.current = next?.user.id ?? null;
            setSupabaseSession(next);
            if (!next) setSyncStatus("idle");
          }}
          onReplaceState={replaceState}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
        />
      );
    }
    if (location === "/garden") return <KnowledgeGarden state={state} go={go} />;
    return <SanctuaryHome state={state} update={update} go={go} />;
  })();
  if (landing) return <Landing go={go} />;
  return <div className="app-shell"><Header location={location} go={go} hasProfile={state.profileComplete} /><AnimatePresence mode="wait"><motion.div key={location} className="route-content" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: .2 }}>{mainContent}</motion.div></AnimatePresence><footer className="app-footer"><span>Page &amp; Pause <span>·</span> a reading life, your own</span><button onClick={() => go("/discover")}>Return to your curiosity <ArrowRight size={13} /></button></footer><MobileNav location={location} go={go} /></div>;
}
