import { useEffect, useState } from "react";
import type { CodeLanguage } from "./homeText";
import { HomeCodeCaption } from "./HomeCodeCaption";
import { highlightPieces } from "./homeCode";
import "./home-feed.css";

/** A posted code block. It shows as plain text until its language support loads. */
export default function HomeCodeView({ code, language }: { code: string; language: CodeLanguage }) {
  const [pieces, setPieces] = useState<{ text: string; className: string }[]>();
  useEffect(() => {
    let alive = true;
    void highlightPieces(code, language)
      .then(result => {
        if (alive) setPieces(result);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [code, language]);
  return (
    <figure className="alloy-home-code">
      <HomeCodeCaption code={code} language={language} />
      <pre>
        <code>
          {pieces
            ? pieces.map((piece, index) =>
                piece.className ? (
                  <span key={index} className={piece.className}>
                    {piece.text}
                  </span>
                ) : (
                  piece.text
                )
              )
            : code}
        </code>
      </pre>
    </figure>
  );
}
