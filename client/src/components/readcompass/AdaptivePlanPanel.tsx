import { CalendarClock, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { Book, DemoState, ReadingPlan } from "@/lib/readcompass";

export default function AdaptivePlanPanel({
  book,
  state,
  update,
}: {
  book: Book;
  state: DemoState;
  update: (partial: Partial<DemoState>) => void;
}) {
  const defaultPages = book.pages ?? 280;
  const existing: ReadingPlan = state.readingPlan?.bookId === book.id
    ? state.readingPlan
    : {
        bookId: book.id,
        totalPages: defaultPages,
        pagesCompleted: Math.round((state.readingProgress / 100) * defaultPages),
        dailyPages: Math.max(8, Math.round(state.dailyGoalMinutes * 1.1)),
        missedDays: 0,
        originalDays: Math.max(1, Math.ceil(defaultPages / Math.max(8, Math.round(state.dailyGoalMinutes * 1.1)))),
        mode: "extend",
        updatedAt: new Date().toISOString(),
      };

  const [pagesInput, setPagesInput] = useState(12);

  const remainingPages = Math.max(0, existing.totalPages - existing.pagesCompleted);
  const daysAtCurrentPace = remainingPages === 0 ? 0 : Math.ceil(remainingPages / Math.max(1, existing.dailyPages));
  const originalRemaining = Math.max(1, existing.originalDays - Math.floor(existing.pagesCompleted / Math.max(1, existing.dailyPages)));
  const catchUpDailyPages = remainingPages === 0 ? 0 : Math.ceil(remainingPages / Math.max(1, originalRemaining - existing.missedDays));
  const extendedFinishDays = daysAtCurrentPace + existing.missedDays;

  const savePlan = (next: ReadingPlan, msg?: string) => {
    const pct = Math.min(100, Math.round((next.pagesCompleted / Math.max(1, next.totalPages)) * 100));
    update({ readingPlan: { ...next, updatedAt: new Date().toISOString() }, readingProgress: pct });
    if (msg) toast.success(msg);
  };

  return (
    <section className="adaptive-plan-card">
      <div className="adaptive-plan-head">
        <div>
          <span className="eyebrow"><CalendarClock size={11} /> ADAPTIVE READING ROADMAP</span>
          <h3>Flexible plan for <em>{book.title}</em></h3>
        </div>
        <span className="recall-schedule-pill">
          {remainingPages} pages left · {book.pages ? "verified length" : "estimated length"}
        </span>
      </div>

      <div className="adaptive-plan-grid">
        <div>
          <span>ORIGINAL PLAN</span>
          <p>{existing.dailyPages} pages/day · {existing.originalDays} reading days</p>
        </div>
        <div>
          <span>REVISED ({existing.mode === "extend" ? "COMFORTABLE" : "CATCH-UP"})</span>
          <p>
            {remainingPages === 0
              ? "Finished — no pressure left!"
              : existing.mode === "extend"
                ? `Keep ${existing.dailyPages} pages/day · finish in ${extendedFinishDays} days`
                : `${Math.max(existing.dailyPages, catchUpDailyPages)} pages/day · preserve original window`}
          </p>
        </div>
      </div>

      <div className="adaptive-plan-controls">
        <label>
          <span>Log pages read</span>
          <input
            type="number"
            min={1}
            max={200}
            value={pagesInput}
            onChange={(e) => setPagesInput(Math.max(1, Number(e.target.value) || 1))}
          />
        </label>
        <button
          type="button"
          className="sarvam-mini-button"
          onClick={() =>
            savePlan(
              { ...existing, pagesCompleted: Math.min(existing.totalPages, existing.pagesCompleted + pagesInput) },
              `Logged ${pagesInput} pages.`,
            )
          }
        >
          <Check size={12} /> Log pages
        </button>
        <button
          type="button"
          className="sarvam-mini-button"
          onClick={() =>
            savePlan(
              { ...existing, missedDays: existing.missedDays + 1 },
              "Recalculated gently for a missed day — choose your preferred pace below.",
            )
          }
        >
          Missed a day ({existing.missedDays})
        </button>
      </div>

      {existing.missedDays > 0 && remainingPages > 0 && (
        <div className="adaptive-choice-row">
          <button
            type="button"
            className={existing.mode === "extend" ? "selected" : ""}
            onClick={() => savePlan({ ...existing, mode: "extend" }, "Extended finish date — no extra daily pressure.")}
          >
            Extend finish date (+{existing.missedDays}d, keep {existing.dailyPages}p/day)
          </button>
          <button
            type="button"
            className={existing.mode === "pace_up" ? "selected" : ""}
            onClick={() => savePlan({ ...existing, mode: "pace_up" }, "Adjusted daily page target to stay near your original date.")}
          >
            Slightly increase pace ({Math.max(existing.dailyPages, catchUpDailyPages)}p/day)
          </button>
          <button
            type="button"
            className="text-link"
            onClick={() => savePlan({ ...existing, missedDays: 0, mode: "extend" }, "Plan reset gently.")}
          >
            Clear missed days
          </button>
        </div>
      )}
    </section>
  );
}
