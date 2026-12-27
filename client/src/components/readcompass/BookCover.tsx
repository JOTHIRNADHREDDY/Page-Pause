import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Book } from "@/lib/readcompass";

type Props = {
  book: Book;
  className?: string;
  priority?: boolean;
};

// Module-level cache of failed/loaded URLs so navigating between Explore, Detail & Library is instant
const FAILED_URLS = new Set<string>();
const LOADED_URLS = new Set<string>();

export default function BookCover({ book, className = "", priority = false }: Props) {
  const isDetail = priority || className.includes("detail-cover");

  const candidates = useMemo(() => {
    const urls: string[] = [];
    const pushUnique = (u?: string) => {
      if (!u) return;
      const clean = u.trim().replace(/^http:\/\//i, "https://").replace(/&edge=curl/gi, "");
      if (clean && !urls.includes(clean) && !FAILED_URLS.has(clean)) {
        urls.push(clean);
      }
    };

    // 1. Explicit cover URL from API (fastest, already verified by source)
    if (book.coverUrl) {
      const optimized =
        !isDetail && book.coverUrl.includes("covers.openlibrary.org/b/")
          ? book.coverUrl.replace(/-L\.jpg/i, "-M.jpg")
          : book.coverUrl;
      pushUnique(optimized);
    }

    // 2. Direct Google Books ID URL (recovers cached discovered books with zero API wait)
    if (book.id.startsWith("gb-")) {
      const volumeId = book.id.slice(3).replace(/[^a-zA-Z0-9_-]/g, "");
      if (volumeId) {
        pushUnique(
          `https://books.google.com/books/content?id=${volumeId}&printsec=frontcover&img=1&zoom=1&source=gbs_api`,
        );
      }
    }

    // 3. Single Open Library ISBN lookup (M for small cards = ~5x faster, L for detail view)
    const isbn = book.isbn?.replace(/[^0-9X]/gi, "").trim();
    if (isbn) {
      const size = isDetail ? "L" : "M";
      pushUnique(`https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-${size}.jpg?default=false`);
    }

    return urls;
  }, [book.id, book.coverUrl, book.isbn, isDetail]);

  const [index, setIndex] = useState(0);
  const currentUrl = candidates[index];
  const [loaded, setLoaded] = useState(() => (currentUrl ? LOADED_URLS.has(currentUrl) : false));

  useEffect(() => {
    setIndex(0);
    setLoaded(candidates[0] ? LOADED_URLS.has(candidates[0]) : false);
  }, [book.id, candidates]);

  const advance = () => {
    if (currentUrl) FAILED_URLS.add(currentUrl);
    setLoaded(false);
    setIndex((i) => i + 1);
  };

  return (
    <div
      className={`book-cover ${!loaded && currentUrl ? "is-loading" : ""} ${className}`}
      style={{ "--cover-color": book.palette } as CSSProperties}
      aria-label={`Cover of ${book.title} by ${book.author}`}
    >
      <div className="cover-fallback" aria-hidden="true">
        <span className="cover-rule" />
        <span className="cover-title">{book.title}</span>
        <span className="cover-author">{book.author}</span>
        <span className="cover-leaf">✳</span>
      </div>
      {currentUrl && (
        <img
          key={currentUrl}
          src={currentUrl}
          alt={`Cover of ${book.title}`}
          loading={isDetail ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={isDetail ? "high" : "auto"}
          referrerPolicy="no-referrer"
          className={loaded ? "is-loaded" : ""}
          onLoad={(event) => {
            const img = event.currentTarget;
            if (img.naturalWidth < 12 || img.naturalHeight < 12) {
              advance();
            } else {
              LOADED_URLS.add(currentUrl);
              setLoaded(true);
            }
          }}
          onError={advance}
        />
      )}
    </div>
  );
}
