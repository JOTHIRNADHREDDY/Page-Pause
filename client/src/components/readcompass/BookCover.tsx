import { useState, type CSSProperties } from "react";
import type { Book } from "@/lib/readcompass";

type Props = {
  book: Book;
  className?: string;
};

export default function BookCover({ book, className = "" }: Props) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const isbn = book.isbn?.trim() ?? "";
  const hasCover = Boolean(isbn) && !failed;
  const coverUrl = hasCover ? `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-L.jpg` : "";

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
      {hasCover && (
        <img
          src={coverUrl}
          alt={`Cover of ${book.title}`}
          loading="lazy"
          className={loaded ? "is-loaded" : ""}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
