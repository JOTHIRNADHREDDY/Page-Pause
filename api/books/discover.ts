import {
  handleDeepResearch,
  handleKnowledgeToAction,
  handleReadingRoadmap,
  handleWeeklyReport,
} from "../_researchHandler.js";
import {
  RANKING_WEIGHTS,
  VERIFIED_FALLBACK_CATALOGUE,
  extractJsonObject,
  rankBooksForDNA,
  type CatalogueBook,
  type ReadingDNA,
} from "../_readingSchema.js";
import { SARVAM_MODELS, getSarvamApiKey } from "../_sarvam.js";

type OpenLibraryDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  isbn?: string[];
  subject?: string[];
  number_of_pages_median?: number;
  has_fulltext?: boolean;
  cover_i?: number;
};

type GoogleVolume = {
  id?: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publishedDate?: string;
    description?: string;
    categories?: string[];
    pageCount?: number;
    industryIdentifiers?: { type?: string; identifier?: string }[];
    previewLink?: string;
    infoLink?: string;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
  accessInfo?: {
    viewability?: string;
    webReaderLink?: string;
  };
};

const PALETTES = ["#5e7360", "#8d6f52", "#4c6450", "#b07f4d", "#6f7d69", "#7c6558"];

function normalizeKey(title: string, author: string): string {
  return `${title.toLowerCase().replace(/[^a-z0-9]/g, "")}::${author.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}

async function deriveSearchQuery(
  queryInput?: string,
  interestTags?: string[],
  dna?: Partial<ReadingDNA>,
): Promise<string> {
  const clean = queryInput?.trim();
  if (clean) return clean.slice(0, 80);

  const hints = [...(dna?.searchQueries ?? []), ...(dna?.interests ?? []), ...(interestTags ?? [])]
    .filter(Boolean)
    .slice(0, 3);
  const fallback = hints[0] || "nature essays";

  if (!hints.length) return fallback;
  try {
    const key = getSarvamApiKey();
    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify({
        model: SARVAM_MODELS.tokenFactory,
        temperature: 0.35,
        max_tokens: 180,
        messages: [
          {
            role: "system",
            content:
              "Turn these reader curiosity themes into ONE focused 2-word English book topic query (e.g. 'forest ecology', 'creative process', 'mindful living'). Return ONLY the 2 words, no quotes or punctuation.",
          },
          { role: "user", content: hints.join(", ") },
        ],
      }),
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
    const derived = data.choices?.[0]?.message?.content?.replace(/["'`\n.]/g, "").trim();
    return derived && derived.length <= 48 ? derived : fallback;
  } catch {
    return fallback;
  }
}

