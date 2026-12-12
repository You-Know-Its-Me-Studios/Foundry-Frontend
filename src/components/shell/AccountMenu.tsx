import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import {
  CaretDown,
  CreditCard,
  Gear,
  IdentificationCard,
  MegaphoneSimple,
  Question,
  SignOut,
  SlidersHorizontal,
  type Icon
} from "@/components/icons";
import { shouldDismissOnEscape } from "../../app/keyboardShortcuts";
import { foundryUrl } from "../../domain/origins";
import { FeedbackDialog } from "../../platform/FeedbackDialog";
import { isRealDebugCapable, subscribeDebugCapable } from "../../services/api";
import { InlineLoader } from "../loading/Loaders";
import { ThemeToggle } from "../ThemeToggle";
import { Link } from "../ApplicationNavigation";
import { FamilyAccountPortrait, FamilyOwnershipLine } from "../FamilyAccountCues";
import { countLabel, type ShellApp } from "./ShellLink";
import { useUnifiedShellContext } from "./shellContext";
import "./shell.css";

export type AccountLink = {
  label: string;
  href: string;
  Icon: Icon;
  /** A page in another app (or Foundry from Alloy or Glint): an ordinary link, in this tab. */
  crossApp?: boolean;
  count?: number;
};
export type AccountLinkGroup = { label: string; links: AccountLink[] };

export type AccountPerson = {
  name: string;
  handle?: string | null;
  avatar?: string | null;
  avatarMediaId?: string | null;
  /** The member's Foundry profile, as a path. */
  profilePath: string;
};

/** Slim account menu destinations: zero overlap with the desktop left rail or top bar. */
export function useAccountGroups(app: ShellApp): AccountLinkGroup[] {
  const { isInsideUnifiedLayout } = useUnifiedShellContext();
  const inRouter = app === "foundry" || isInsideUnifiedLayout;
  const link = (path: string, label: string, Icon: Icon): AccountLink => ({
    label,
    Icon,
    href: inRouter ? path : foundryUrl(path),
    crossApp: !inRouter
  });
  return [
    {
      label: "Account",
      links: [
        link("/workspace/profile", "Profile & Links", IdentificationCard),
        link("/workspace/billing", "Billing & Plans", CreditCard),
        link("/workspace/settings", "Settings", Gear)
      ]
    },
    {
      label: "Help",
      links: [link("/help", "Help & Docs", Question)]
    }
  ];
}

function AccountAnchor({
  link,
  className,
  onNavigate
}: {
  link: AccountLink;
  className?: string;
  onNavigate?: () => void;
}) {
  const body = (
    <>
      <link.Icon size={18} aria-hidden="true" />
      <span>{link.label}</span>
      {!!link.count && (
        <span className="account-menu-count" aria-label={`${link.count} unread`}>
          {countLabel(link.count)}
        </span>
      )}
    </>
  );
  return link.crossApp ? (
    <a className={className} href={link.href} onClick={onNavigate}>
      {body}
    </a>
  ) : (
    <Link className={className} to={link.href} prefetch="intent" onClick={onNavigate}>
      {body}
    </Link>
  );
}

/**
 * Slim desktop account menu: Profile, Profile & Links, Billing & Plans, Settings, Help & Feedback,
 * app-specific links (in Alloy/Glint), optional View As / Debug for real fullAccess accounts,
 * and Sign Out. Zero overlap with the left rail or FamilyBar.
 */
