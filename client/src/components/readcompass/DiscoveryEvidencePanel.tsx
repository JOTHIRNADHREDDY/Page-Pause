import { Check, History, HelpCircle, X } from "lucide-react";
import type { DNAEvidenceItem, DNARevision } from "@/lib/readcompass";

export function EvidencePanel({
  items,
  onSetStatus,
  title = "Evidence behind your Reading DNA",
  compact = false,
}: {
  items: DNAEvidenceItem[];
  onSetStatus: (id: string, status: DNAEvidenceItem["status"]) => void;
  title?: string;
  compact?: boolean;
}) {
  if (!items.length) return null;
  return (
    <section className={`evidence-panel ${compact ? "compact" : ""}`}>
      <div className="evidence-panel-head">
        <span className="eyebrow">{title.toUpperCase()}</span>
        <small>{items.filter((i) => i.status === "confirmed").length} confirmed</small>
      </div>
      <div className="evidence-card-list">
        {items.map((item) => (
          <article key={item.id} className={`evidence-card status-${item.status}`}>
            <div className="evidence-card-top">
              <span className="evidence-cat">{item.category}</span>
              <span className={`evidence-status-pill ${item.status}`}>
                {item.status === "confirmed" ? (
                  <><Check size={10} /> Confirmed</>
                ) : item.status === "rejected" ? (
                  <><X size={10} /> Rejected</>
                ) : (
                  <><HelpCircle size={10} /> Uncertain</>
                )}
              </span>
            </div>
            <strong>{item.value}</strong>
            {item.quote && <p className="evidence-quote">“{item.quote}”</p>}
            <div className="evidence-card-actions">
              <button
                type="button"
                className={item.status === "confirmed" ? "active-confirm" : ""}
                onClick={() => onSetStatus(item.id, "confirmed")}
              >
                <Check size={11} /> Confirm
              </button>
              <button
                type="button"
                className={item.status === "uncertain" ? "active-uncertain" : ""}
                onClick={() => onSetStatus(item.id, "uncertain")}
              >
                Unsure
              </button>
              <button
                type="button"
                className={item.status === "rejected" ? "active-reject" : ""}
                onClick={() => onSetStatus(item.id, "rejected")}
              >
                <X size={11} /> Reject
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function RevisionHistoryPanel({ revisions }: { revisions: DNARevision[] }) {
  if (!revisions.length) return null;
  return (
    <section className="revision-panel">
      <div className="evidence-panel-head">
        <span className="eyebrow"><History size={11} /> READING DNA REVISION HISTORY</span>
        <small>{revisions.length} saved</small>
      </div>
      <div className="revision-list">
        {revisions.slice(0, 6).map((rev) => (
          <article key={`${rev.version}-${rev.at}`} className="revision-item">
            <div className="revision-item-top">
              <strong>v{rev.version} · {rev.source}</strong>
              <small>{new Date(rev.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small>
            </div>
            <p>{rev.summary}</p>
            <div className="revision-diffs">
              {rev.added.map((a) => <span key={`a-${a}`} className="diff-add">+ {a}</span>)}
              {rev.changed.map((c) => <span key={`c-${c}`} className="diff-chg">~ {c}</span>)}
              {rev.removed.map((r) => <span key={`r-${r}`} className="diff-rem">− {r}</span>)}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
