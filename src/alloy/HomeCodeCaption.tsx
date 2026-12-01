import { useEffect, useState } from "react";
import { Check, Copy } from "@/components/icons";
import { CODE_LANGUAGE_LABELS, type CodeLanguage } from "./homeText";
import "./home-feed.css";

/** A posted code block's top bar: its language and a one-click Copy. */
export function HomeCodeCaption({ code, language }: { code: string; language: CodeLanguage }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <figcaption>
      <span>{CODE_LANGUAGE_LABELS[language]}</span>
      <button
        type="button"
        className="alloy-home-code-copy"
        aria-label={copied ? "Code copied" : "Copy code"}
        onClick={() =>
          void navigator.clipboard?.writeText(code).then(
            () => setCopied(true),
            () => undefined
          )
        }
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? "Copied" : "Copy"}
      </button>
    </figcaption>
  );
}
