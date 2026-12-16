import { useEffect, useRef, useState } from "react";
import { Check, EnvelopeSimple, MagnifyingGlass, Package, Plus, X } from "@/components/icons";
import { LoadingIcon } from "../../components/loading/Loaders";
import { HOME_TAGS, homeApi, tagLabel, type FoundryEmbed, type HomeTag } from "../homeApi";
import { useOptimisticToggle } from "../homeToggle";
import { errorText } from "../state";
import { ErrorNotice } from "../ui";
import { PopoverLayer, useDismiss } from "./primitives";

const KIND_NAME = {
  product: "Product",
  course: "Course",
  project: "Project",
  blog: "Blog Post",
  glint: "Glint Game"
} as const;

const attachableLine = (item: FoundryEmbed) =>
  item.kind === "product"
    ? [item.priceLabel, item.categoryLabel].filter(Boolean).join(" · ")
    : item.kind === "course"
      ? `${item.priceLabel} · ${item.lessonCount} ${item.lessonCount === 1 ? "Lesson" : "Lessons"}`
      : item.kind === "blog"
        ? item.description
        : item.kind === "glint"
          ? [item.priceLabel, item.genreLabel, item.summary].filter(Boolean).join(" · ")
          : item.tagline || `${item.openRoles} ${item.openRoles === 1 ? "Open Role" : "Open Roles"}`;

/** Attach from Foundry or Glint: the member's own published products, courses, Glint games,
 * blog posts and public projects, with a title search to reach the rest. */
export function AttachMenu({ onPick }: { onPick: (item: FoundryEmbed) => void }) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(""),
    [items, setItems] = useState<FoundryEmbed[]>(),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false), sheet);
  const q = query.trim();
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    // A search waits for a pause in typing, so each keystroke is not a request.
    const timer = setTimeout(
      () =>
        homeApi.attachables(q, controller.signal).then(
          result => {
            setError("");
            setItems(result.items);
          },
          cause => {
            if (!controller.signal.aborted) setError(errorText(cause));
          }
        ),
      q ? 250 : 0
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, q, attempt]);
  return (
    <div className="alloy-home-menu-anchor" ref={box}>
      <button
        type="button"
        className="alloy-icon"
        aria-label="Attach from Foundry or Glint"
        title="Attach a Product, Course, Project, Blog Post, or Glint Game"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <Package size={20} />
      </button>
      {open && (
        <PopoverLayer anchor={box}>
          <div
            className="alloy-home-popover-backdrop"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div ref={sheet} className="alloy-home-popover" role="dialog" aria-label="Attach from Foundry or Glint">
            <div className="alloy-home-popover-head">
              <p className="alloy-home-popover-title">Attach from Foundry &amp; Glint</p>
              <button
                type="button"
                className="alloy-icon alloy-home-popover-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <label className="alloy-home-popover-search">
              <MagnifyingGlass size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search your products, courses, projects, blog posts and Glint games"
                placeholder="Search"
                maxLength={100}
                autoFocus={typeof window !== "undefined" && !!window.matchMedia?.("(pointer: fine)")?.matches}
                value={query}
                onChange={event => setQuery(event.target.value)}
                // Enter searches here; it never sends the post this menu sits in.
                onKeyDown={event => {
                  if (event.key === "Enter") event.preventDefault();
                }}
              />
            </label>
            <div className="alloy-home-popover-list">
              {!items && !error && (
                <span className="alloy-home-popover-note" role="status" aria-label="Loading your work">
                  <LoadingIcon size={18} />
                </span>
              )}
              <ErrorNotice
                error={error}
                retry={() => {
                  setError("");
                  setAttempt(value => value + 1);
                }}
              />
              {items && !items.length && (
                <p className="alloy-home-popover-note">
                  {q
                    ? `Nothing of yours matches "${q}".`
                    : "Publish a product, course, Glint game, or public project to attach it here."}
                </p>
              )}
              {items?.map(item => (
                <button
                  key={`${item.kind}:${item.id}`}
                  type="button"
                  className="alloy-home-attachable"
                  onClick={() => {
                    onPick(item);
                    setOpen(false);
                  }}
                >
                  <small>{KIND_NAME[item.kind]}</small>
                  <strong>{item.title}</strong>
                  <span>{attachableLine(item)}</span>
                </button>
              ))}
            </div>
          </div>
        </PopoverLayer>
      )}
    </div>
  );
}

/** Subscribe or unsubscribe from a creator's opt-in Devlog Digest emails. Open to all verified members. */
export function DevlogDigestButton({
  creatorId,
  name,
  subscribed,
  onSubscribed
}: {
  creatorId: string;
  name: string;
  subscribed: boolean;
  onSubscribed: (on: boolean) => void;
}) {
  const toggle = useOptimisticToggle(
    subscribed,
    on => homeApi.devlogSubscribe(creatorId, on),
    onSubscribed
  );
  return (
    <div className="alloy-home-digest-wrap">
      <button
        type="button"
        className={`alloy-home-digest${subscribed ? " is-subscribed" : ""}`}
        aria-pressed={subscribed}
        aria-label={
          subscribed
            ? `Unsubscribe from ${name}'s Devlog Digest`
            : `Subscribe to ${name}'s Devlog Digest`
        }
        onClick={toggle.toggle}
      >
        {subscribed ? (
          <Check size={14} weight="bold" aria-hidden="true" />
        ) : (
          <EnvelopeSimple size={15} aria-hidden="true" />
        )}
        <span className="alloy-home-digest-state">
          {subscribed ? "Digest Subscribed" : "Devlog Digest"}
        </span>
      </button>
      {toggle.error && (
        <p className="alloy-home-follow-error" role="alert">
          {toggle.error}
        </p>
      )}
    </div>
  );
}

/** One optional tag for a post; the picked tag shows as a chip that can be taken off. */
export function TagMenu({ tag, onPick }: { tag?: HomeTag; onPick: (tag?: HomeTag) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false), sheet);
  if (tag)
    return (
      <span className="alloy-home-tag-chip" data-tag={tag}>
        {tagLabel(tag)}
        <button
          type="button"
          aria-label={`Remove ${tagLabel(tag)} Tag`}
          onClick={() => onPick(undefined)}
        >
          <X size={12} weight="bold" />
        </button>
      </span>
    );
  return (
    <div className="alloy-home-menu-anchor" ref={box}>
      <button
        type="button"
        className="alloy-home-tag-add"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <Plus size={14} weight="bold" aria-hidden="true" /> Tag
      </button>
      {open && (
        <PopoverLayer anchor={box}>
          <div
            className="alloy-home-popover-backdrop"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div ref={sheet} className="alloy-home-popover alloy-home-popover-tags" role="menu" aria-label="Tag">
            <div className="alloy-home-popover-head alloy-home-popover-mobile-head">
              <p className="alloy-home-popover-title">Add Tag</p>
              <button
                type="button"
                className="alloy-icon alloy-home-popover-close"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="alloy-home-popover-tag-items">
              {HOME_TAGS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  className="alloy-home-tag"
                  data-tag={item.id}
                  onClick={() => {
                    onPick(item.id);
                    setOpen(false);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </PopoverLayer>
      )}
    </div>
  );
}
