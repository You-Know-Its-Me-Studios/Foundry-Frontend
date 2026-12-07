import { useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Question, X } from "@/components/icons";
import { AppContext } from "../../app/state";
import { shouldDismissOnEscape } from "../../app/keyboardShortcuts";
import {
  PLATFORM_GLOSSARY,
  WORKSPACE_TIPS,
  type GlossaryTermId,
  type WorkspaceTipId
} from "../../content/platform-glossary";
import { Link } from "../ApplicationNavigation";
import "./hint-tip.css";

export interface HintTipProps {
  /** Key in PLATFORM_GLOSSARY for consistent platform-wide wording. */
  term?: GlossaryTermId;
  /** Custom title when not referencing a glossary key. */
  title?: string;
  /** Custom 1-sentence explanation when not referencing a glossary key. */
  text?: string;
  /** Optional internal /help link shown inside the popover. */
  helpHref?: string;
  /** Popover horizontal alignment relative to the trigger. */
  align?: "center" | "start" | "end";
  /** Optional inline trigger text; omit to render a quiet `?` icon trigger. */
  children?: ReactNode;
}

/** Subtle click/tap popover that explains unfamiliar Foundry terms in plain English right where
 * they appear without adding modal tours or clutter. */
export function HintTip({ term, title, text, helpHref, align = "center", children }: HintTipProps) {
  const entry = term ? PLATFORM_GLOSSARY[term] : undefined;
  const resolvedTitle = title ?? entry?.title ?? "";
  const resolvedBody = text ?? entry?.body ?? "";
  const resolvedHelp = helpHref ?? (entry && "helpHref" in entry ? entry.helpHref : undefined);

  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (shouldDismissOnEscape(event, rootRef.current)) {
        event.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!resolvedBody) return null;

  return (
    <span ref={rootRef} className={`hint-tip hint-tip-align-${align}`}>
      <button
        type="button"
        className={`hint-tip-trigger${children ? " hint-tip-trigger-inline" : ""}`}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={children ? undefined : `What is ${resolvedTitle || "this"}?`}
        title={`What is ${resolvedTitle || "this"}?`}
        onClick={event => {
          event.stopPropagation();
          setOpen(prev => !prev);
        }}
      >
        {children || <Question size={13} aria-hidden="true" />}
      </button>
      {open && (
        <span id={popoverId} role="region" aria-label={resolvedTitle || "Hint"} className="hint-tip-popover">
          {resolvedTitle && <strong className="hint-tip-title">{resolvedTitle}</strong>}
          <p className="hint-tip-body">{resolvedBody}</p>
          {resolvedHelp && (
            <Link className="text-link hint-tip-link" to={resolvedHelp} onClick={() => setOpen(false)}>
              Learn more
            </Link>
          )}
        </span>
      )}
    </span>
  );
}

const tipStorageKey = (profileId: string | null | undefined, id: WorkspaceTipId) =>
  `foundry:first-visit-tip:${profileId || "member"}:${id}`;

function readDismissed(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** Quiet, dismissible 1-line orientation tip shown once per workspace home until the member clicks
 * "Got it". Never steals focus or blocks interaction. */
export function FirstVisitTip({ id }: { id: WorkspaceTipId }) {
  const profileId = useContext(AppContext)?.data.session.profileId;
  const key = tipStorageKey(profileId, id);
  const [dismissed, setDismissed] = useState(() => readDismissed(key));

  useEffect(() => {
    setDismissed(readDismissed(key));
  }, [key]);

  if (dismissed) return null;
  const copy = WORKSPACE_TIPS[id];

  return (
    <aside className="first-visit-tip" aria-label={copy.title}>
      <div className="first-visit-tip-copy">
        <strong>{copy.title}</strong>
        <p>
          {copy.body}{" "}
          {copy.helpHref && (
            <Link className="text-link" to={copy.helpHref}>
              Quick guide
            </Link>
          )}
        </p>
      </div>
      <button
        type="button"
        className="first-visit-tip-dismiss"
        onClick={() => {
          try {
            localStorage.setItem(key, "1");
          } catch {
            // Still hides for the current visit if storage is unavailable.
          }
          setDismissed(true);
        }}
      >
        <X size={13} aria-hidden="true" />
        Got it
      </button>
    </aside>
  );
}
