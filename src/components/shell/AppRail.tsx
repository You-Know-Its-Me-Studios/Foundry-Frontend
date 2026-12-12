import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode
} from "react";
import { UNSAFE_LocationContext } from "react-router-dom";
import { CaretDown, CaretLeft, CaretRight, Plus, X } from "@/components/icons";
import {
  countLabel,
  ShellLink,
  type ShellAction,
  type ShellGroup,
  type ShellLinkItem
} from "./ShellLink";
import {
  setMobileRailOpen,
  setRailCollapsed,
  useMobileRailOpen,
  useRailCollapsed,
  useRailTheater
} from "./railState";
import "./shell.css";

type Tip = { label: string; top: number; left: number };

/**
 * Concept 9 unified collapsible left siderail:
 * - 232px expanded on desktop (>= 960px), 56px icon strip when collapsed (persisted in
 *   localStorage["foundry-rail"] and foundry_rail cookie), 0px hidden in Theater Mode.
 * - Full viewport height (top: 0 -> bottom: 0) with the Foundry studio brand lockup at top
 *   aligned flush with the 48px breadcrumb top bar beside it.
 * - Below 960px, collapses off-canvas and opens as a clean left slide-over drawer.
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
  drawerHead,
  className,
  forceCollapsed,
  mobileDrawer = false
}: {
  /** The navigation landmark's name, usually the app's name. */
  label: string;
  /** Entries that act in place, above the groups, such as Alloy's Jump to…. */
  actions?: ShellAction[];
  groups: ShellGroup[];
  /** Optional utility links pinned above the collapse button in the rail foot (e.g. Pricing). */
  footerLinks?: ShellLinkItem[];
  /** Optional quiet heading above `footerLinks`. */
  footerLabel?: string;
  /** Renders `footerLinks` with quieter visual weight for secondary creator/utility links. */
  footerQuiet?: boolean;
  /** Optional settings link in the rail foot, above the collapse button. */
  settings?: ShellLinkItem;
  /** Brand lockup or publisher header rendered at the top of the rail (aligned with 48px top bar). */
  head?: ReactNode;
  /** Optional custom header content inside the mobile slide-over drawer. */
  drawerHead?: ReactNode;
  className?: string;
  /** Temporarily collapse this rail locally without changing the shared `foundry_rail` cookie. */
  forceCollapsed?: boolean;
  /** Render the responsive left slide-over drawer on mobile (< 960px) when opened from the top bar. */
  mobileDrawer?: boolean;
}) {
  const persistedCollapsed = useRailCollapsed();
  const theater = useRailTheater();
  const mobileOpen = useMobileRailOpen();
  const locationContext = useContext(UNSAFE_LocationContext);
  const locationKey = locationContext?.location.key;
  const [transientExpanded, setTransientExpanded] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const railId = useId();
  const drawerTitleId = useId();
  const drawerRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!forceCollapsed) setTransientExpanded(false);
  }, [forceCollapsed]);

  useEffect(() => {
    if (mobileDrawer && mobileOpen) setMobileRailOpen(false);
    // Close the mobile slide-over drawer whenever the user navigates to a new route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationKey]);

  useEffect(() => {
    if (!mobileDrawer || !mobileOpen) return;
    const element = drawerRef.current;
    if (!element) return;
    if (!element.open) {
      if (typeof element.showModal === "function") element.showModal();
      else element.setAttribute("open", "");
    }
    return () => {
      if (element.open) {
        if (typeof element.close === "function") element.close();
        else element.removeAttribute("open");
      }
    };
  }, [mobileDrawer, mobileOpen]);

  const transientCollapsed = !!forceCollapsed && !persistedCollapsed && !transientExpanded;
  const collapsed = persistedCollapsed || transientCollapsed;
  const rail = useRef<HTMLElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);

  // Only the collapsed 56px icon strip needs floating tooltips on hover/focus.
  const show = (event: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>, text: string) => {
    if ("pointerType" in event && event.pointerType !== "mouse") return;
    const width = rail.current?.getBoundingClientRect().width || 0;
    if (width > 120) return setTip(null);
    const box = event.currentTarget.getBoundingClientRect();
    setTip({ label: text, top: box.top + box.height / 2, left: box.right + 8 });
  };
  const hide = () => setTip(null);

  const renderBadge = (badge: NonNullable<ShellLinkItem["badge"]>) => (
    <span className="app-rail-badge" data-tone={badge.tone || "neutral"} aria-hidden="true">
      {badge.tone === "live" && <span className="app-rail-badge-dot" />}
      <span className="app-rail-badge-text">{badge.label}</span>
    </span>
  );

  const renderItem = (link: ShellLinkItem, inDrawer = false) => (
    <ShellLink
      key={link.href}
      item={link}
      className="app-rail-item"
      onPointerEnter={inDrawer ? undefined : event => show(event, link.label)}
      onPointerLeave={inDrawer ? undefined : hide}
      onFocus={inDrawer ? undefined : event => show(event, link.label)}
      onBlur={inDrawer ? undefined : hide}
      onClick={() => {
        hide();
        if (inDrawer) setMobileRailOpen(false);
      }}
    >
      <span className="app-rail-icon" aria-hidden="true">
        {link.icon}
      </span>
      <span className="app-rail-label">
        {link.label}
        {link.badge && <span className="sr-only">, {link.badge.label}</span>}
        {!!link.count && <span className="sr-only">, {link.count} unread</span>}
      </span>
      {link.badge && renderBadge(link.badge)}
      {!!link.count && (
        <span className="app-rail-count" aria-hidden="true">
          {countLabel(link.count)}
        </span>
      )}
    </ShellLink>
  );

  const renderAction = (entry: ShellAction, inDrawer = false) => {
    const tipLabel = entry.keyLabel ? `${entry.label} (${entry.keyLabel})` : entry.label;
    return (
      <button
        key={entry.id}
        type="button"
        className="app-rail-item"
        aria-haspopup={entry.dialog ? "dialog" : undefined}
        aria-keyshortcuts={entry.keyshortcuts}
        onPointerEnter={inDrawer ? undefined : event => show(event, tipLabel)}
        onPointerLeave={inDrawer ? undefined : hide}
        onFocus={inDrawer ? undefined : event => show(event, tipLabel)}
        onBlur={inDrawer ? undefined : hide}
        onClick={() => {
          hide();
          if (inDrawer) setMobileRailOpen(false);
          entry.onSelect();
        }}
      >
        <span className="app-rail-icon" aria-hidden="true">
          {entry.icon}
        </span>
        <span className="app-rail-label">{entry.label}</span>
        {entry.keyLabel && !inDrawer && (
          <kbd className="app-rail-kbd" aria-hidden="true">
            {entry.keyLabel}
          </kbd>
        )}
      </button>
    );
  };

  const renderGroups = (inDrawer = false) =>
    groups
      .filter(group => group.items.length)
      .map(group => {
        if (group.collapsible) {
          const hasCurrent = group.items.some(entry => Boolean(entry.current));
          const isOpen = openGroups[group.id] ?? (Boolean(group.defaultOpen) || hasCurrent);
          const panelId = `${railId}-${inDrawer ? "drawer" : "rail"}-group-${group.id}`;
          const groupLabel = group.label || "More";
          return (
            <div
              key={group.id}
              className="app-rail-group app-rail-group-collapsible"
              data-surface={group.surface}
              role="group"
              aria-label={groupLabel}
            >
              <button
                type="button"
                className="app-rail-group-toggle"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onPointerEnter={inDrawer ? undefined : event => show(event, groupLabel)}
                onPointerLeave={inDrawer ? undefined : hide}
                onFocus={inDrawer ? undefined : event => show(event, groupLabel)}
                onBlur={inDrawer ? undefined : hide}
                onClick={() => {
                  hide();
                  setOpenGroups(previous => ({ ...previous, [group.id]: !isOpen }));
                }}
              >
                <span className="app-rail-group-toggle-strip-icon" aria-hidden="true">
                  <Plus size={15} />
                </span>
                <span className="app-rail-group-toggle-label">{groupLabel}</span>
                <span className="app-rail-group-caret" aria-hidden="true">
                  {isOpen ? (
                    <CaretDown size={13} weight="bold" />
                  ) : (
                    <CaretRight size={13} weight="bold" />
                  )}
                </span>
              </button>
              {isOpen && (
                <div id={panelId} className="app-rail-group-items">
                  {group.items.map(link => renderItem(link, inDrawer))}
                </div>
              )}
            </div>
          );
        }
        return (
          <div
            key={group.id}
            className="app-rail-group"
            data-surface={group.surface}
            role="group"
            aria-label={group.label || undefined}
          >
            {group.label && (
              <p className="app-rail-group-label" aria-hidden="true">
                {group.label}
              </p>
            )}
            {group.items.map(link => renderItem(link, inDrawer))}
          </div>
        );
      });

  const toggleLabel = collapsed ? "Expand Sidebar" : "Collapse Sidebar";
  return (
    <>
      <nav
        ref={rail}
        className={`app-rail${className ? ` ${className}` : ""}`}
        data-rail-transient={transientCollapsed ? "collapsed" : undefined}
        data-rail-theater={theater ? "true" : undefined}
        aria-label={label}
      >
        {head && <div className="app-rail-head">{head}</div>}
        <div className="app-rail-scroll" onScroll={hide}>
          {!!actions?.length && (
            <div className="app-rail-group">{actions.map(entry => renderAction(entry, false))}</div>
          )}
          {renderGroups(false)}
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
              {footerLinks.map(link => renderItem(link, false))}
            </div>
          )}
          {settings && renderItem(settings, false)}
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
              {collapsed ? <CaretRight size={15} /> : <CaretLeft size={15} />}
            </span>
            <span className="app-rail-label" aria-hidden="true">
              Collapse
            </span>
          </button>
        </div>
        {tip && (
          <span
            className="app-rail-tooltip"
            aria-hidden="true"
            style={{ top: tip.top, left: tip.left }}
          >
            {tip.label}
          </span>
        )}
      </nav>
      {mobileDrawer && mobileOpen && (
        <dialog
          ref={drawerRef}
          className="app-rail-drawer"
          aria-labelledby={drawerTitleId}
          onClose={() => setMobileRailOpen(false)}
          onClick={event => {
            if (event.target === event.currentTarget) setMobileRailOpen(false);
          }}
        >
          <div className="app-rail-drawer-head">
            <div id={drawerTitleId} className="app-rail-drawer-title">
              {drawerHead ?? label}
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Close Navigation"
              onClick={() => setMobileRailOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="app-rail-drawer-body">
            {!!actions?.length && (
              <div className="app-rail-group">{actions.map(entry => renderAction(entry, true))}</div>
            )}
            {renderGroups(true)}
          </div>
          {(!!footerLinks?.length || settings) && (
            <div className="app-rail-drawer-foot">
              {footerLinks?.map(link => renderItem(link, true))}
              {settings && renderItem(settings, true)}
            </div>
          )}
        </dialog>
      )}
    </>
  );
}
