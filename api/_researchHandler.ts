import {
  VERIFIED_FALLBACK_CATALOGUE,
  extractJsonObject,
  rankBooksForDNA,
  sanitizeStringArray,
  type CatalogueBook,
  type ReadingDNA,
} from "./_readingSchema.js";
import { SARVAM_MODELS, getSarvamApiKey } from "./_sarvam.js";

async function callSarvamJson<T>(systemPrompt: string, userPayload: unknown, maxTokens = 1400): Promise<{ data: T | null; durationMs: number }> {
  const key = getSarvamApiKey();
  const t0 = Date.now();
  const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      model: SARVAM_MODELS.llm,
      reasoning_effort: "none",
      response_format: { type: "json_object" },
      temperature: 0.45,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(userPayload) },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`Sarvam 105B returned HTTP ${res.status}.`);
  }
  const body = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const raw = body.choices?.[0]?.message?.content ?? "";
  return {
    data: extractJsonObject<T>(raw),
    durationMs: Date.now() - t0,
  };
}

export async function handleDeepResearch(
  request: Request,
  fetchLiveBooks: (query: string, limit: number) => Promise<{
    books: CatalogueBook[];
    sources: {
      googleBooks: { ok: boolean; count: number; error: string | null };
      openLibrary: { ok: boolean; count: number; error: string | null };
      fallbackCount: number;
      totalRaw: number;
      deduplicated: number;
    };
  }>,
): Promise<Response> {
  let body: {
    topic?: string;
    readingDNA?: Partial<ReadingDNA>;
    savedBooks?: { title: string; author: string; form?: string }[];
  };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const dna = body.readingDNA ?? {};
  const primaryTopic =
    body.topic?.trim().slice(0, 80) ||
    dna.searchQueries?.[0] ||
    dna.interests?.[0] ||
    "curiosity essays";

  const t0 = Date.now();
  try {
    // Stage 1: Generate an underrated/niche secondary search angle via Sarvam 105B
    let nicheQuery = `${primaryTopic} essays`;
    try {
      const plan = await callSarvamJson<{ nicheQuery?: string; researchAngle?: string }>(
        [
          "You are Page & Pause's Cowork-style reading research planner.",
          'Given a reader topic and Reading DNA, return ONLY JSON: { "nicheQuery": "2-4 word search query for underrated or less mainstream nonfiction/essays", "researchAngle": "1 short sentence explaining this angle" }.',
        ].join("\n"),
        { primaryTopic, interests: dna.interests ?? [], barriers: dna.readingBarriers ?? [] },
        240,
      );
      if (plan.data?.nicheQuery?.trim()) {
        nicheQuery = plan.data.nicheQuery.trim().slice(0, 50);
      }
    } catch {
      // Keep default niche query
    }

    // Stage 2: Parallel verified book research from Google Books + Open Library
    const [mainRes, nicheRes] = await Promise.all([
      fetchLiveBooks(primaryTopic, 4),
      fetchLiveBooks(nicheQuery, 4),
    ]);

    const seen = new Set<string>();
    const combined: CatalogueBook[] = [];
    for (const b of [...nicheRes.books, ...mainRes.books]) {
      const key = `${b.title.toLowerCase().replace(/[^a-z0-9]/g, "")}::${b.author.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(b);
    }

    const candidates = (combined.length ? combined : rankBooksForDNA(VERIFIED_FALLBACK_CATALOGUE, dna, primaryTopic)).slice(0, 5);

    // Stage 3: Synthesize comparison, underrated highlights & cross-book connections
    const synthesis = await callSarvamJson<{
      researchSummary?: string;
      comparisons?: {
        id: string;
        relevance: string;
        complexity: string;
        writingStyle: string;
        whyUnderratedOrDistinct: string;
        bestFor: string;
      }[];
      crossBookConnections?: {
        theme: string;
        books: string[];
        insight: string;
      }[];
      newDirections?: string[];
    }>(
      [
        "You are Page & Pause's autonomous reading research assistant.",
        "Using ONLY the supplied verified book metadata (do NOT invent quotes, fake ratings, or unverified plot points), compare the candidates and find conceptual threads.",
        "Return ONLY valid JSON with keys:",
        '- "researchSummary": 2 concise warm sentences summarizing what was found',
        '- "comparisons": array matching candidate IDs with { "id", "relevance", "complexity", "writingStyle", "whyUnderratedOrDistinct", "bestFor" } (each 1 concise phrase)',
        '- "crossBookConnections": array of 2-3 objects { "theme", "books": [titles], "insight": 1 concise sentence }',
        '- "newDirections": array of 2-3 short adjacent curiosity threads to explore next',
      ].join("\n"),
      {
        topic: primaryTopic,
        nicheQuery,
        readerDNA: {
          interests: dna.interests ?? [],
          motivations: dna.motivations ?? [],
          preferredStyle: dna.preferredStyle ?? "",
          readingExperience: dna.readingExperience ?? "casual",
          readingBarriers: dna.readingBarriers ?? [],
          dailyReadingMinutes: dna.dailyReadingMinutes ?? 15,
        },
        savedBooks: (body.savedBooks ?? []).slice(0, 4),
        candidates: candidates.map((b) => ({
          id: b.id,
          title: b.title,
          author: b.author,
          year: b.year,
          pages: b.pages ?? null,
          source: b.source,
          form: b.form,
          description: b.description.slice(0, 220),
        })),
      },
      1600,
    );

    const compMap = new Map((synthesis.data?.comparisons ?? []).map((c) => [c.id, c]));

    return Response.json({
      ok: true,
      topic: primaryTopic,
      nicheQuery,
      sources: {
        googleBooks: mainRes.sources.googleBooks.count + nicheRes.sources.googleBooks.count,
        openLibrary: mainRes.sources.openLibrary.count + nicheRes.sources.openLibrary.count,
        fallbackCount: mainRes.sources.fallbackCount + nicheRes.sources.fallbackCount,
        deduplicated: candidates.length,
      },
      researchSummary:
        synthesis.data?.researchSummary?.trim() ||
        `Researched ${candidates.length} verified editions across “${primaryTopic}” and “${nicheQuery}”.`,
      books: candidates.map((b) => ({
        ...b,
        researchComparison: compMap.get(b.id) ?? {
          id: b.id,
          relevance: "Aligned with your topic",
          complexity: b.complexity,
          writingStyle: b.form,
          whyUnderratedOrDistinct: b.source === "openlibrary" ? "Discovered via Open Library archive" : "Verified edition",
          bestFor: "Curious readers exploring this thread",
        },
      })),
      crossBookConnections: (synthesis.data?.crossBookConnections ?? []).slice(0, 3),
      newDirections: sanitizeStringArray(synthesis.data?.newDirections, 3, 48),
      model: SARVAM_MODELS.llm,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Deep research unavailable.";
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function handleReadingRoadmap(
  request: Request,
  fetchLiveBooks: (query: string, limit: number) => Promise<{ books: CatalogueBook[] }>,
): Promise<Response> {
  let body: {
    goal?: string;
    readingDNA?: Partial<ReadingDNA>;
  };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const dna = body.readingDNA ?? {};
  const goal =
    body.goal?.trim().slice(0, 120) ||
    dna.motivations?.[0] ||
    `Explore ${dna.interests?.[0] || "curious nonfiction"} with a gentle habit`;
  const t0 = Date.now();

  try {
    const topic = dna.interests?.[0] || dna.searchQueries?.[0] || goal.split(/\s+/).slice(0, 3).join(" ");
    const live = await fetchLiveBooks(topic, 4).catch(() => ({ books: [] as CatalogueBook[] }));
    const curated = rankBooksForDNA(VERIFIED_FALLBACK_CATALOGUE, dna, goal);

    const pool: CatalogueBook[] = [];
    const seen = new Set<string>();
    for (const b of [...curated.slice(0, 4), ...live.books.slice(0, 4)]) {
      const k = b.title.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (seen.has(k)) continue;
      seen.add(k);
      pool.push(b);
    }

    const res = await callSarvamJson<{
      roadmapTitle?: string;
      overview?: string;
      steps?: {
        stage: string;
        bookId: string;
        title: string;
        author: string;
        whyNow: string;
        paceHint: string;
        milestoneQuestion: string;
      }[];
    }>(
      [
        "You create a gentle, goal-aligned Personal Reading Roadmap of 3 to 4 books using ONLY books from the supplied candidate list.",
        "Order them from most approachable entry point → deeper understanding → real-life application.",
        "Return ONLY valid JSON:",
        '- "roadmapTitle": short inspiring title',
        '- "overview": 1-2 calm sentences explaining how these books build on each other',
        '- "steps": 3-4 items with { "stage" (e.g. "Step 1 · Start Gentle"), "bookId", "title", "author", "whyNow", "paceHint", "milestoneQuestion" }',
      ].join("\n"),
      {
        goal,
        dailyMinutes: dna.dailyReadingMinutes ?? 15,
        readingExperience: dna.readingExperience ?? "casual",
        preferredStyle: dna.preferredStyle ?? "practical storytelling",
        barriers: dna.readingBarriers ?? [],
        candidates: pool.slice(0, 7).map((b) => ({
          bookId: b.id,
          title: b.title,
          author: b.author,
          pages: b.pages ?? 280,
          form: b.form,
          description: b.description.slice(0, 160),
        })),
      },
      1400,
    );

    const poolMap = new Map(pool.map((b) => [b.id, b]));
    const steps = (res.data?.steps ?? []).slice(0, 4).map((step, idx) => {
      const match = poolMap.get(step.bookId) ?? pool[idx];
      return {
        stage: step.stage || `Step ${idx + 1}`,
        book: match,
        whyNow: step.whyNow || match?.resonates || "Fits your current reading pace.",
        paceHint: step.paceHint || `${dna.dailyReadingMinutes ?? 15} min/day`,
        milestoneQuestion: step.milestoneQuestion || match?.question || "What stood out to you?",
      };
    }).filter((s) => Boolean(s.book));

    return Response.json({
      ok: true,
      goal,
      roadmapTitle: res.data?.roadmapTitle || "Your Gentle Reading Path",
      overview:
        res.data?.overview ||
        "A calm progression from approachable opening ideas to deeper reflection and everyday practice.",
      steps,
      model: SARVAM_MODELS.llm,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not generate reading roadmap." },
      { status: 500 },
    );
  }
}

export async function handleKnowledgeToAction(request: Request): Promise<Response> {
  let body: {
    reflections?: { text: string; bookTitle?: string }[];
    goals?: string[];
    interests?: string[];
    count?: number;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const reflections = (body.reflections ?? []).filter((r) => r?.text?.trim()).slice(0, 8);
  if (!reflections.length) {
    return Response.json({ ok: false, error: "Add at least one reflection note first." }, { status: 400 });
  }
  const desiredCount = Math.max(1, Math.min(3, Number(body.count) || 3));

  const t0 = Date.now();
  try {
    const res = await callSarvamJson<{
      summary?: string;
      tasks?: {
        title: string;
        sourceBook: string;
        whyItMatters: string;
        trigger?: string;
        timeframe: string;
        estimatedMinutes?: number;
        effort: "tiny" | "small" | "focused";
      }[];
    }>(
      [
        "You turn a reader's personal reflections into practical, gentle, real-life experiments (Knowledge to Action).",
        "Never be preachy or overwhelming. Tasks should take 5–30 minutes and connect directly to the reader's own notes, interests, and goals.",
        "Return ONLY valid JSON:",
        '- "summary": 1 warm sentence connecting their notes to action',
        `- "tasks": exactly ${desiredCount} concrete item(s) with { "title", "sourceBook", "whyItMatters", "trigger" (specific cue like "Before your next project session"), "timeframe" (e.g. "Today · 5 min"), "estimatedMinutes": integer 5-30, "effort": "tiny" | "small" | "focused" }`,
      ].join("\n"),
      { reflections, goals: body.goals ?? [], interests: body.interests ?? [] },
      1100,
    );

    const tasks = (res.data?.tasks ?? []).slice(0, desiredCount).map((t) => ({
      title: String(t.title ?? "").trim().slice(0, 120),
      sourceBook: String(t.sourceBook ?? "Your reflections").trim().slice(0, 80),
      whyItMatters: String(t.whyItMatters ?? "").trim().slice(0, 200),
      trigger: String(t.trigger ?? "During your next quiet pause").trim().slice(0, 100),
      timeframe: String(t.timeframe ?? "This week").trim().slice(0, 40),
      estimatedMinutes: Math.max(5, Math.min(60, Math.round(Number(t.estimatedMinutes) || 10))),
      effort: t.effort === "tiny" || t.effort === "focused" ? t.effort : "small",
    })).filter((t) => t.title);

    return Response.json({
      ok: true,
      summary: res.data?.summary || "Small experiments help book insights become lived habits.",
      tasks,
      model: SARVAM_MODELS.llm,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not generate action plan." },
      { status: 500 },
    );
  }
}

export async function handleWeeklyReport(request: Request): Promise<Response> {
  let body: {
    sessions?: { minutes: number; bookTitle?: string; createdAt: string }[];
    reflections?: { text: string; bookTitle?: string; createdAt: string }[];
    libraryCounts?: Record<string, number>;
    completedActions?: number;
    readingDNA?: Partial<ReadingDNA>;
  };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const sessions = body.sessions ?? [];
  const reflections = body.reflections ?? [];
  const totalMinutes = sessions.reduce((s, x) => s + (Number(x.minutes) || 0), 0);
  const t0 = Date.now();

  try {
    const res = await callSarvamJson<{
      headline?: string;
      narrative?: string;
      habitInsight?: string;
      newExplorations?: string[];
      nextWeekFocus?: string;
    }>(
      [
        "You write a warm, encouraging, non-judgmental Weekly Reading Progress Report for Page & Pause.",
        "Celebrate small moments (never shame missed days or streak breaks).",
        "Return ONLY valid JSON:",
        '- "headline": warm 4-7 word title',
        '- "narrative": 2 encouraging sentences grounded ONLY in the supplied numbers and themes',
        '- "habitInsight": 1 practical observation about their rhythm',
        '- "newExplorations": array of 2-3 short curiosity directions to explore next',
        '- "nextWeekFocus": 1 gentle, realistic suggestion for next week',
      ].join("\n"),
      {
        totalMinutes,
        sessionCount: sessions.length,
        reflectionCount: reflections.length,
        reflectionSnippets: reflections.slice(0, 5).map((r) => r.text.slice(0, 140)),
        libraryCounts: body.libraryCounts ?? {},
        completedActions: body.completedActions ?? 0,
        dailyGoalMinutes: body.readingDNA?.dailyReadingMinutes ?? 10,
        interests: body.readingDNA?.interests ?? [],
        barriers: body.readingDNA?.readingBarriers ?? [],
      },
      1000,
    );

    return Response.json({
      ok: true,
      stats: {
        totalMinutes,
        sessionCount: sessions.length,
        reflectionCount: reflections.length,
        completedActions: body.completedActions ?? 0,
        dailyGoalMinutes: body.readingDNA?.dailyReadingMinutes ?? 10,
      },
      headline: res.data?.headline || "Your quiet reading week",
      narrative:
        res.data?.narrative ||
        `You spent ${totalMinutes} minutes with books across ${sessions.length} session(s) and kept ${reflections.length} reflection(s).`,
      habitInsight:
        res.data?.habitInsight || "Short, pressure-free sessions make returning to a book much easier.",
      newExplorations: sanitizeStringArray(res.data?.newExplorations, 3, 50),
      nextWeekFocus:
        res.data?.nextWeekFocus || "Set aside one calm 10-minute pause with your current book this week.",
      model: SARVAM_MODELS.llm,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not generate weekly report." },
      { status: 500 },
    );
  }
}
