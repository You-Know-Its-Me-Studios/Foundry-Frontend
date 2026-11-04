import { Fragment, useState, type ReactNode } from "react";
import { Copy, Check } from "@phosphor-icons/react";
import { CourseInstruction } from "./CourseInstruction";

export function LearningInstruction({ text }: { text: string }) {
  return <CourseInstruction text={text} className="course-instruction learning-instruction" renderInline={teachingInline} renderBlockQuote={quote => <blockquote>{teachingInline(quote)}</blockquote>} renderCodeBlock={(code, language) => <LearningCodeBlock code={code} language={language} />} />;
}
function teachingInline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g).map((part, index) => {
    if (/^`[^`]+`$/.test(part)) return <code key={index}>{part.slice(1, -1)}</code>;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={index}>{part.slice(1, -1)}</em>;
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
    return link ? <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a> : <Fragment key={index}>{part}</Fragment>;
  });
}
function LearningCodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false), [error, setError] = useState("");
  async function copy() { try { await navigator.clipboard.writeText(code); setCopied(true); setError(""); } catch { setError("Copy was unavailable. Select and copy the code below."); } }
  const [name, ...rest] = language.split(/\s+/), label = rest.join(" ") || name || "Code";
  return <figure className="learning-code"><figcaption><span>{label}</span><span className="learning-code-actions">{rest.length > 0 && <small>{name}</small>}<button type="button" onClick={() => void copy()} aria-label={copied ? "Code Copied" : "Copy Code"}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy"}</button></span></figcaption><pre data-language={name || undefined}><code>{code.split("\n").map((line, index) => <span className="learning-code-line" key={index}><span aria-hidden="true" className="learning-line-number">{index + 1}</span><span>{/^(?:js|jsx|ts|tsx|javascript|typescript)$/i.test(name) ? syntaxLine(line) : line || " "}</span></span>)}</code></pre>{error && <p role="status">{error}</p>}</figure>;
}
function syntaxLine(line: string): ReactNode[] {
  return line.split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/.*$|\b(?:const|let|var|async|await|return|function|if|else|throw|try|catch|new|export|import|type|interface)\b|\b\d+(?:\.\d+)?\b)/g).map((part, index) => {
    const kind = part.startsWith("//") ? "comment" : /^["']/.test(part) ? "string" : /^\d/.test(part) ? "number" : /^(?:const|let|var|async|await|return|function|if|else|throw|try|catch|new|export|import|type|interface)$/.test(part) ? "keyword" : undefined;
    return kind ? <span key={index} className={`learning-syntax-${kind}`}>{part}</span> : <Fragment key={index}>{part || ""}</Fragment>;
  });
}