async function fetchGoogleBooks(query: string, limit: number): Promise<{ books: CatalogueBook[]; ok: boolean; error?: string }> {
  try {
    const params = new URLSearchParams({
      q: query,
      maxResults: String(Math.min(10, limit * 2)),
      printType: "books",
      langRestrict: "en",
    });
    if (process.env.GOOGLE_BOOKS_API_KEY?.trim()) {
      params.set("key", process.env.GOOGLE_BOOKS_API_KEY.trim());
    }
    const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return { books: [], ok: false, error: `Google Books HTTP ${res.status}` };
    }
    const data = (await res.json()) as { items?: GoogleVolume[] };
    const out: CatalogueBook[] = [];
    for (const item of data.items ?? []) {
      const info = item.volumeInfo;
      const title = info?.title?.trim();
      const author = info?.authors?.[0]?.trim();
      if (!title || !author) continue;

      const isbn =
        info?.industryIdentifiers?.find((id) => id.type === "ISBN_13")?.identifier ??
        info?.industryIdentifiers?.find((id) => id.type === "ISBN_10")?.identifier ??
        "";

      const viewability = item.accessInfo?.viewability ?? "NO_PREVIEW";
      const hasPreview = viewability !== "NO_PREVIEW" && Boolean(info?.previewLink);
      const pages = info?.pageCount && info.pageCount > 0 ? info.pageCount : undefined;
      const categories = (info?.categories ?? []).slice(0, 3);
      const desc = info?.description?.trim();
      const year = info?.publishedDate ? info.publishedDate.slice(0, 4) : "Unknown year";

      const volumeId = (item.id ?? String(out.length)).replace(/[^a-zA-Z0-9_-]/g, "");
      const rawThumb = info?.imageLinks?.thumbnail ?? info?.imageLinks?.smallThumbnail;
      const coverUrl = volumeId && rawThumb
        ? `https://books.google.com/books/content?id=${volumeId}&printsec=frontcover&img=1&zoom=1&source=gbs_api`
        : rawThumb
          ? rawThumb.replace(/^http:\/\//i, "https://").replace(/&edge=curl/gi, "")
          : isbn
            ? `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-M.jpg?default=false`
            : undefined;

      out.push({
        id: `gb-${volumeId}`,
        title,
        author,
        isbn,
        year,
        shelf: `Discovered for “${query}”`,
        description: desc
          ? desc.slice(0, 320) + (desc.length > 320 ? "…" : "")
          : `Listed on Google Books${categories.length ? ` under ${categories.join(", ")}` : ""}.`,
        resonates: `Matched to your curiosity around “${query}” from Google Books metadata.`,
        experience: pages
          ? `Approx. ${pages} pages${categories.length ? ` · ${categories[0]}` : ""}.`
          : `Check the authorized listing for format and pacing details.`,
        complexity: pages ? `Approx. ${pages} pages` : "Length varies by edition",
        form: categories[0] ?? "Google Books discovery",
        caveat: "Metadata comes from Google Books. Open the authorized preview link before committing.",
        question: `What sparked your curiosity about ${query}?`,
        palette: PALETTES[out.length % PALETTES.length],
        pages,
        topics: [...categories.map((c) => c.toLowerCase()), query.toLowerCase()],
        difficultyLevel: pages && pages > 420 ? "regular" : "casual",
        toneTags: ["accessible", "curious"],
        source: "google_books",
        coverUrl,
        previewUrl: hasPreview ? info?.previewLink : info?.infoLink,
        previewAuthorized: hasPreview,
        googleBooksUrl: info?.infoLink ?? info?.previewLink,
      });
    }
    return { books: out, ok: true };
  } catch (err) {
    return { books: [], ok: false, error: err instanceof Error ? err.message : "Google Books unavailable" };
  }
}

