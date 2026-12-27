import {
  books as curatedBooks,
  createInitialState,
  type ActionTask,
  type Answer,
  type AuditionFeedbackEntry,
  type Book,
  type DemoState,
  type ReadingDNA,
  type ReadingSession,
  type ReadingStatus,
  type Reflection,
} from "./readcompass";

const SUPABASE_URL = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "").trim().replace(/\/+$/, "");
const SUPABASE_KEY = (
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ??
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ??
  ""
).trim();

const SESSION_KEY = "page-pause-supabase-session-v1";

export type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: {
    id: string;
    email?: string;
  };
};

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

function saveSession(session: SupabaseSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (session) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadStoredSession(): SupabaseSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseSession;
    if (!parsed?.access_token || !parsed?.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

function authHeaders(accessToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    "Content-Type": "application/json",
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return headers;
}

function normalizeSession(raw: {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  user?: { id?: string; email?: string };
}): SupabaseSession | null {
  if (!raw?.access_token || !raw?.refresh_token || !raw?.user?.id) return null;
  const expiresAt =
    raw.expires_at ?? Math.floor(Date.now() / 1000) + (Number(raw.expires_in) || 3600);
  return {
    access_token: raw.access_token,
    refresh_token: raw.refresh_token,
    expires_at: expiresAt,
    user: { id: raw.user.id, email: raw.user.email },
  };
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<{ session: SupabaseSession | null; needsEmailConfirmation: boolean }> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured in environment variables yet.");
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data.msg ?? data.error_description ?? data.error ?? `Sign up failed (${res.status}).`));
  }
  const session = normalizeSession(data as Parameters<typeof normalizeSession>[0]);
  if (session) {
    saveSession(session);
    return { session, needsEmailConfirmation: false };
  }
  return { session: null, needsEmailConfirmation: true };
}

export async function signInWithEmail(email: string, password: string): Promise<SupabaseSession> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured in environment variables yet.");
  }
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data.msg ?? data.error_description ?? data.error ?? `Sign in failed (${res.status}).`));
  }
  const session = normalizeSession(data as Parameters<typeof normalizeSession>[0]);
  if (!session) throw new Error("Invalid auth session returned by Supabase.");
  saveSession(session);
  return session;
}

export async function signOutSupabase(session?: SupabaseSession | null): Promise<void> {
  if (isSupabaseConfigured() && session?.access_token) {
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: "POST",
      headers: authHeaders(session.access_token),
    }).catch(() => {});
  }
  saveSession(null);
}

export async function ensureFreshSession(session: SupabaseSession): Promise<SupabaseSession | null> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (session.expires_at > nowSec + 60) return session;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (!res.ok) {
      saveSession(null);
      return null;
    }
    const data = (await res.json()) as Parameters<typeof normalizeSession>[0];
    const refreshed = normalizeSession(data);
    saveSession(refreshed);
    return refreshed;
  } catch {
    return session;
  }
}

async function restFetch<T>(
  session: SupabaseSession,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      ...authHeaders(session.access_token),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Supabase REST error (${res.status}): ${errText.slice(0, 180)}`);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

function buildNotInFilter(ids: string[]): string {
  const escaped = ids.map((id) => `"${id.replace(/"/g, '\\"')}"`).join(",");
  return `(${escaped})`;
}

