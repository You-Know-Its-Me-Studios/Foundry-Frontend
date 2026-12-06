import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  BookmarkSimple,
  Books,
  CaretDown,
  ChartLine,
  ChatCircle,
  CreditCard,
  Folder,
  FolderOpen,
  Gear,
  MegaphoneSimple,
  Question,
  SignOut,
  Sparkle,
  SquaresFour,
  Storefront,
  type Icon
} from "@/components/icons";
import { shouldDismissOnEscape } from "../../app/keyboardShortcuts";
import { useWorkspaceSummary } from "../../app/state";
import { foundryUrl } from "../../domain/origins";
import { FeedbackDialog } from "../../platform/FeedbackDialog";
import { InlineLoader } from "../loading/Loaders";
import { ThemeToggle } from "../ThemeToggle";
import { Link } from "../ApplicationNavigation";
import {
  FamilyAccountPortrait,
  FamilyOwnershipLine,
  FamilySwitchProduct
} from "../FamilyAccountCues";
import { countLabel, SWITCHER_SURFACE, type ShellApp } from "./ShellLink";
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

/** Foundry's Workspace and account pages, reachable the same way from every app. */
export function useAccountGroups(app: ShellApp): AccountLinkGroup[] {
  const { workspace } = useWorkspaceSummary();
  const foundry = app === "foundry";
  const link = (path: string, label: string, Icon: Icon): AccountLink => ({
    label,
    Icon,
    href: foundry ? path : foundryUrl(path),
    crossApp: !foundry
  });
  return [
    {
      label: "Workspace",
      links: [
        link("/workspace", "Workspace", SquaresFour),
        link("/workspace/store", "My Store", Storefront),
        link("/workspace/toolkit", "Creator Toolkit", Sparkle),
        ...(workspace?.areas.includes("content")
          ? [link("/workspace/creator", "Your Content", FolderOpen)]
          : []),
        link("/workspace/saved", "Bookmarks", BookmarkSimple),
        link("/workspace/files", "My Files", Folder),
        link("/workspace/library", "Your Library", Books),
        link("/workspace/analytics", "Analytics", ChartLine)
      ]
    },
    {
      label: "Account and help",
      links: [
        link("/workspace/billing", "Billing & Usage", CreditCard),
        link("/workspace/settings", "Profile & Account", Gear),
        link("/help", "Help & Docs", Question)
      ]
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
 * The account in the family bar of every app: the portrait opens identity, the app switcher,
 * Foundry's Workspace and account pages, Send Feedback, the current app's own pages and Sign Out,
 * in that order and with the same look everywhere.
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
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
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
    // Right-aligned under the portrait and always inside the visible viewport.
    const place = () => {
      const anchor = trigger.current,
        menu = surface.current;
      if (!anchor || !menu) return;
      const viewport = window.visualViewport;
      const minX = (viewport?.offsetLeft || 0) + 12;
      const maxX = minX + (viewport?.width || window.innerWidth) - 24;
      const width = Math.min(344, maxX - minX);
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
    if (signingOut) return;
    setSigningOut(true);
    setError(undefined);
    try {
      await onSignOut();
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign out could not be completed. Try again.");
    } finally {
      setSigningOut(false);
    }
  };
  const profile = app === "foundry" ? person.profilePath : foundryUrl(person.profilePath);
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
          {app === "foundry" ? (
            <Link className="account-menu-identity" to={profile} onClick={() => close(true)}>
              {identity}
            </Link>
          ) : (
            <a className="account-menu-identity" href={profile}>
              {identity}
            </a>
          )}
          <FamilySwitchProduct current={SWITCHER_SURFACE[app]} onSelect={() => close(true)} />
          {groups.map(group => (
            <div className="account-menu-group" role="group" aria-label={group.label} key={group.label}>
              {group.links.map(link => (
                <AccountAnchor key={link.href} link={link} onNavigate={() => close(true)} />
              ))}
              {group.label === "Account and help" && (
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

/** The account section at the end of the phone drawer: the theme, then the same pages as the
 * account menu, or Sign In and Sign Up for a visitor. */
export function DrawerAccount({
  app,
  signedIn,
  messages,
  appLinks,
  signIn,
  signUp
}: {
  app: ShellApp;
  signedIn: boolean;
  /** Alloy's direct messages, for apps whose phone bar has no Messages. */
  messages?: { href: string; crossApp: boolean; unread?: number };
  appLinks?: AccountLinkGroup;
  signIn?: string;
  signUp?: string;
}) {
  const groups = useAccountGroups(app);
  const sections: AccountLinkGroup[] = signedIn
    ? [
        ...(messages
          ? [
              {
                label: "Messages",
                links: [
                  {
                    label: "Messages",
                    href: messages.href,
                    Icon: ChatCircle,
                    crossApp: messages.crossApp,
                    count: messages.unread
                  }
                ]
              }
            ]
          : []),
        ...groups,
        ...(appLinks && appLinks.links.length ? [appLinks] : [])
      ]
    : [];
  return (
    <>
      <section className="phone-drawer-group" aria-label="Appearance">
        <h3>Appearance</h3>
        <div className="phone-drawer-theme">
          <ThemeToggle compact fullWidth />
        </div>
      </section>
      {sections.map(section => (
        <section key={section.label} className="phone-drawer-group" aria-label={section.label}>
          <h3>{section.label}</h3>
          {section.links.map(link => (
            <AccountAnchor key={link.href} link={link} className="phone-drawer-link" />
          ))}
        </section>
      ))}
      {!signedIn && (signIn || signUp) && (
        <section className="phone-drawer-group phone-drawer-entry" aria-label="Account">
          <h3>Account</h3>
          <div className="phone-drawer-actions">
            {signIn && (
              <Link className="button secondary" to={signIn}>
                Sign In
              </Link>
            )}
            {signUp && (
              <Link className="button" to={signUp}>
                Sign Up
              </Link>
            )}
          </div>
        </section>
      )}
    </>
  );
}
