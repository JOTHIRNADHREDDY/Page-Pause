import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookMarked,
  Bot,
  Check,
  Compass,
  ExternalLink,
  FileText,
  GitBranch,
  ListChecks,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import CoworkAgentTab from "./CoworkAgentTab";
import {
  fetchCoworkStatusClient,
  generateActionTasksClient,
  generateRoadmapClient,
  generateWeeklyReportClient,
  runDeepResearchClient,
  type CoworkStatusResponse,
  type DeepResearchResponse,
  type RoadmapResponse,
  type WeeklyReportResponse,
} from "@/lib/sarvam";
import {
  bookById,
  books,
  getActiveReadingDNA,
  type ActionTask,
  type Book,
  type DemoState,
} from "@/lib/readcompass";

type TabKey = "cowork" | "research" | "roadmap" | "actions" | "report";

export default function ResearchWorkbench({
  state,
  update,
  go,
  initialTab = "research",
}: {
  state: DemoState;
  update: (partial: Partial<DemoState>) => void;
  go: (path: string) => void;
  initialTab?: TabKey;
}) {
  const dna = getActiveReadingDNA(state);
  const allBooks = [...books, ...(state.discoveredBooks ?? [])];
  const [tab, setTab] = useState<TabKey>(initialTab);

  // Deep research state
  const [topic, setTopic] = useState(dna.searchQueries?.[0] || dna.interests?.[0] || "");
  const [researchBusy, setResearchBusy] = useState(false);
  const [research, setResearch] = useState<DeepResearchResponse | null>(null);

  // Roadmap state
  const [goal, setGoal] = useState(dna.motivations?.[0] || "");
  const [roadmapBusy, setRoadmapBusy] = useState(false);
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);

  // Knowledge to action state
  const [actionsBusy, setActionsBusy] = useState(false);
  const [actionsSummary, setActionsSummary] = useState("");
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [proposedTasks, setProposedTasks] = useState<ActionTask[]>([]);
  const tasks: ActionTask[] = state.actionTasks ?? [];

  // Weekly report + Cowork webhook state
  const [reportBusy, setReportBusy] = useState(false);
  const [report, setReport] = useState<WeeklyReportResponse | null>(null);
  const [coworkStatus, setCoworkStatus] = useState<CoworkStatusResponse | null>(null);

  useEffect(() => {
    void fetchCoworkStatusClient().then(setCoworkStatus);
  }, []);

  const saveBook = (book: Book) => {
    const exists = state.savedBookIds.includes(book.id);
    const knownExtra = (state.discoveredBooks ?? []).some((b) => b.id === book.id);
    const nextDiscovered = knownExtra ? state.discoveredBooks : [...(state.discoveredBooks ?? []), book];
    update({
      discoveredBooks: nextDiscovered,
      savedBookIds: exists ? state.savedBookIds.filter((id) => id !== book.id) : [...state.savedBookIds, book.id],
    });
    toast.success(exists ? `Removed “${book.title}”.` : `Saved “${book.title}” to your library.`);
  };

  const runResearch = async () => {
    if (researchBusy) return;
    setResearchBusy(true);
    try {
      const savedBooks = allBooks
        .filter((b) => state.savedBookIds.includes(b.id))
        .map((b) => ({ title: b.title, author: b.author, form: b.form }));
      const res = await runDeepResearchClient({
        topic: topic.trim() || undefined,
        readingDNA: dna,
        savedBooks,
      });
      setResearch(res);
      toast.success(`Researched ${res.books.length} verified books with cross-book connections.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Deep research failed.");
    } finally {
      setResearchBusy(false);
    }
  };

  const runRoadmap = async () => {
    if (roadmapBusy) return;
    setRoadmapBusy(true);
    try {
      const res = await generateRoadmapClient({ goal: goal.trim() || undefined, readingDNA: dna });
      setRoadmap(res);
      toast.success("Personal Reading Roadmap ready.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Roadmap generation failed.");
    } finally {
      setRoadmapBusy(false);
    }
  };

  const runActions = async () => {
    if (!state.reflections.length) {
      toast.info("Write or speak at least one reflection in Reflection Studio first.");
      return;
    }
    setActionsBusy(true);
    try {
      const res = await generateActionTasksClient({
        reflections: state.reflections.slice(0, 6).map((r) => ({
          text: r.text,
          bookTitle: r.bookId ? bookById(r.bookId, allBooks).title : undefined,
        })),
        goals: dna.motivations,
        interests: dna.interests,
        count: 3,
      });
      setActionsSummary(res.summary);
      const created: ActionTask[] = res.tasks.map((t) => ({
        id: crypto.randomUUID(),
        ...t,
        done: false,
        createdAt: new Date().toISOString(),
      }));
      setProposedTasks(created);
      toast.success(`Drafted ${created.length} suggestions — accept, edit, or dismiss each below.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate action plan.");
    } finally {
      setActionsBusy(false);
    }
  };

  const runReport = async () => {
    setReportBusy(true);
    try {
      const libraryCounts: Record<string, number> = { saved: state.savedBookIds.length };
      for (const id of state.savedBookIds) {
        const s = state.libraryStatus?.[id] ?? "want_to_read";
        libraryCounts[s] = (libraryCounts[s] ?? 0) + 1;
      }
      const res = await generateWeeklyReportClient({
        sessions: state.sessions.slice(0, 20).map((s) => ({
          minutes: s.minutes,
          bookTitle: bookById(s.bookId, allBooks).title,
          createdAt: s.createdAt,
        })),
        reflections: state.reflections.slice(0, 12).map((r) => ({
          text: r.text,
          bookTitle: r.bookId ? bookById(r.bookId, allBooks).title : undefined,
          createdAt: r.createdAt,
        })),
        libraryCounts,
        completedActions: tasks.filter((t) => t.done).length,
        readingDNA: dna,
      });
      setReport(res);
      toast.success("Weekly reading report generated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate weekly report.");
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <main className="research-page page-frame">
      <button className="back-link" onClick={() => go("/explore")}><ArrowLeft size={15} /> Back to Discover</button>
      <div className="discovery-topline">
        <div className="section-label"><span>COWORK ASSISTANT</span><span>Research &amp; Planning</span></div>
        <span className="demo-label">
          <span />
          {coworkStatus?.agentConnected
            ? `Live Cowork agent · ${coworkStatus.agent?.name ?? "connected"}${coworkStatus.agent?.liveVersion ? ` v${coworkStatus.agent.liveVersion}` : ""}`
            : coworkStatus?.configured
              ? "Cowork webhook signed (HMAC)"
              : "Live research · Google Books + Open Library + 105B"}
        </span>
      </div>

      <div className="page-heading-row">
        <div>
          <h1>Deep research, roadmaps <em>&amp; action.</em></h1>
          <p>Run the live Sarvam Cowork agent, compare verified books, build roadmaps, and turn notes into steps.</p>
        </div>
        <button className="button-dark-outline" onClick={() => go("/companion")}>
          Talk to Pause <ArrowRight size={14} />
        </button>
      </div>

      <div className="companion-modes" role="tablist" aria-label="Research assistant sections">
        <button role="tab" aria-selected={tab === "cowork"} className={tab === "cowork" ? "selected" : ""} onClick={() => setTab("cowork")}>
          <Bot size={13} /> Cowork Agent
        </button>
        <button role="tab" aria-selected={tab === "research"} className={tab === "research" ? "selected" : ""} onClick={() => setTab("research")}>
          <Search size={13} /> Deep Research
        </button>
        <button role="tab" aria-selected={tab === "roadmap"} className={tab === "roadmap" ? "selected" : ""} onClick={() => setTab("roadmap")}>
          <Compass size={13} /> Reading Roadmap
        </button>
        <button role="tab" aria-selected={tab === "actions"} className={tab === "actions" ? "selected" : ""} onClick={() => setTab("actions")}>
          <ListChecks size={13} /> Knowledge to Action
        </button>
        <button role="tab" aria-selected={tab === "report"} className={tab === "report" ? "selected" : ""} onClick={() => setTab("report")}>
          <FileText size={13} /> Weekly Report
        </button>
      </div>

      {tab === "cowork" && (
        <CoworkAgentTab state={state} update={update} coworkStatus={coworkStatus} />
      )}

      {tab === "research" && (
        <section className="research-section">
          <div className="research-bar">
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic to research deeply (e.g. urban ecology, quiet creativity)…"
              maxLength={80}
            />
            <button className="button-primary" disabled={researchBusy} onClick={() => void runResearch()}>
              {researchBusy ? <><span className="button-wait" /> Researching…</> : <><Sparkles size={14} /> Run Deep Research</>}
            </button>
          </div>
          {research && (
            <div className="research-results">
              <div className="dna-proposal-card">
                <span className="eyebrow">
                  VERIFIED SOURCES · {research.sources.googleBooks} GOOGLE BOOKS · {research.sources.openLibrary} OPEN LIBRARY · NICHE ANGLE: “{research.nicheQuery}”
                </span>
                <p>{research.researchSummary}</p>
              </div>
              <div className="research-table-wrap">
                <table className="research-table">
                  <thead>
                    <tr>
                      <th>Book</th>
                      <th>Complexity</th>
                      <th>Style</th>
                      <th>Why distinct / underrated</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {research.books.map((b) => {
                      const saved = state.savedBookIds.includes(b.id);
                      const comp = b.researchComparison;
                      return (
                        <tr key={b.id}>
                          <td>
                            <strong>{b.title}</strong>
                            <small>{b.author} · {b.year}</small>
                            {b.previewUrl && (
                              <a className="text-link" href={b.previewUrl} target="_blank" rel="noreferrer">
                                {b.previewAuthorized ? "Preview" : "Edition"} <ExternalLink size={11} />
                              </a>
                            )}
                          </td>
                          <td>{comp?.complexity ?? b.complexity}</td>
                          <td>{comp?.writingStyle ?? b.form}</td>
                          <td>{comp?.whyUnderratedOrDistinct ?? "Verified discovery"}</td>
                          <td>
                            <button className="sarvam-mini-button" onClick={() => saveBook(b)}>
                              {saved ? <><BookMarked size={12} /> Saved</> : <><Bookmark size={12} /> Save</>}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {research.crossBookConnections.length > 0 && (
                <div className="research-connections">
                  <span className="eyebrow"><GitBranch size={12} /> CROSS-BOOK CONNECTIONS</span>
                  <div className="research-conn-grid">
                    {research.crossBookConnections.map((c) => (
                      <article key={c.theme}>
                        <h3>{c.theme}</h3>
                        <p>{c.insight}</p>
                        <small>{c.books.join(" · ")}</small>
                      </article>
                    ))}
                  </div>
                </div>
              )}
              {research.newDirections.length > 0 && (
                <div className="extracted-pills">
                  {research.newDirections.map((dir) => (
                    <button key={dir} type="button" className="suggestion-chip" onClick={() => setTopic(dir)}>
                      Explore next: {dir}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {tab === "roadmap" && (
        <section className="research-section">
          <div className="research-bar">
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Your reading goal (e.g. understand how cities shape human habits)…"
              maxLength={120}
            />
            <button className="button-primary" disabled={roadmapBusy} onClick={() => void runRoadmap()}>
              {roadmapBusy ? <><span className="button-wait" /> Planning…</> : <><Compass size={14} /> Build Roadmap</>}
            </button>
          </div>
          {roadmap && (
            <div className="roadmap-list">
              <div className="dna-proposal-card">
                <span className="eyebrow">PERSONAL READING ROADMAP · {dna.dailyReadingMinutes} MIN / DAY</span>
                <h3>{roadmap.roadmapTitle}</h3>
                <p>{roadmap.overview}</p>
              </div>
              {roadmap.steps.map((step, i) => {
                const saved = state.savedBookIds.includes(step.book.id);
                return (
                  <article key={`${step.book.id}-${i}`} className="roadmap-step">
                    <span className="roadmap-num">0{i + 1}</span>
                    <div>
                      <span className="eyebrow">{step.stage} · {step.paceHint}</span>
                      <h3>{step.book.title} <span>by {step.book.author}</span></h3>
                      <p>{step.whyNow}</p>
                      <small>Milestone question: “{step.milestoneQuestion}”</small>
                    </div>
                    <button className="sarvam-mini-button" onClick={() => saveBook(step.book)}>
                      {saved ? <><BookMarked size={12} /> Saved</> : <><Bookmark size={12} /> Save</>}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === "actions" && (
        <section className="research-section">
          <div className="research-bar">
            <span className="research-hint">
              {state.reflections.length
                ? `Ready to turn your ${state.reflections.length} saved reflection(s) into small real-life experiments.`
                : "Add a note in Reflection Studio first to generate personalized tasks."}
            </span>
            <button className="button-primary" disabled={actionsBusy} onClick={() => void runActions()}>
              {actionsBusy ? <><span className="button-wait" /> Turning into tasks…</> : <><ListChecks size={14} /> Generate action tasks</>}
            </button>
          </div>
          {actionsSummary && <p className="research-summary-line">{actionsSummary}</p>}
          {proposedTasks.length > 0 && (
            <div className="proposed-tasks-wrap">
              <span className="eyebrow">REVIEW SUGGESTIONS · ACCEPT, MODIFY OR DISMISS</span>
              {proposedTasks.map((pt) => (
                <div key={pt.id} className="action-proposal-box">
                  <input
                    type="text"
                    className="modal-input"
                    value={pt.title}
                    onChange={(e) =>
                      setProposedTasks((prev) => prev.map((x) => (x.id === pt.id ? { ...x, title: e.target.value } : x)))
                    }
                    aria-label="Edit suggested action title"
                  />
                  <input
                    type="text"
                    className="modal-input"
                    value={pt.trigger ?? ""}
                    onChange={(e) =>
                      setProposedTasks((prev) => prev.map((x) => (x.id === pt.id ? { ...x, trigger: e.target.value } : x)))
                    }
                    placeholder="Trigger cue (when you will try this)"
                    aria-label="Edit suggested action trigger"
                  />
                  <div className="recall-review-row">
                    <button
                      type="button"
                      className="sarvam-mini-button"
                      onClick={() => setProposedTasks((prev) => prev.filter((x) => x.id !== pt.id))}
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      className="button-primary reflection-save-btn"
                      onClick={() => {
                        update({ actionTasks: [pt, ...tasks].slice(0, 20) });
                        setProposedTasks((prev) => prev.filter((x) => x.id !== pt.id));
                        toast.success("Action accepted.");
                      }}
                    >
                      <Check size={12} /> Accept
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {tasks.length > 0 ? (
            <div className="action-task-list">
              {tasks.map((task) => (
                <article key={task.id} className={`action-task ${task.done ? "done" : ""}`}>
                  <button
                    type="button"
                    className="task-check"
                    aria-label={task.done ? "Mark task incomplete" : "Mark task complete"}
                    onClick={() =>
                      update({
                        actionTasks: tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
                      })
                    }
                  >
                    {task.done && <Check size={13} />}
                  </button>
                  <div>
                    {editingTaskId === task.id ? (
                      <div className="action-inline-edit">
                        <input
                          type="text"
                          className="modal-input"
                          value={task.title}
                          onChange={(e) =>
                            update({ actionTasks: tasks.map((t) => (t.id === task.id ? { ...t, title: e.target.value } : t)) })
                          }
                        />
                        <input
                          type="text"
                          className="modal-input"
                          value={task.trigger ?? ""}
                          onChange={(e) =>
                            update({ actionTasks: tasks.map((t) => (t.id === task.id ? { ...t, trigger: e.target.value } : t)) })
                          }
                          placeholder="Trigger cue"
                        />
                        <button type="button" className="sarvam-mini-button recall-ok" onClick={() => setEditingTaskId(null)}>
                          <Check size={11} /> Done editing
                        </button>
                      </div>
                    ) : (
                      <>
                        <strong>{task.title}</strong>
                        <p>{task.whyItMatters}</p>
                        {task.trigger && <p className="task-trigger"><b>Trigger:</b> {task.trigger}</p>}
                        <small>{task.sourceBook} · {task.timeframe}{task.estimatedMinutes ? ` · ~${task.estimatedMinutes} min` : ""} · {task.effort}</small>
                        <button type="button" className="text-link task-edit-link" onClick={() => setEditingTaskId(task.id)}>
                          Modify
                        </button>
                      </>
                    )}
                    {task.done && (
                      <input
                        type="text"
                        className="task-learned-input"
                        value={task.learnedNote ?? ""}
                        onChange={(e) =>
                          update({
                            actionTasks: tasks.map((t) =>
                              t.id === task.id ? { ...t, learnedNote: e.target.value } : t,
                            ),
                          })
                        }
                        placeholder="What did trying this teach you?"
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    className="remove-saved"
                    aria-label="Remove task"
                    onClick={() => update({ actionTasks: tasks.filter((t) => t.id !== task.id) })}
                  >
                    <Trash2 size={13} />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty-reflections">No experiments yet. Generate tasks from your reflections whenever you’re ready.</p>
          )}
        </section>
      )}

      {tab === "report" && (
        <section className="research-section">
          <div className="research-bar">
            <span className="research-hint">
              Summarizes your reading sessions, reflections, library statuses, and completed actions.
            </span>
            <button className="button-primary" disabled={reportBusy} onClick={() => void runReport()}>
              {reportBusy ? <><span className="button-wait" /> Summarizing…</> : <><FileText size={14} /> Generate Weekly Report</>}
            </button>
          </div>
          {report && (
            <div className="report-card">
              <span className="eyebrow">WEEKLY READING REPORT</span>
              <h2>{report.headline}</h2>
              <p>{report.narrative}</p>
              <div className="report-stats">
                <div><span>{report.stats.totalMinutes}</span><small>minutes</small></div>
                <div><span>{report.stats.sessionCount}</span><small>sessions</small></div>
                <div><span>{report.stats.reflectionCount}</span><small>reflections</small></div>
                <div><span>{report.stats.completedActions}</span><small>actions done</small></div>
              </div>
              <p><b>Habit insight:</b> {report.habitInsight}</p>
              <p><b>Next week:</b> {report.nextWeekFocus}</p>
              {report.newExplorations.length > 0 && (
                <div className="extracted-pills">
                  {report.newExplorations.map((item) => <span key={item}>{item}</span>)}
                </div>
              )}
            </div>
          )}
          <div className="cowork-webhook-box">
            <span className="eyebrow">SARVAM COWORK WEBHOOK RECEIVER</span>
            <p>
              Endpoint: <code>https://page-pause.vercel.app/api/sarvam/cowork-webhook</code> ·{" "}
              {coworkStatus?.configured
                ? "Signed verification active (Sarvam-Signature + Sarvam-Timestamp HMAC-SHA256)."
                : "Ready for dashboard pairing (set SARVAM_COWORK_WEBHOOK_SECRET in Vercel to enforce HMAC verification)."}
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
