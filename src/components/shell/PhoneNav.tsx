import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { DotsThree, X } from "@/components/icons";
import { useRootFlag } from "../../app/rootFlags";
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
import "./shell.css";

/**
 * Phones (under 768px): four of the app's main destinations and More along the bottom, the same in
 * every app. More opens a labelled drawer: the apps, every destination on the app's rail, then the
 * account section the app supplies.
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
  tabs: ShellLinkItem[];
  /** The rail's entries that act in place; they lead the drawer's destinations. */
  actions?: ShellAction[];
  /** The rail's groups, with its settings link. */
  groups: ShellGroup[];
  account?: ReactNode;
}) {
  useRootFlag("phoneTabs");
  const location = useLocation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const id = useId(),
    titleId = useId();
  useEffect(() => setOpen(false), [location.key]);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  const close = () => setOpen(false);
  return (
    <>
      <nav className="phone-tabs" aria-label={`${label} tabs`}>
        {tabs.map(tab => (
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
        ))}
        <button
          type="button"
          className="phone-tab"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(true)}
        >
          <span className="phone-tab-icon" aria-hidden="true">
            <DotsThree size={22} weight="bold" />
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
          <FamilySwitchProduct current={SWITCHER_SURFACE[app]} showPublisher={false} compact onSelect={close} />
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
              <section key={group.id} className="phone-drawer-group" aria-label={group.label || label}>
                <h3>{group.label || label}</h3>
                {group.items.map(item => (
                  <ShellLink key={item.href} item={item} className="phone-drawer-link" onClick={close}>
                    <span className="phone-drawer-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="phone-drawer-label">
                      {item.label}
                      {!!item.count && <span className="sr-only">, {item.count} unread</span>}
                    </span>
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
    </>
  );
}
