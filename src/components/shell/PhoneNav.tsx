import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { DotsThree, X } from "@/components/icons";
import { useRootFlag } from "../../app/rootFlags";
import { Link } from "../ApplicationNavigation";
import { FamilySwitchProduct } from "../FamilyAccountCues";
import {
  countLabel,
  ShellLink,
  SWITCHER_SURFACE,
  type ShellAction,
  type ShellApp,
  type ShellGroup,
  type ShellLinkItem
} from "./ShellLink";
import { useUnifiedShellContext } from "./shellContext";
import "./shell.css";

/** A bottom tab that opens a labelled modal sheet instead of navigating directly. */
export type PhoneSheetTab = {
  kind: "sheet";
  id: string;
  label: string;
  icon: ReactNode;
  current?: boolean | "page" | "true";
  count?: number;
  title: string;
  renderContent: (close: () => void) => ReactNode;
};

export type PhoneTab = ShellLinkItem | PhoneSheetTab;

function isSheetTab(tab: PhoneTab): tab is PhoneSheetTab {
  return "kind" in tab && tab.kind === "sheet";
}

const UNIFIED_SWITCH_PILLS: ReadonlyArray<{
  key: ShellApp;
  label: string;
  to: string;
}> = [
  { key: "foundry", label: "Foundry", to: "/" },
  { key: "alloy", label: "Alloy", to: "/alloy" },
  { key: "glint", label: "Glint", to: "/glint" }
];

/**
 * Compact mobile bottom navigation (< 960px): four primary destinations and More along the bottom.
 * Inside the unified single-domain shell, switching between Foundry, Alloy, and Glint uses
 * in-app React Router Links with zero subdomain reload.
 */
