import type { KeyboardEvent, MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../app/state";
import "../markdown.css";

/** Selects the tab with this label in every tab set on the page, so picking "Godot" once shows
 * Godot everywhere. Sets without that label keep their current tab. */
function selectTab(label: string, focus?: HTMLButtonElement) {
  for (const set of document.querySelectorAll<HTMLElement>(".md-tabs")) {
    const tabs = [...set.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    if (!tabs.some(tab => tab.dataset.tabLabel === label)) continue;
    for (const tab of tabs) {
      const selected = tab.dataset.tabLabel === label;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute("aria-controls") || "");
      if (panel) panel.hidden = !selected;
    }
  }
  focus?.focus();
}

/**
 * Content HTML built by scripts/markdown-content.mjs (blog posts, Help articles): already
 * highlighted and sanitized. Each code block's Copy button copies its code; tab sets switch on
 * click and with the arrow, Home and End keys; links to other Foundry pages open in the app.
 */
export function MarkdownBody({ html, className }: { html: string; className?: string }) {
  const { toast } = useApp();
  const navigate = useNavigate();
  const click = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const link = target.closest<HTMLAnchorElement>("a[href]");
    const href = link?.getAttribute("href") || "";
    if (link && href.startsWith("/") && !href.startsWith("//") && !link.target && event.button === 0 && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      navigate(href);
      return;
    }
    const tab = target.closest<HTMLButtonElement>('.md-tabs [role="tab"]');
    if (tab?.dataset.tabLabel) return selectTab(tab.dataset.tabLabel);
    const button = target.closest<HTMLButtonElement>("[data-copy-code]");
    if (!button) return;
    const code = button.closest(".md-code")?.querySelector("code")?.textContent || "";
    navigator.clipboard
      .writeText(code)
      .then(() => {
        button.textContent = "Copied";
        window.setTimeout(() => (button.textContent = "Copy"), 1600);
      })
      .catch(() => toast("Your browser didn't allow copying. Select the code and copy it instead."));
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tab = (event.target as HTMLElement).closest<HTMLButtonElement>('.md-tabs [role="tab"]');
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const tabs = [...(tab.closest('[role="tablist"]')?.querySelectorAll<HTMLButtonElement>('[role="tab"]') || [])];
    const index = tabs.indexOf(tab);
    const next =
      event.key === "Home" ? tabs[0] : event.key === "End" ? tabs[tabs.length - 1] : tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    if (!next?.dataset.tabLabel) return;
    event.preventDefault();
    selectTab(next.dataset.tabLabel, next);
  };
  return (
    // The handlers serve the buttons inside the built HTML; the container itself isn't interactive.
    <div className={className ? `md-body ${className}` : "md-body"} onClick={click} onKeyDown={keyDown} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
