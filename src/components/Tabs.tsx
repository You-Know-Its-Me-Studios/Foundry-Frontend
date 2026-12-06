import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

export type TabItem<T extends string = string> = { value: T; label: ReactNode; count?: number };
const tabId = (id: string, value: string) => `${id}-tab-${value}`;
const panelId = (id: string, value: string) => `${id}-panel-${value}`;

/** In-page view switching for Foundry and Alloy. One tab stop; Left, Right, Home
 * and End move and select; each tab names its panel. `className` carries the
 * visual variant, so the two applications share behavior without sharing a look. */
export function Tabs<T extends string>({
  id,
  label,
  items,
  value,
  onChange,
  className = "tab-bar"
}: {
  /** Shared with the matching TabPanel elements. */
  id: string;
  label: string;
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const tabs = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    tabs.current.get(value)?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [value]);
  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const current = items.findIndex(item => item.value === value);
    const next =
      event.key === "ArrowRight"
        ? (current + 1) % items.length
        : event.key === "ArrowLeft"
          ? (current - 1 + items.length) % items.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : -1;
    if (next < 0 || !items[next]) return;
    event.preventDefault();
    onChange(items[next].value);
    tabs.current.get(items[next].value)?.focus();
  };
  return (
    <div className={className} role="tablist" aria-label={label}>
      {items.map(item => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            id={tabId(id, item.value)}
            aria-selected={selected}
            aria-controls={panelId(id, item.value)}
            tabIndex={selected ? 0 : -1}
            className={selected ? "active" : undefined}
            onKeyDown={move}
            onClick={() => {
              if (!selected) onChange(item.value);
            }}
            ref={node => {
              if (node) tabs.current.set(item.value, node);
              else tabs.current.delete(item.value);
            }}
          >
            {item.label}
            {item.count !== undefined && <span className="count">{item.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** `keepMounted` preserves a hidden panel's state, such as an open form. */
export function TabPanel({
  id,
  value,
  active,
  keepMounted = false,
  className,
  children
}: {
  id: string;
  value: string;
  active: boolean;
  keepMounted?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={panelId(id, value)}
      aria-labelledby={tabId(id, value)}
      hidden={!active}
      className={className}
    >
      {(active || keepMounted) && children}
    </div>
  );
}