export function PhoneNav({
  app,
  label,
  tabs,
  actions,
  groups,
  account
}: {
  app: ShellApp;
  /** The app's name, for the tab bar's landmark. */
  label: string;
  tabs: PhoneTab[];
  /** The rail's entries that act in place; they lead the drawer's destinations. */
  actions?: ShellAction[];
  /** The rail's groups, with its settings link. */
  groups: ShellGroup[];
  account?: ReactNode;
}) {
  useRootFlag("phoneTabs");
  const { isInsideUnifiedLayout } = useUnifiedShellContext();
  const location = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const sheetDialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null);
  const id = useId(),
    titleId = useId(),
    sheetId = useId(),
    sheetTitleId = useId();
  const activeSheet = tabs.find(
    (tab): tab is PhoneSheetTab => isSheetTab(tab) && tab.id === activeSheetId
  );
  const hasSheetTabs = tabs.some(isSheetTab);
  useEffect(() => {
    setOpen(false);
    setActiveSheetId(null);
  }, [location.key]);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  useEffect(() => {
    const element = sheetDialog.current;
    if (!element) return;
    if (activeSheet && !element.open) element.showModal();
    if (!activeSheet && element.open) element.close();
  }, [activeSheet]);
  const close = () => setOpen(false);
  const closeSheet = () => setActiveSheetId(null);
  const activeSurface = app === "studio" ? "glint" : app;
  const useUnifiedPills = isInsideUnifiedLayout || app === "foundry";

  return (
    <>
      <nav className="phone-tabs" aria-label={`${label} tabs`}>
        {tabs.map(tab =>
          isSheetTab(tab) ? (
            <button
              key={tab.id}
              type="button"
              className="phone-tab"
              aria-haspopup="dialog"
              aria-expanded={activeSheetId === tab.id}
              aria-controls={sheetId}
              aria-current={tab.current === true ? "page" : tab.current || undefined}
              onClick={() => {
                setOpen(false);
                setActiveSheetId(current => (current === tab.id ? null : tab.id));
              }}
            >
              <span className="phone-tab-icon" aria-hidden="true">
                {tab.icon}
                {!!tab.count && <span className="phone-tab-count">{countLabel(tab.count)}</span>}
              </span>
              <span className="phone-tab-label">
                {tab.label}
                {!!tab.count && <span className="sr-only">, {tab.count} unread</span>}
              </span>
            </button>
          ) : (
            <ShellLink key={tab.href} item={tab} className="phone-tab">
              <span className="phone-tab-icon" aria-hidden="true">
                {tab.icon}
                {!!tab.count && <span className="phone-tab-count">{countLabel(tab.count)}</span>}
              </span>
              <span className="phone-tab-label">
                {tab.label}
                {!!tab.count && <span className="sr-only">, {tab.count} unread</span>}
              </span>
            </ShellLink>
          )
        )}
        <button
          type="button"
          className="phone-tab"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            setActiveSheetId(null);
            setOpen(true);
          }}
        >
          <span className="phone-tab-icon" aria-hidden="true">
            <DotsThree size={20} weight="bold" />
          </span>
          <span className="phone-tab-label">More</span>
        </button>
      </nav>
      <dialog
        ref={dialog}
        id={id}
        className="phone-drawer family-popover"
        aria-labelledby={titleId}
        // Escape closes the dialog itself; the browser returns focus to More.
        onClose={close}
        onClick={event => {
          // A press on the backdrop lands on the dialog itself.
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="phone-drawer-head">
          <h2 id={titleId}>More</h2>
          <button type="button" className="icon-button" aria-label="Close More" onClick={close}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="phone-drawer-body">
          {useUnifiedPills ? (
            <div className="family-switch-pills" role="group" aria-label="Switch space">
              {UNIFIED_SWITCH_PILLS.map(item => {
                const active = item.key === activeSurface;
                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    prefetch="intent"
                    data-surface={SWITCHER_SURFACE[item.key]}
                    className={`family-switch-pill${active ? " is-current" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={close}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ) : (
            <FamilySwitchProduct
              current={SWITCHER_SURFACE[app]}
              showPublisher={false}
              compact
              onSelect={close}
            />
          )}
          {!!actions?.length && (
            <div className="phone-drawer-group">
              {actions.map(action => (
                <button
                  key={action.id}
                  type="button"
                  className="phone-drawer-link"
                  aria-haspopup={action.dialog ? "dialog" : undefined}
                  aria-keyshortcuts={action.keyshortcuts}
                  onClick={() => {
                    close();
                    action.onSelect();
                  }}
                >
                  <span className="phone-drawer-icon" aria-hidden="true">
                    {action.icon}
                  </span>
                  <span className="phone-drawer-label">{action.label}</span>
                </button>
              ))}
            </div>
          )}
          {groups
            .filter(group => group.items.length)
            .map(group => (
              <section
                key={group.id}
                className="phone-drawer-group"
                data-surface={group.surface}
                aria-label={group.label || label}
              >
                <h3>{group.label || label}</h3>
                {group.items.map(item => (
                  <ShellLink key={item.href} item={item} className="phone-drawer-link" onClick={close}>
                    <span className="phone-drawer-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="phone-drawer-label">
                      {item.label}
                      {item.badge && <span className="sr-only">, {item.badge.label}</span>}
                      {!!item.count && <span className="sr-only">, {item.count} unread</span>}
                    </span>
                    {item.badge && (
                      <span
                        className="app-rail-badge"
                        data-tone={item.badge.tone || "neutral"}
                        aria-hidden="true"
                      >
                        {item.badge.tone === "live" && <span className="app-rail-badge-dot" />}
                        <span className="app-rail-badge-text">{item.badge.label}</span>
                      </span>
                    )}
                    {!!item.count && (
                      <span className="phone-drawer-count" aria-hidden="true">
                        {countLabel(item.count)}
                      </span>
                    )}
                  </ShellLink>
                ))}
              </section>
            ))}
          {account}
        </div>
      </dialog>
      {hasSheetTabs && (
        <dialog
          ref={sheetDialog}
          id={sheetId}
          className="phone-drawer family-popover"
          aria-labelledby={sheetTitleId}
          onClose={closeSheet}
          onClick={event => {
            if (event.target === event.currentTarget) closeSheet();
          }}
        >
          {activeSheet && (
            <>
              <div className="phone-drawer-head">
                <h2 id={sheetTitleId}>{activeSheet.title}</h2>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Close ${activeSheet.title}`}
                  onClick={closeSheet}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="phone-drawer-body">{activeSheet.renderContent(closeSheet)}</div>
            </>
          )}
        </dialog>
      )}
    </>
  );
}
