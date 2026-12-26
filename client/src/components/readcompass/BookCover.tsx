import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Book } from "@/lib/readcompass";

type Props = {
  book: Book;
  className?: string;
};

export default function BookCover({ book, className = "" }: Props) {
  const candidates = useMemo(() => {
    const urls: string[] = [];
    const direct = book.coverUrl?.trim();
    if (direct) urls.push(direct.replace(/^http:\/\//i, "https://"));

    const isbn = book.isbn?.replace(/[^0-9X]/gi, "").trim();
    if (isbn) {
      const olUrl = `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-L.jpg?default=false`;
      if (!urls.includes(olUrl)) urls.push(olUrl);
      const olMedium = `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-M.jpg?default=false`;
      if (!urls.includes(olMedium)) urls.push(olMedium);
    }
    return urls;
  }, [book.coverUrl, book.isbn]);

  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setIndex(0);
    setLoaded(false);
  }, [book.id, book.coverUrl, book.isbn]);

  const currentUrl = candidates[index];
  const advance = () => {
    setLoaded(false);
    setIndex((i) => i + 1);
  };

  return (
    <div
      className={`book-cover ${className}`}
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
          loading="lazy"
          referrerPolicy="no-referrer"
          className={loaded ? "is-loaded" : ""}
          onLoad={(event) => {
            const img = event.currentTarget;
            // Reject 1x1 blank placeholder images from cover CDNs
            if (img.naturalWidth < 12 || img.naturalHeight < 12) {
              advance();
            } else {
              setLoaded(true);
            }
          }}
          onError={advance}
        />
      )}
    </div>
  );
}