async function fetchOpenLibrary(query: string, limit: number): Promise<{ books: CatalogueBook[]; ok: boolean; error?: string }> {
  try {
    const params = new URLSearchParams({
      q: query,
      limit: String(limit * 3),
      fields: "key,title,author_name,first_publish_year,isbn,subject,number_of_pages_median,has_fulltext,cover_i",
    });
    const res = await fetch(`https://openlibrary.org/search.json?${params.toString()}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) {
      return { books: [], ok: false, error: `Open Library HTTP ${res.status}` };
    }
    const data = (await res.json()) as { docs?: OpenLibraryDoc[] };
    const out: CatalogueBook[] = [];
    for (const doc of data.docs ?? []) {
      const title = doc.title?.trim();
      const author = doc.author_name?.[0]?.trim();
      if (!title || !author) continue;

      const isbn = doc.isbn?.find((code) => code.length === 13 || code.length === 10) ?? "";
      const workId = (doc.key ?? "").replace(/^\/works\//, "").replace(/[^a-zA-Z0-9_-]/g, "") || `ol-${out.length}`;
      const subjects = (doc.subject ?? []).slice(0, 3);
      const year = doc.first_publish_year ? String(doc.first_publish_year) : "Unknown year";
      const pages = doc.number_of_pages_median && doc.number_of_pages_median > 0 ? doc.number_of_pages_median : undefined;
      const openLibraryUrl = doc.key
        ? `https://openlibrary.org${doc.key}`
        : `https://openlibrary.org/search?q=${encodeURIComponent(title)}`;

      const coverUrl = doc.cover_i
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`
        : isbn
          ? `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-L.jpg?default=false`
          : undefined;

      out.push({
        id: `ol-${workId}`,
        title,
        author,
        isbn,
        year,
        shelf: `Discovered for “${query}”`,
        description: subjects.length
          ? `Listed on Open Library under ${subjects.join(", ")}.${pages ? ` Approx. ${pages} pages.` : ""}`
          : `Found via Open Library search for “${query}”.`,
        resonates: `Surfaced live because it connects to your curiosity thread around “${query}”.`,
        experience: subjects.length
          ? `Explores themes including ${subjects.slice(0, 2).join(" and ")}.`
          : "Open the listing on Open Library to review edition details and previews.",
        complexity: pages ? `Approx. ${pages} pages` : "Length varies by edition",
        form: subjects[0] ?? "Open Library discovery",
        caveat: "Metadata comes directly from Open Library without a full excerpt. Treat it as a verified starting lead.",
        question: `What sparked your curiosity about ${query}?`,
        palette: PALETTES[(out.length + 2) % PALETTES.length],
        pages,
        topics: [...subjects.map((s) => s.toLowerCase()), query.toLowerCase()],
        difficultyLevel: pages && pages > 420 ? "regular" : "casual",
        toneTags: ["curious", "accessible"],
        source: "openlibrary",
        coverUrl,
        openLibraryUrl,
        previewUrl: openLibraryUrl,
        previewAuthorized: Boolean(doc.has_fulltext),
      });
    }
    return { books: out, ok: true };
  } catch (err) {
    return { books: [], ok: false, error: err instanceof Error ? err.message : "Open Library unavailable" };
  }
}

function deduplicateBooks(items: CatalogueBook[]): CatalogueBook[] {
  const byKey = new Map<string, CatalogueBook>();
  const isbnToKey = new Map<string, string>();

  for (const book of items) {
    const cleanIsbn = book.isbn.replace(/[^0-9X]/gi, "");
    const titleAuthorKey = normalizeKey(book.title, book.author);
    const existingKey = (cleanIsbn && isbnToKey.get(cleanIsbn)) || (byKey.has(titleAuthorKey) ? titleAuthorKey : undefined);

    if (existingKey && byKey.has(existingKey)) {
      const existing = byKey.get(existingKey)!;
      // Merge the richer metadata (e.g. authorized preview link, ISBN, Open Library link)
      byKey.set(existingKey, {
        ...existing,
        isbn: existing.isbn || book.isbn,
        pages: existing.pages ?? book.pages,
        coverUrl: existing.coverUrl ?? book.coverUrl,
        previewUrl: existing.previewAuthorized ? existing.previewUrl : (book.previewUrl ?? existing.previewUrl),
        previewAuthorized: Boolean(existing.previewAuthorized || book.previewAuthorized),
        openLibraryUrl: existing.openLibraryUrl ?? book.openLibraryUrl,
        googleBooksUrl: existing.googleBooksUrl ?? book.googleBooksUrl,
      });
      if (cleanIsbn) isbnToKey.set(cleanIsbn, existingKey);
      continue;
    }

    byKey.set(titleAuthorKey, book);
    if (cleanIsbn) isbnToKey.set(cleanIsbn, titleAuthorKey);
  }

  return Array.from(byKey.values());
}

async function addGroundedExplanations(
  rankedBooks: CatalogueBook[],
  dna?: Partial<ReadingDNA> | null,
): Promise<CatalogueBook[]> {
  if (!rankedBooks.length) return rankedBooks;
  try {
    const key = getSarvamApiKey();
    const summaryInput = rankedBooks.map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      form: b.form,
      description: b.description.slice(0, 180),
      pages: b.pages ?? null,
    }));

    const res = await fetch("https://api.sarvam.ai/v2/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify({
        model: SARVAM_MODELS.tokenFactory,
        temperature: 0.4,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content: [
              "Write brief, honest 1-sentence recommendation reasons and 1-sentence caveats grounded ONLY in the supplied book metadata and reader preferences. Never invent quotes, plot points, or facts.",
              'Return ONLY valid JSON: { "explanations": { "<book_id>": { "resonates": "...", "caveat": "..." } } }',
            ].join("\n"),
          },
          {
            role: "user",
            content: JSON.stringify({
              reader: {
                interests: dna?.interests ?? [],
                motivations: dna?.motivations ?? [],
                preferredStyle: dna?.preferredStyle ?? "",
                readingBarriers: dna?.readingBarriers ?? [],
              },
              books: summaryInput,
            }),
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return rankedBooks;
    const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
    const parsed = extractJsonObject<{
      explanations?: Record<string, { resonates?: string; caveat?: string }>;
    }>(data.choices?.[0]?.message?.content ?? "");

    const map = parsed?.explanations ?? {};
    return rankedBooks.map((book) => {
      const exp = map[book.id];
      if (!exp) return book;
      return {
        ...book,
        resonates: exp.resonates?.trim().slice(0, 220) || book.resonates,
        matchReason: exp.resonates?.trim().slice(0, 220) || book.matchReason,
        caveat: exp.caveat?.trim().slice(0, 220) || book.caveat,
      };
    });
  } catch {
    return rankedBooks;
  }
}

async function fetchCombinedRankedBooks(query: string, limit: number, dna?: Partial<ReadingDNA>) {
  const [gb, ol] = await Promise.all([
    fetchGoogleBooks(query, limit),
    fetchOpenLibrary(query, limit),
  ]);
  const rawCombined = [...gb.books, ...ol.books];
  const dedupedLive = deduplicateBooks(rawCombined);

  let fallbackCount = 0;
  let pool = [...dedupedLive];
  if (pool.length < Math.min(limit, 3)) {
    const existingKeys = new Set(pool.map((b) => normalizeKey(b.title, b.author)));
    const fallbackMatches = rankBooksForDNA(VERIFIED_FALLBACK_CATALOGUE, dna, query).filter(
      (b) => !existingKeys.has(normalizeKey(b.title, b.author)),
    );
    const needed = Math.max(0, limit - pool.length);
    const additions = fallbackMatches.slice(0, needed);
    fallbackCount = additions.length;
    pool = [...pool, ...additions];
  }

  return {
    books: rankBooksForDNA(pool, dna, query).slice(0, limit),
    sources: {
      googleBooks: { ok: gb.ok, count: gb.books.length, error: gb.error ?? null },
      openLibrary: { ok: ol.ok, count: ol.books.length, error: ol.error ?? null },
      fallbackCount,
      totalRaw: rawCombined.length,
      deduplicated: dedupedLive.length,
    },
  };
}

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url, "http://localhost");
  const action = url.searchParams.get("action");
  if (action === "deep" || url.pathname.endsWith("/research/deep")) {
    return handleDeepResearch(request, (q, lim) => fetchCombinedRankedBooks(q, lim));
  }
  if (action === "roadmap" || url.pathname.endsWith("/research/roadmap")) {
    return handleReadingRoadmap(request, (q, lim) => fetchCombinedRankedBooks(q, lim));
  }
  if (action === "actions" || url.pathname.endsWith("/research/actions")) {
    return handleKnowledgeToAction(request);
  }
  if (action === "report" || url.pathname.endsWith("/research/report")) {
    return handleWeeklyReport(request);
  }

  let body: {
    query?: string;
    interestTags?: string[];
    readingDNA?: Partial<ReadingDNA>;
    excludeIds?: string[];
    limit?: number;
  };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const limit = Math.max(1, Math.min(8, Number(body.limit) || 4));
  const excludeSet = new Set((body.excludeIds ?? []).map((id) => String(id).trim()).filter(Boolean));
  const dna = body.readingDNA ?? (body.interestTags?.length ? { interests: body.interestTags } : undefined);
  const searchQuery = await deriveSearchQuery(body.query, body.interestTags, dna);
  const dailyMinutes = Math.max(5, Number(dna?.dailyReadingMinutes) || 15);
  // Rough reading speed ~1.3 pages/min for accessible nonfiction
  const pagesPerDay = Math.max(6, Math.round(dailyMinutes * 1.15));

  // Fetch a slightly wider pool so we can surface contrast candidates ("not prioritized")
  const widerLimit = Math.min(8, limit + 3);
  const { books: fullRanked, sources } = await fetchCombinedRankedBooks(searchQuery, widerLimit, dna);
  const available = fullRanked.filter((b) => !excludeSet.has(b.id));
  const selectedRaw = available.slice(0, limit);
  const rejectedRaw = available.slice(limit, limit + 2);

  const selectedWithRoles = selectedRaw.map((b, idx) => {
    const estimatedPages = b.pages ?? 280;
    const estimatedDays = Math.max(3, Math.ceil(estimatedPages / pagesPerDay));
    const role: "primary" | "alternative" | "exploration" =
      idx === 0 ? "primary" : idx === selectedRaw.length - 1 && selectedRaw.length >= 3 ? "exploration" : "alternative";
    return {
      ...b,
      selectionRole: role,
      estimatedDays,
      pagesIsEstimate: !b.pages,
    };
  });

  const explained = await addGroundedExplanations(selectedWithRoles, dna);

  const notPrioritized = rejectedRaw.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    source: b.source,
    reason:
      b.pages && b.pages > 380 && dailyMinutes <= 15
        ? `Longer commitment (~${b.pages} pages) compared with your ${dailyMinutes} min/day pace (editorial ranking note).`
        : `Plausible match on “${searchQuery}”, but ranked lower on style, pace, or topic overlap than the top picks.`,
  }));

  return Response.json({
    ok: true,
    query: searchQuery,
    excludedCount: excludeSet.size,
    sources,
    rankingWeights: RANKING_WEIGHTS,
    books: explained,
    notPrioritized,
  });
}