export async function pushStateToSupabase(rawSession: SupabaseSession, state: DemoState): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const session = await ensureFreshSession(rawSession);
  if (!session) throw new Error("Session expired. Please sign in again.");
  const uid = session.user.id;
  const allBooks = [...curatedBooks, ...(state.discoveredBooks ?? [])];
  const bookMap = new Map(allBooks.map((b) => [b.id, b]));

  // 1. Upsert main reading profile & Reading DNA
  await restFetch(session, "user_reading_profiles?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      user_id: uid,
      answers: state.answers,
      profile_complete: state.profileComplete,
      interest_tags: state.interestTags,
      portrait_note: state.portraitNote,
      portrait_title: state.portraitTitle ?? null,
      reading_style: state.readingStyle ?? null,
      first_step: state.firstStep ?? null,
      search_queries: state.searchQueries ?? [],
      portrait_generated_by_ai: Boolean(state.portraitGeneratedByAI),
      reading_dna: state.readingDNA ?? null,
      current_book_id: state.currentBookId,
      reading_progress: Math.max(0, Math.min(100, Math.round(state.readingProgress))),
      daily_goal_minutes: Math.max(5, Math.min(180, Math.round(state.dailyGoalMinutes))),
      daily_minutes: Math.max(0, Math.round(state.dailyMinutes)),
      day_key: state.dayKey,
      reminders_enabled: state.remindersEnabled,
      warm_mode: state.warmMode,
    }),
  });

  // 2. Sync saved library books (upsert current + delete removed)
  const libraryRows = state.savedBookIds.map((bookId) => ({
    user_id: uid,
    book_id: bookId,
    status: state.libraryStatus?.[bookId] ?? (state.currentBookId === bookId ? "reading" : "want_to_read"),
    book_metadata: bookMap.get(bookId) ?? {},
  }));
  if (libraryRows.length) {
    await restFetch(session, "library_books?on_conflict=user_id,book_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(libraryRows),
    });
    await restFetch(
      session,
      `library_books?user_id=eq.${encodeURIComponent(uid)}&book_id=not.in.${encodeURIComponent(buildNotInFilter(state.savedBookIds))}`,
      { method: "DELETE" },
    );
  } else {
    await restFetch(session, `library_books?user_id=eq.${encodeURIComponent(uid)}`, { method: "DELETE" });
  }

  // 3. Sync reading sessions
  if (state.sessions.length) {
    await restFetch(session, "reading_sessions?on_conflict=user_id,id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(
        state.sessions.map((s) => ({
          id: s.id,
          user_id: uid,
          book_id: s.bookId,
          minutes: Math.max(1, Math.round(s.minutes)),
          created_at: s.createdAt,
        })),
      ),
    });
  }

  // 4. Sync reflections (upsert + prune deleted)
  if (state.reflections.length) {
    await restFetch(session, "reflections?on_conflict=user_id,id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(
        state.reflections.map((r) => ({
          id: r.id,
          user_id: uid,
          text: r.text,
          book_id: r.bookId ?? null,
          recall_questions: r.recallQuestions ?? null,
          real_life_prompt: r.realLifePrompt ?? null,
          recall_model: r.recallModel ?? null,
          review_interval_days: r.reviewIntervalDays ?? null,
          next_review_at: r.nextReviewAt ?? null,
          created_at: r.createdAt,
        })),
      ),
    });
    await restFetch(
      session,
      `reflections?user_id=eq.${encodeURIComponent(uid)}&id=not.in.${encodeURIComponent(buildNotInFilter(state.reflections.map((r) => r.id)))}`,
      { method: "DELETE" },
    );
  } else {
    await restFetch(session, `reflections?user_id=eq.${encodeURIComponent(uid)}`, { method: "DELETE" });
  }

  // 5. Sync audition feedback
  const feedbackEntries = Object.values(state.auditionFeedback ?? {});
  if (feedbackEntries.length) {
    await restFetch(session, "audition_feedback?on_conflict=user_id,book_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(
        feedbackEntries.map((f) => ({
          user_id: uid,
          book_id: f.bookId,
          reaction: f.reaction ?? "",
          topic_fit: f.topicFit ?? null,
          style_fit: f.styleFit ?? null,
          difficulty_fit: f.difficultyFit ?? null,
          note: f.note ?? null,
        })),
      ),
    });
  }

  // 6. Sync Knowledge-to-Action tasks (upsert + prune deleted)
  const tasks = state.actionTasks ?? [];
  if (tasks.length) {
    await restFetch(session, "action_tasks?on_conflict=user_id,id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(
        tasks.map((t) => ({
          id: t.id,
          user_id: uid,
          title: t.title,
          source_book: t.sourceBook,
          why_it_matters: t.whyItMatters,
          timeframe: t.timeframe,
          effort: t.effort,
          done: t.done,
          created_at: t.createdAt,
        })),
      ),
    });
    await restFetch(
      session,
      `action_tasks?user_id=eq.${encodeURIComponent(uid)}&id=not.in.${encodeURIComponent(buildNotInFilter(tasks.map((t) => t.id)))}`,
      { method: "DELETE" },
    );
  } else {
    await restFetch(session, `action_tasks?user_id=eq.${encodeURIComponent(uid)}`, { method: "DELETE" });
  }
}