export function AccountMenu({
  app,
  person,
  appLinks,
  onSignOut
}: {
  app: ShellApp;
  person: AccountPerson;
  /** The current app's own pages, such as Alloy Settings or Glint's Library and Glint Pass. */
  appLinks?: AccountLinkGroup;
  /** Ends the session and moves on; a rejection is shown in the menu. */
  onSignOut: () => Promise<void>;
}) {
  const groups = useAccountGroups(app);
  const debugCapable = useSyncExternalStore(
    subscribeDebugCapable,
    isRealDebugCapable,
    () => false
  );
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);
  const [error, setError] = useState<string>();
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    surface = useRef<HTMLElement>(null);
  const id = useId();
  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => setOpen(false), [location.key]);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const anchor = trigger.current,
        menu = surface.current;
      if (!anchor || !menu) return;
      const viewport = window.visualViewport;
      const minX = (viewport?.offsetLeft || 0) + 12;
      const maxX = minX + (viewport?.width || window.innerWidth) - 24;
      const width = Math.min(300, maxX - minX);
      const box = anchor.getBoundingClientRect();
      const top = box.bottom + 8;
      menu.style.width = `${width}px`;
      menu.style.left = `${Math.max(minX, Math.min(box.right - width, maxX - width))}px`;
      menu.style.top = `${top}px`;
      menu.style.maxHeight = `${Math.max(0, (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight) - top - 12)}px`;
    };
    place();
    surface.current?.querySelector<HTMLAnchorElement>("a")?.focus({ preventScroll: true });
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    if (trigger.current) observer?.observe(trigger.current);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (shouldDismissOnEscape(event, surface.current)) {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const signOut = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    setError(undefined);
    try {
      await onSignOut();
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign out could not be completed. Try again.");
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  };
  const { isInsideUnifiedLayout } = useUnifiedShellContext();
  const inRouter = app === "foundry" || isInsideUnifiedLayout;
  const profile = inRouter ? person.profilePath : foundryUrl(person.profilePath);
  const identity = (
    <>
      <FamilyAccountPortrait name={person.name} avatarUrl={person.avatar} avatarMediaId={person.avatarMediaId} />
      <span className="account-menu-identity-copy">
        <strong>{person.name}</strong>
        {person.handle && <span className="account-menu-handle">@{person.handle}</span>}
        <span className="account-menu-view">View Profile</span>
      </span>
    </>
  );
  return (
    <div
      className="account-menu"
      ref={root}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) close();
      }}
    >
      <button
        type="button"
        className="family-bar-account"
        ref={trigger}
        aria-label={`Account, ${person.name}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(value => !value)}
        onKeyDown={event => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <FamilyAccountPortrait name={person.name} avatarUrl={person.avatar} avatarMediaId={person.avatarMediaId} />
        <CaretDown size={14} weight="bold" aria-hidden="true" />
      </button>
      {open && (
        <nav
          id={id}
          className="account-menu-panel family-popover"
          aria-label="Account menu"
          data-shortcut-boundary
          ref={surface}
        >
          {inRouter ? (
            <Link className="account-menu-identity" to={profile} onClick={() => close(true)}>
              {identity}
            </Link>
          ) : (
            <a className="account-menu-identity" href={profile}>
              {identity}
            </a>
          )}
          {groups.map(group => (
            <div className="account-menu-group" role="group" aria-label={group.label} key={group.label}>
              {group.links.map(link => (
                <AccountAnchor key={link.href} link={link} onNavigate={() => close(true)} />
              ))}
              {group.label === "Help" && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setFeedback(true);
                  }}
                >
                  <MegaphoneSimple size={18} aria-hidden="true" />
                  <span>Send Feedback</span>
                </button>
              )}
            </div>
          ))}
          {appLinks && appLinks.links.length > 0 && (
            <div className="account-menu-group" role="group" aria-label={appLinks.label}>
              <p className="account-menu-heading" aria-hidden="true">
                {appLinks.label}
              </p>
              {appLinks.links.map(link => (
                <AccountAnchor key={link.href} link={link} onNavigate={() => close(true)} />
              ))}
            </div>
          )}
          {debugCapable && (
            <div className="account-menu-group account-menu-debug" role="group" aria-label="View As and Debug">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  window.dispatchEvent(new CustomEvent("foundry:open-debug-panel"));
                }}
              >
                <SlidersHorizontal size={18} aria-hidden="true" />
                <span>View As / Debug</span>
              </button>
            </div>
          )}
          <div
            className="account-menu-group account-menu-sign-out"
            role="group"
            aria-label="Sign out"
            aria-busy={signingOut}
          >
            <button type="button" disabled={signingOut} onClick={() => void signOut()}>
              <SignOut size={18} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
          {(signingOut || error) && (
            <div className="account-menu-feedback">
              {signingOut && (
                <p role="status">
                  <InlineLoader label="Signing out…" />
                </p>
              )}
              {error && <p role="alert">{error}</p>}
            </div>
          )}
          <FamilyOwnershipLine onNavigate={() => close(true)} />
        </nav>
      )}
      {feedback && (
        <FeedbackDialog
          onClose={() => {
            setFeedback(false);
            trigger.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}

/** Lean mobile drawer footer: app-specific mobile links (if any), Appearance toggle, optional
 * View As / Debug trigger (real fullAccess only), and Sign In / Sign Up for visitors.
 * Signed-in AccountMenu destinations (Billing, Settings, Help, Feedback, Sign Out) live solely in
 * the top-bar AccountMenu so mobile More never duplicates them. */
export function DrawerAccount({
  app: _app,
  signedIn,
  appLinks,
  onSignOut: _onSignOut,
  signIn,
  signUp
}: {
  app: ShellApp;
  signedIn: boolean;
  /** Kept for caller compatibility; Messages lives in the header bar or Alloy bottom tabs. */
  messages?: { href: string; crossApp: boolean; unread?: number };
  appLinks?: AccountLinkGroup;
  /** Kept for caller compatibility; Sign Out lives in top-bar AccountMenu. */
  onSignOut?: () => Promise<void>;
  signIn?: string;
  signUp?: string;
}) {
  const debugCapable = useSyncExternalStore(
    subscribeDebugCapable,
    isRealDebugCapable,
    () => false
  );
  return (
    <>
      {signedIn && appLinks && appLinks.links.length > 0 && (
        <section className="phone-drawer-group" aria-label={appLinks.label}>
          <h3>{appLinks.label}</h3>
          {appLinks.links.map(link => (
            <AccountAnchor key={link.href} link={link} className="phone-drawer-link" />
          ))}
        </section>
      )}
      <section className="phone-drawer-group" aria-label="Appearance">
        <h3>Appearance</h3>
        <div className="phone-drawer-theme">
          <ThemeToggle compact fullWidth />
        </div>
      </section>
      {debugCapable && (
        <section className="phone-drawer-group" aria-label="View As and Debug">
          <button
            type="button"
            className="phone-drawer-link"
            onClick={event => {
              event.currentTarget.closest("dialog")?.close();
              window.dispatchEvent(new CustomEvent("foundry:open-debug-panel"));
            }}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
            <span className="phone-drawer-label">View As / Debug</span>
          </button>
        </section>
      )}
      {!signedIn && (signIn || signUp) && (
        <section className="phone-drawer-group phone-drawer-entry" aria-label="Account">
          <h3>Account</h3>
          <div className="phone-drawer-actions">
            {signIn && (
              <Link className="button secondary" to={signIn}>
                Sign in
              </Link>
            )}
            {signUp && (
              <Link className="button" to={signUp}>
                Start free
              </Link>
            )}
          </div>
        </section>
      )}
    </>
  );
}
