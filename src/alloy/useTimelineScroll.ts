import { useCallback, useLayoutEffect, useRef, useState } from "react";

export function revealMessage(node: HTMLElement) {
  const container = node.closest<HTMLElement>(".alloy-history");
  if (container)
    container.scrollTop +=
      node.getBoundingClientRect().top -
      container.getBoundingClientRect().top -
      Math.max(0, (container.clientHeight - node.clientHeight) / 2);
}

export function useTimelineScroll(
  view: string,
  revision: string,
  target?: string | null,
  contextual = false,
  latest = "",
) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const following = useRef(true),
    force = useRef(false),
    initialized = useRef("");
  const anchor = useRef<{ key: string; offset: number } | undefined>(undefined);
  const [newMessages, setNewMessages] = useState(false);
  const last = useRef("");
  const reveal = useRef<string | null>(null);
  const capture = useCallback(() => {
    if (!container) return;
    const top = container.getBoundingClientRect().top;
    const row = [
      ...container.querySelectorAll<HTMLElement>("[data-message-key]"),
    ].find((node) => node.getBoundingClientRect().bottom > top + 1);
    anchor.current = row
      ? {
          key: row.dataset.messageKey!,
          offset: row.getBoundingClientRect().top - top,
        }
      : undefined;
  }, [container]);
  const bottom = useCallback(() => {
    if (!container) return;
    following.current = true;
    container.scrollTop = container.scrollHeight;
    capture();
    setNewMessages(false);
  }, [container, capture]);
  const restore = useCallback(() => {
    if (!container) return;
    if (following.current) {
      container.scrollTop = container.scrollHeight;
      return;
    }
    const saved = anchor.current;
    const row =
      saved &&
      [...container.querySelectorAll<HTMLElement>("[data-message-key]")].find(
        (node) => node.dataset.messageKey === saved.key,
      );
    if (row && saved)
      container.scrollTop +=
        row.getBoundingClientRect().top -
        container.getBoundingClientRect().top -
        saved.offset;
  }, [container]);
  useLayoutEffect(() => {
    if (!container) return;
    function scroll() {
      following.current =
        container!.scrollHeight -
          container!.scrollTop -
          container!.clientHeight <
        64;
      if (following.current) setNewMessages(false);
      capture();
    }
    container.addEventListener("scroll", scroll, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => {
            restore();
            capture();
          });
    observer?.observe(container);
    if (container.firstElementChild)
      observer?.observe(container.firstElementChild);
    return () => {
      container.removeEventListener("scroll", scroll);
      observer?.disconnect();
    };
  }, [container, capture, restore]);
  useLayoutEffect(() => {
    if (!container) return;
    if (initialized.current !== view) {
      initialized.current = view;
      reveal.current = null;
      anchor.current = undefined;
      following.current = !contextual;
      setNewMessages(false);
      last.current = latest;
      if (contextual) container.scrollTop = 0;
    }
    if (target && reveal.current !== target) {
      const node = document.getElementById(`alloy-message-${target}`);
      if (node && container.contains(node)) {
        following.current = false;
        revealMessage(node);
        reveal.current = target;
      }
    } else if (force.current) {
      force.current = false;
      bottom();
    } else {
      restore();
      if (
        !contextual &&
        !following.current &&
        last.current &&
        latest !== last.current
      )
        setNewMessages(true);
    }
    last.current = latest;
    capture();
  }, [
    container,
    view,
    revision,
    target,
    contextual,
    latest,
    bottom,
    restore,
    capture,
  ]);
  return {
    ref: setContainer,
    bottom,
    newMessages,
    following,
    requestBottom: () => {
      force.current = true;
      following.current = true;
    },
  };
}
