import { Fragment, type ReactNode } from "react";
import "./course-instruction.css";
function inline(text: string): ReactNode[] {
  return text
    .split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g)
    .map((part, index) => {
      if (/^`[^`]+`$/.test(part)) return <code key={index}>{part.slice(1, -1)}</code>;
      if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
      if (link)
        return (
          <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">
            {link[1]}
          </a>
        );
      return <Fragment key={index}>{part}</Fragment>;
    });
}
/** Render the supported teaching markup as React text, never executable HTML. */
export function CourseInstruction({
  text,
  renderInline = inline,
  className = "course-instruction",
  renderCodeBlock,
  renderBlockQuote
}: {
  text: string;
  renderInline?: (text: string) => ReactNode[];
  className?: string;
  renderCodeBlock?: (code: string, language: string) => ReactNode;
  renderBlockQuote?: (quote: string) => ReactNode;
}) {
  const lines = text.replace(/\r\n/g, "\n").split("\n"),
    blocks: ReactNode[] = [];
  for (let i = 0; i < lines.length;) {
    if (!lines[i].trim()) {
      i++;
      continue;
    }
    if (lines[i].startsWith("```")) {
      const language = lines[i++].slice(3).trim(),
        code: string[] = [];
      while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push(
        renderCodeBlock ? (
          <Fragment key={i}>{renderCodeBlock(code.join("\n"), language)}</Fragment>
        ) : (
          <pre key={i} data-language={language || undefined}>
            <code>{code.join("\n")}</code>
          </pre>
        )
      );
      continue;
    }
    if (renderBlockQuote && /^>\s/.test(lines[i])) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s/.test(lines[i])) quote.push(lines[i++].replace(/^>\s/, ""));
      blocks.push(<Fragment key={i}>{renderBlockQuote(quote.join("\n"))}</Fragment>);
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(lines[i]);
    if (heading) {
      const content = renderInline(heading[2]);
      blocks.push(
        heading[1].length === 1 ? (
          <h2 key={i}>{content}</h2>
        ) : heading[1].length === 2 ? (
          <h3 key={i}>{content}</h3>
        ) : (
          <h4 key={i}>{content}</h4>
        )
      );
      i++;
      continue;
    }
    if (/^[-*]\s+/.test(lines[i])) {
      const items: ReactNode[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]))
        items.push(<li key={i}>{renderInline(lines[i++].replace(/^[-*]\s+/, ""))}</li>);
      blocks.push(<ul key={i}>{items}</ul>);
      continue;
    }
    const ordered = /^(\d+)\.\s+(.+)$/.exec(lines[i]);
    if (ordered) {
      const items: ReactNode[] = [],
        start = Number(ordered[1]);
      let expected = start;
      while (i < lines.length) {
        const item = /^(\d+)\.\s+(.+)$/.exec(lines[i]);
        if (!item || Number(item[1]) !== expected) break;
        items.push(<li key={i}>{renderInline(item[2])}</li>);
        i++;
        expected++;
      }
      blocks.push(
        <ol key={i} start={start}>
          {items}
        </ol>
      );
      continue;
    }
    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      (!renderBlockQuote || !/^>\s/.test(lines[i])) &&
      !/^(?:#{1,3}\s|```|[-*]\s|\d+\.\s)/.test(lines[i])
    )
      paragraph.push(lines[i++]);
    if (!paragraph.length) paragraph.push(lines[i++]);
    blocks.push(<p key={i}>{renderInline(paragraph.join("\n"))}</p>);
  }
  return <div className={className}>{blocks}</div>;
}