export async function pullStateFromSupabase(
  rawSession: SupabaseSession,
): Promise<{ state: DemoState | null; hasRemoteData: boolean }> {
  if (!isSupabaseConfigured()) return { state: null, hasRemoteData: false };
  const session = await ensureFreshSession(rawSession);
  if (!session) throw new Error("Session expired. Please sign in again.");
  const uid = encodeURIComponent(session.user.id);

  const [profiles, libraryRows, sessionRows, reflectionRows, feedbackRows, taskRows] =
    await Promise.all([
      restFetch<Record<string, unknown>[]>(session, `user_reading_profiles?user_id=eq.${uid}&select=*`),
      restFetch<Record<string, unknown>[]>(session, `library_books?user_id=eq.${uid}&select=*`),
      restFetch<Record<string, unknown>[]>(session, `reading_sessions?user_id=eq.${uid}&order=created_at.desc&select=*`),
      restFetch<Record<string, unknown>[]>(session, `reflections?user_id=eq.${uid}&order=created_at.desc&select=*`),
      restFetch<Record<string, unknown>[]>(session, `audition_feedback?user_id=eq.${uid}&select=*`),
      restFetch<Record<string, unknown>[]>(session, `action_tasks?user_id=eq.${uid}&order=created_at.desc&select=*`),
    ]);

  const profile = profiles?.[0];
  if (!profile && !libraryRows?.length && !reflectionRows?.length && !sessionRows?.length) {
    return { state: null, hasRemoteData: false };
  }

  const base = createInitialState();
  const curatedIds = new Set(curatedBooks.map((b) => b.id));
  const savedBookIds: string[] = [];
  const libraryStatus: Record<string, ReadingStatus> = {};
  const discoveredBooks: Book[] = [];

  for (const row of libraryRows ?? []) {
    const bookId = String(row.book_id ?? "");
    if (!bookId) continue;
    savedBookIds.push(bookId);
    libraryStatus[bookId] = (row.status as ReadingStatus) ?? "want_to_read";
    if (!curatedIds.has(bookId) && row.book_metadata && typeof row.book_metadata === "object") {
      const meta = row.book_metadata as Book;
      if (meta.id && meta.title) discoveredBooks.push(meta);
    }
  }

  const sessions: ReadingSession[] = (sessionRows ?? []).map((s) => ({
    id: String(s.id),
    bookId: String(s.book_id),
    minutes: Number(s.minutes) || 1,
    createdAt: String(s.created_at),
  }));

  const reflections: Reflection[] = (reflectionRows ?? []).map((r) => ({
    id: String(r.id),
    text: String(r.text),
    bookId: r.book_id ? String(r.book_id) : undefined,
    recallQuestions: (r.recall_questions as Reflection["recallQuestions"]) ?? undefined,
    realLifePrompt: r.real_life_prompt ? String(r.real_life_prompt) : undefined,
    recallModel: r.recall_model ? String(r.recall_model) : undefined,
    reviewIntervalDays: r.review_interval_days ? Number(r.review_interval_days) : undefined,
    nextReviewAt: r.next_review_at ? String(r.next_review_at) : undefined,
    createdAt: String(r.created_at),
  }));

  const auditionFeedback: Record<string, AuditionFeedbackEntry> = {};
  const feedback: Record<string, string> = {};
  for (const f of feedbackRows ?? []) {
    const bookId = String(f.book_id);
    const reaction = String(f.reaction ?? "");
    feedback[bookId] = reaction;
    auditionFeedback[bookId] = {
      bookId,
      reaction,
      topicFit: (f.topic_fit as AuditionFeedbackEntry["topicFit"]) ?? undefined,
      styleFit: (f.style_fit as AuditionFeedbackEntry["styleFit"]) ?? undefined,
      difficultyFit: (f.difficulty_fit as AuditionFeedbackEntry["difficultyFit"]) ?? undefined,
      note: f.note ? String(f.note) : undefined,
      updatedAt: String(f.updated_at ?? new Date().toISOString()),
    };
  }

  const actionTasks: ActionTask[] = (taskRows ?? []).map((t) => ({
    id: String(t.id),
    title: String(t.title),
    sourceBook: String(t.source_book ?? ""),
    whyItMatters: String(t.why_it_matters ?? ""),
    timeframe: String(t.timeframe ?? "This week"),
    effort: (t.effort as ActionTask["effort"]) ?? "small",
    done: Boolean(t.done),
    createdAt: String(t.created_at),
  }));

  const merged: DemoState = {
    ...base,
    answers: (profile?.answers as Answer[]) ?? base.answers,
    profileComplete: Boolean(profile?.profile_complete ?? base.profileComplete),
    interestTags: (profile?.interest_tags as string[]) ?? base.interestTags,
    portraitNote: profile?.portrait_note ? String(profile.portrait_note) : base.portraitNote,
    portraitTitle: profile?.portrait_title ? String(profile.portrait_title) : undefined,
    readingStyle: profile?.reading_style ? String(profile.reading_style) : undefined,
    firstStep: profile?.first_step ? String(profile.first_step) : undefined,
    searchQueries: (profile?.search_queries as string[]) ?? undefined,
    portraitGeneratedByAI: Boolean(profile?.portrait_generated_by_ai),
    readingDNA: (profile?.reading_dna as ReadingDNA | null) ?? base.readingDNA,
    discoveredBooks: discoveredBooks.length ? discoveredBooks : undefined,
    savedBookIds,
    libraryStatus,
    currentBookId: profile?.current_book_id ? String(profile.current_book_id) : base.currentBookId,
    readingProgress: Number(profile?.reading_progress ?? base.readingProgress),
    dailyGoalMinutes: Number(profile?.daily_goal_minutes ?? base.dailyGoalMinutes),
    dailyMinutes: Number(profile?.daily_minutes ?? base.dailyMinutes),
    dayKey: profile?.day_key ? String(profile.day_key) : base.dayKey,
    sessions,
    reflections,
    actionTasks,
    feedback,
    auditionFeedback,
    remindersEnabled: Boolean(profile?.reminders_enabled),
    warmMode: Boolean(profile?.warm_mode),
  };

  return { state: merged, hasRemoteData: true };
}
