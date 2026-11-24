import { useLayoutEffect } from "react";

/** Marks `<html>` with `data-<name>` while a component that changes page-wide styles is shown,
 * so those styles use an attribute selector instead of a document-wide `:has()`, which the
 * browser re-checks on every change to the page. Uses are counted: the flag stays while any
 * one of them is shown. */
export function useRootFlag(name: string, active = true) {
  useLayoutEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.dataset[name] = String(Number(root.dataset[name] || 0) + 1);
    return () => {
      const remaining = Number(root.dataset[name] || 1) - 1;
      if (remaining > 0) root.dataset[name] = String(remaining);
      else delete root.dataset[name];
    };
  }, [name, active]);
}
/** `useRootFlag` for as long as this element is rendered. */
export function RootFlag({ name }: { name: string }) {
  useRootFlag(name);
  return null;
}
