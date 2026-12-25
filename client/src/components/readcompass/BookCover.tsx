import { useState, type CSSProperties } from "react";
import type { Book } from "@/lib/readcompass";

type Props = {
  book: Book;
  className?: string;
};

export default function BookCover({ book, className = "" }: Props) {
  const [failed, setFailed] = useState(false);
  const coverUrl = `https://covers.openlibrary.org/b/isbn/${book.isbn}-L.jpg`;
  return (
    <div
      className={`book-cover ${className}`}
      style={{ "--cover-color": book.palette } as CSSProperties}
      aria-label={`Cover of ${book.title} by ${book.author}`}
    >
      {!failed ? (
        <img
          src={coverUrl}
          alt={`Cover of ${book.title}`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="cover-fallback" aria-hidden="true">
          <span className="cover-rule" />
          <span className="cover-title">{book.title}</span>
          <span className="cover-author">{book.author}</span>
          <span className="cover-leaf">✳</span>
        </div>
      )}
    </div>
  );
}
