import { InlineLoader } from "../components/loading/Loaders";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  Bell,
  BookmarkSimple,
  Books,
  ChartLine,
  CreditCard,
  Folder,
  FolderOpen,
  Gear,
  Question,
  SignOut,
  SquaresFour,
  Storefront
} from "@/components/icons";
import { HeaderSignedOut } from "../components/HeaderAccountSlot";
import { NotificationMenu } from "../components/NotificationMenu";
import { ThemeToggle } from "../components/ThemeToggle";
import { FeedbackButton } from "../platform/FeedbackButton";
import { MessagesButton } from "../messaging/Messages";
import { AmityHeaderButton } from "../amity/AmityWidget";
import { ErrorBox } from "../components/ui";
import {
  FamilyAccountPortrait,
  FamilyOwnershipLine,
  FamilySwitchProduct
} from "../components/FamilyAccountCues";
import { authenticationPath } from "../domain/application";
import type { Profile } from "../domain/models";
import { authClient } from "../services/api";
import { useApp, usePerson, useTask, useWorkspaceSummary } from "./state";
import { shouldDismissOnEscape } from "./keyboardShortcuts";
import { profilePath } from "../domain/profile-path";

const workspaceLinks = [
  { to: "/workspace", label: "Workspace", Icon: SquaresFour },
  { to: "/workspace/store", label: "My Store", Icon: Storefront },
  { to: "/workspace/saved", label: "Bookmarks", Icon: BookmarkSimple },
  { to: "/workspace/files", label: "My Files", Icon: Folder },
  { to: "/workspace/library", label: "Your Library", Icon: Books },
  { to: "/workspace/analytics", label: "Analytics", Icon: ChartLine }
];
const accountLinks = [
  { to: "/workspace/billing", label: "Billing & Usage", Icon: CreditCard },
  { to: "/workspace/settings", label: "Profile & Account", Icon: Gear },
  { to: "/help", label: "Help & Docs", Icon: Question }
];

export function HeaderAccount() {
  const person = usePerson();
  const { appLoading, mfaChallenge, application } = useApp();
  const location = useLocation();
  if (appLoading) return <HeaderSignedOut application={application} />;
  if (mfaChallenge)
    return (
      <Link
        className="button subtle header-sign-in"
        to={authenticationPath("/sign-in/mfa", application, location.pathname + location.search)}
      >
        Complete Sign-In
      </Link>
    );
  if (!person)
    return <HeaderSignedOut application={application} next={location.pathname + location.search} />;
  // Discard open-menu, avatar and task state when the authorized account changes.
  return <AccountMenu key={`${application}:${person.id}`} person={person} />;
}

function AccountMenu({ person }: { person: Profile }) {
  const { application, account } = useApp();
  const { workspace } = useWorkspaceSummary();
  const location = useLocation(),
    navigate = useNavigate(),
    task = useTask();
  const resolvedWorkspaceLinks = workspace?.areas.includes("content")
    ? [
        workspaceLinks[0],
        workspaceLinks[1],
        { to: "/workspace/creator", label: "Your Content", Icon: FolderOpen },
        ...workspaceLinks.slice(2)
      ]
    : workspaceLinks;
  const [open, setOpen] = useState(false);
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
  const signOut = () =>
    void task.run(async () => {
      await authClient.logout();
      navigate(authenticationPath("/sign-in", application), { replace: true });
    });
  return (
    <div className="header-account">
      <span className="notification-menu header-mobile-overflow-item">
        <FeedbackButton />
      </span>
      {account?.onboardingRequired ? (
        <span className="notification-menu">
          <button
            type="button"
            className="icon-button notification-link"
            disabled
            aria-label="Notifications available after account setup"
          >
            <Bell size={20} />
          </button>
        </span>
      ) : (
        <>
          {application === "foundry" && <AmityHeaderButton surface="foundry" />}
          {application === "foundry" && <MessagesButton />}
          <NotificationMenu />
        </>
      )}
      <div
        className="header-profile"
        ref={root}
        onBlur={event => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
            close();
        }}
      >
        <button
          type="button"
          className="icon-button account-avatar-button"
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
          <FamilyAccountPortrait
            name={person.name}
            avatarUrl={person.avatar}
            avatarMediaId={person.avatarMediaId}
          />
        </button>
        {open && (
          <nav
            id={id}
            className="header-account-menu"
            aria-label="Account menu"
            data-shortcut-boundary
            ref={surface}
          >
            <Link
              className="header-account-identity"
              to={profilePath(person)}
              onClick={() => close(true)}
            >
              <FamilyAccountPortrait
                name={person.name}
                avatarUrl={person.avatar}
                avatarMediaId={person.avatarMediaId}
              />
              <span className="header-account-identity-copy">
                <strong>{person.name}</strong>
                {person.handle && <span className="header-account-handle">@{person.handle}</span>}
                <span className="header-account-view">View Profile</span>
              </span>
            </Link>
            <FamilySwitchProduct current="foundry" onSelect={() => close(true)} />
            {[
              { label: "Workspace navigation", links: resolvedWorkspaceLinks },
              { label: "Account and help", links: accountLinks }
            ].map(group => (
              <div
                className="header-account-group"
                role="group"
                aria-label={group.label}
                key={group.label}
              >
                {group.links.map(({ to, label, Icon }) => (
                  <Link key={to} to={to} prefetch="intent" onClick={() => close(true)}>
                    <Icon size={18} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            ))}
            <div
              className="header-account-group header-account-theme"
              role="group"
              aria-label="Appearance"
            >
              <span className="header-account-theme-label">Appearance</span>
              <ThemeToggle compact />
            </div>
            <div
              className="header-account-group header-account-sign-out"
              role="group"
              aria-label="Sign out"
              aria-busy={task.pending}
            >
              <button type="button" disabled={task.pending} onClick={signOut}>
                <SignOut size={18} aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
            {(task.pending || task.error) && (
              <div className="header-account-feedback">
                {task.pending && (
                  <p role="status">
                    <InlineLoader label="Signing out…" />
                  </p>
                )}
                <ErrorBox error={task.error} variant="inline" />
              </div>
            )}
            <FamilyOwnershipLine onNavigate={() => close(true)} />
          </nav>
        )}
      </div>
    </div>
  );
}
