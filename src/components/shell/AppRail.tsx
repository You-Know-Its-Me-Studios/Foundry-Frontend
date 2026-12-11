import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { CaretDown, CaretLeft, CaretRight, Plus } from "@/components/icons";
import {
  countLabel,
  ShellLink,
  type ShellAction,
  type ShellGroup,
  type ShellLinkItem
} from "./ShellLink";
import { setRailCollapsed, useRailCollapsed } from "./railState";
import "./shell.css";

type Tip = { label: string; top: number; left: number };

/**
 * Every app's own navigation: one left rail, the same in Foundry, Alloy, Glint and Glint Studio.
 * 248px from 1024px wide, or the 64px strip of icons (with tooltips) when the member collapses it,
 * which every app remembers. Tablets always get the strip; phones use PhoneNav instead.
 */
export function AppRail({
  label,
  actions,
  groups,
  footerLinks,
  footerLabel,
  footerQuiet = false,
  settings,
  head,
  className,
  forceCollapsed
}: {
  /** The navigation landmark's name, usually the app's name. */
  label: string;
  /** Entries that act in place, above the groups, such as Alloy's Jump to…. */
  actions?: ShellAction[];
  groups: ShellGroup[];
  /** Optional utility links pinned above settings in the rail foot (e.g., Pricing or For Creators). */
  footerLinks?: ShellLinkItem[];
  /** Optional quiet heading above `footerLinks` (e.g., "For Creators" on Glint Arcade). */
  footerLabel?: string;
  /** Renders `footerLinks` with quieter visual weight for secondary creator/utility links. */
  footerQuiet?: boolean;
  /** The rail's foot: the app's settings, above the collapse button. */
  settings?: ShellLinkItem;
  /** A line above the groups, such as Glint Studio's publisher. */
  head?: ReactNode;
  className?: string;
  /** Temporarily collapse this rail locally without changing the shared `foundry_rail` cookie. */
  forceCollapsed?: boolean;
}) {
  const persistedCollapsed = useRailCollapsed();
  const [transientExpanded, setTransientExpanded] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const railId = useId();
  useEffect(() => {
    if (!forceCollapsed) setTransientExpanded(false);
  }, [forceCollapsed]);
  const transientCollapsed = !!forceCollapsed && !persistedCollapsed && !transientExpanded;
  const collapsed = persistedCollapsed || transientCollapsed;
  const rail = useRef<HTMLElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  // Only the strip of icons needs names on hover or focus; the wide rail shows them.
  const show = (event: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>, text: string) => {
    if ("pointerType" in event && event.pointerType !== "mouse") return;
    const width = rail.current?.getBoundingClientRect().width || 0;
    if (width > 120) return setTip(null);
    const box = event.currentTarget.getBoundingClientRect();
    setTip({ label: text, top: box.top + box.height / 2, left: box.right + 8 });
  };
  const hide = () => setTip(null);
  const item = (link: ShellLinkItem) => (
    <ShellLink
      key={link.href}
      item={link}
      className="app-rail-item"
      onPointerEnter={event => show(event, link.label)}
      onPointerLeave={hide}
      onFocus={event => show(event, link.label)}
      onBlur={hide}
      onClick={hide}
    >
      <span className="app-rail-icon" aria-hidden="true">
        {link.icon}
      </span>
      <span className="app-rail-label">
        {link.label}
        {!!link.count && <span className="sr-only">, {link.count} unread</span>}
      </span>
      {!!link.count && (
        <span className="app-rail-count" aria-hidden="true">
          {countLabel(link.count)}
        </span>
      )}
    </ShellLink>
  );
  const action = (entry: ShellAction) => {
    const tipLabel = entry.keyLabel ? `${entry.label} (${entry.keyLabel})` : entry.label;
    return (
      <button
        key={entry.id}
        type="button"
        className="app-rail-item"
        aria-haspopup={entry.dialog ? "dialog" : undefined}
        aria-keyshortcuts={entry.keyshortcuts}
        onPointerEnter={event => show(event, tipLabel)}
        onPointerLeave={hide}
        onFocus={event => show(event, tipLabel)}
        onBlur={hide}
        onClick={() => {
          hide();
          entry.onSelect();
        }}
      >
        <span className="app-rail-icon" aria-hidden="true">
          {entry.icon}
        </span>
        <span className="app-rail-label">{entry.label}</span>
        {entry.keyLabel && (
          <kbd className="app-rail-kbd" aria-hidden="true">
            {entry.keyLabel}
          </kbd>
        )}
      </button>
    );
  };
  const toggleLabel = collapsed ? "Expand Sidebar" : "Collapse Sidebar";
  return (
    <nav
      ref={rail}
      className={`app-rail${className ? ` ${className}` : ""}`}
      data-rail-transient={transientCollapsed ? "collapsed" : undefined}
      aria-label={label}
    >
      {head && <div className="app-rail-head">{head}</div>}
      <div className="app-rail-scroll" onScroll={hide}>
        {!!actions?.length && <div className="app-rail-group">{actions.map(action)}</div>}
        {groups
          .filter(group => group.items.length)
          .map(group => {
            if (group.collapsible) {
              const hasCurrent = group.items.some(entry => Boolean(entry.current));
              const isOpen = openGroups[group.id] ?? (Boolean(group.defaultOpen) || hasCurrent);
              const panelId = `${railId}-group-${group.id}`;
              const groupLabel = group.label || "More";
              return (
                <div
                  key={group.id}
                  className="app-rail-group app-rail-group-collapsible"
                  role="group"
                  aria-label={groupLabel}
                >
                  <button
                    type="button"
                    className="app-rail-group-toggle"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onPointerEnter={event => show(event, groupLabel)}
                    onPointerLeave={hide}
                    onFocus={event => show(event, groupLabel)}
                    onBlur={hide}
                    onClick={() => {
                      hide();
                      setOpenGroups(previous => ({ ...previous, [group.id]: !isOpen }));
                    }}
                  >
                    <span className="app-rail-group-toggle-strip-icon" aria-hidden="true">
                      <Plus size={18} />
                    </span>
                    <span className="app-rail-group-toggle-label">{groupLabel}</span>
                    <span className="app-rail-group-caret" aria-hidden="true">
                      {isOpen ? <CaretDown size={14} weight="bold" /> : <CaretRight size={14} weight="bold" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div id={panelId} className="app-rail-group-items">
                      {group.items.map(item)}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <div
                key={group.id}
                className="app-rail-group"
                role="group"
                aria-label={group.label || undefined}
              >
                {group.label && (
                  <p className="app-rail-group-label" aria-hidden="true">
                    {group.label}
                  </p>
                )}
                {group.items.map(item)}
              </div>
            );
          })}
      </div>
      <div className="app-rail-foot">
        {!!footerLinks?.length && (
          <div
            className={`app-rail-foot-group${footerQuiet ? " app-rail-foot-quiet" : ""}`}
            role="group"
            aria-label={footerLabel || undefined}
          >
            {footerLabel && (
              <p className="app-rail-group-label app-rail-foot-label" aria-hidden="true">
                {footerLabel}
              </p>
            )}
            {footerLinks.map(item)}
          </div>
        )}
        {settings && item(settings)}
        <button
          type="button"
          className="app-rail-item app-rail-collapse"
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          onPointerEnter={event => show(event, toggleLabel)}
          onPointerLeave={hide}
          onFocus={event => show(event, toggleLabel)}
          onBlur={hide}
          onClick={() => {
            hide();
            if (transientCollapsed) {
              setTransientExpanded(true);
            } else {
              if (forceCollapsed && persistedCollapsed) setTransientExpanded(true);
              setRailCollapsed(!persistedCollapsed);
            }
          }}
        >
          <span className="app-rail-icon" aria-hidden="true">
            {collapsed ? <CaretRight size={20} /> : <CaretLeft size={20} />}
          </span>
          <span className="app-rail-label" aria-hidden="true">
            Collapse
          </span>
        </button>
      </div>
      {tip && (
        <span className="app-rail-tooltip" aria-hidden="true" style={{ top: tip.top, left: tip.left }}>
          {tip.label}
        </span>
      )}
    </nav>
  );
}
