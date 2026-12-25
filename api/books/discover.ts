import { SARVAM_MODELS, getSarvamApiKey } from "../_sarvam.js";

type OpenLibraryDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  isbn?: string[];
  subject?: string[];
  number_of_pages_median?: number;
};

export type DiscoveredBook = {
  id: string;
  title: string;
  author: string;
  isbn: string;
  year: string;
  shelf: string;
  description: string;
  resonates: string;
  experience: string;
  complexity: string;
  form: string;
  caveat: string;
  question: string;
  palette: string;
  source: "openlibrary";
  openLibraryUrl: string;
};

const PALETTES = ["#5e7360", "#8d6f52", "#4c6450", "#b07f4d", "#6f7d69", "#7c6558"];

async function deriveSearchQuery(queryInput?: string, interestTags?: string[]): Promise<string> {
  const clean = queryInput?.trim();
  if (clean) return clean.slice(0, 80);

  const fallback = interestTags?.length ? interestTags.slice(0, 2).join(" ") : "nature essays curiosity";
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
        temperature: 0.4,
        max_tokens: 180,
        messages: [
          {
            role: "system",
            content: "Turn these reader curiosity themes into ONE focused 2-word book topic query for Open Library (e.g. 'forest ecology', 'creative process', 'mindful living'). Return ONLY the 2 words, no quotes or punctuation.",
          },
          { role: "user", content: fallback },
        ],
      }),
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
    const derived = data.choices?.[0]?.message?.content?.replace(/["'`\n]/g, "").trim();
    return derived && derived.length <= 60 ? derived : fallback;
  } catch {
    return fallback;
  }
}

export async function POST(request: Request): Promise<Response> {
  let body: { query?: string; interestTags?: string[]; limit?: number };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const limit = Math.max(1, Math.min(6, Number(body.limit) || 4));
  const searchQuery = await deriveSearchQuery(body.query, body.interestTags);

  try {
    const params = new URLSearchParams({
      q: searchQuery,
      limit: String(limit * 3),
      fields: "key,title,author_name,first_publish_year,isbn,subject,number_of_pages_median",
    });
    const olRes = await fetch(`https://openlibrary.org/search.json?${params.toString()}`, {
      signal: AbortSignal.timeout(7000),
    });

    if (!olRes.ok) {
      throw new Error(`Open Library returned ${olRes.status}.`);
    }

    const data = (await olRes.json()) as { docs?: OpenLibraryDoc[] };
    const seen = new Set<string>();
    const results: DiscoveredBook[] = [];

    for (const doc of data.docs ?? []) {
      const title = doc.title?.trim();
      const author = doc.author_name?.[0]?.trim();
      const isbn = doc.isbn?.find((code) => code.length === 13 || code.length === 10) ?? "";
      if (!title || !author) continue;
      const dedupeKey = `${title.toLowerCase()}::${author.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const workId = (doc.key ?? "").replace(/^\/works\//, "").replace(/[^a-zA-Z0-9_-]/g, "") || `ol-${results.length}`;
      const subjects = (doc.subject ?? []).slice(0, 3);
      const year = doc.first_publish_year ? String(doc.first_publish_year) : "Unknown year";
      const pages = doc.number_of_pages_median ? `Approx. ${doc.number_of_pages_median} pages` : "Length varies by edition";

      results.push({
        id: `ol-${workId}`,
        title,
        author,
        isbn,
        year,
        shelf: `Discovered for “${searchQuery}”`,
        description: subjects.length
          ? `Listed on Open Library under ${subjects.join(", ")}. ${pages}.`
          : `Found via Open Library search for “${searchQuery}”. ${pages}.`,
        resonates: `Surfaced live because it connects to your curiosity thread around “${searchQuery}”.`,
        experience: subjects.length
          ? `Explores themes including ${subjects.slice(0, 2).join(" and ")}. Check an authorized preview to sample the author's voice.`
          : "Open the listing on Open Library to preview edition details and decide if the style suits you.",
        complexity: pages,
        form: subjects[0] ?? "Open Library discovery",
        caveat: "Metadata comes directly from Open Library without a full AI summary or excerpt. Treat it as a verified starting lead.",
        question: `What sparked your curiosity about ${searchQuery}?`,
        palette: PALETTES[results.length % PALETTES.length],
        source: "openlibrary",
        openLibraryUrl: doc.key ? `https://openlibrary.org${doc.key}` : `https://openlibrary.org/search?q=${encodeURIComponent(title)}`,
      });

      if (results.length >= limit) break;
    }

    return Response.json({ ok: true, query: searchQuery, books: results });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Open Library search unavailable.";
    console.error("Book discover error:", message);
    return Response.json({ ok: false, query: searchQuery, error: message, books: [] }, { status: 502 });
  }
}
