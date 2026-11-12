import { Fragment, useMemo, type ReactNode } from "react";
import type { JSONContent } from "@tiptap/core";
import { foundryTextLink, readFoundryText } from "./foundry-rich-text-format";
import "./foundry-rich-text.css";

export type FoundryCodeRenderer = (code: string, language: string) => ReactNode;
export type FoundryNodeRenderer = (node: JSONContent) => ReactNode | undefined;

function renderNode(
  node: JSONContent,
  renderCode?: FoundryCodeRenderer,
  renderBlock?: FoundryNodeRenderer
): ReactNode {
  const custom = renderBlock?.(node);
  if (custom !== undefined) return custom;
  const children = node.content?.map((child, index) => (
    <Fragment key={index}>{renderNode(child, renderCode, renderBlock)}</Fragment>
  ));
  switch (node.type) {
    case "doc":
      return children;
    case "text":
      return (node.marks || []).reduce<ReactNode>((text, mark) => {
        switch (mark.type) {
          case "bold":
            return <strong>{text}</strong>;
          case "italic":
            return <em>{text}</em>;
          case "strike":
            return <s>{text}</s>;
          case "code":
            return <code>{text}</code>;
          case "link": {
            const href = foundryTextLink(String(mark.attrs?.href || ""));
            return href ? (
              <a
                href={href}
                title={mark.attrs?.title || undefined}
                target={/^https?:/.test(href) ? "_blank" : undefined}
                rel="noopener noreferrer"
              >
                {text}
              </a>
            ) : (
              text
            );
          }
          default:
            return text;
        }
      }, node.text || "");
    case "paragraph":
      return <p>{children || <br />}</p>;
    case "heading": {
      const level = Number(node.attrs?.level);
      return level === 2 ? (
        <h2>{children}</h2>
      ) : level === 3 ? (
        <h3>{children}</h3>
      ) : level === 4 ? (
        <h4>{children}</h4>
      ) : level === 5 ? (
        <h5>{children}</h5>
      ) : (
        <h6>{children}</h6>
      );
    }
    case "bulletList":
      return <ul>{children}</ul>;
    case "orderedList":
      return <ol start={Number(node.attrs?.start ?? 1)}>{children}</ol>;
    case "listItem":
      return <li>{children}</li>;
    case "blockquote": {
      const quote =
        node.content?.length === 1 && node.content[0].type === "paragraph"
          ? node.content[0].content?.map((child, index) => (
              <Fragment key={index}>{renderNode(child, renderCode, renderBlock)}</Fragment>
            ))
          : children;
      return <blockquote>{quote}</blockquote>;
    }
    case "hardBreak":
      return <br />;
    case "horizontalRule":
      return <hr />;
    case "codeBlock": {
      const code = node.content?.map(child => child.text || "").join("") || "",
        language = String(node.attrs?.language || "");
      return renderCode ? (
        renderCode(code, language)
      ) : (
        <pre data-language={language || undefined}>
          <code>{code}</code>
        </pre>
      );
    }
    default:
      return children;
  }
}

export function FoundryDocument({
  document,
  className = "",
  renderCode,
  renderBlock
}: {
  document: JSONContent;
  className?: string;
  renderCode?: FoundryCodeRenderer;
  renderBlock?: FoundryNodeRenderer;
}) {
  return (
    <div className={`foundry-rich-text ${className}`.trim()}>
      {renderNode(document, renderCode, renderBlock)}
    </div>
  );
}

/** Untrusted authored text is rendered as React nodes, never injected HTML. */
export function FoundryRichText({
  text,
  className = "",
  renderCode
}: {
  text: string;
  className?: string;
  renderCode?: FoundryCodeRenderer;
}) {
  const { document, notice } = useMemo(() => readFoundryText(text), [text]);
  return (
    <div className={`foundry-rich-text ${className}`.trim()}>
      {notice && (
        <p className="field-error" role="status">
          {notice}
        </p>
      )}
      {renderNode(document, renderCode)}
    </div>
  );
}
