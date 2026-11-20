import { AlloyAppearanceContext } from "../alloy/appearance";
import { createPortal } from "react-dom";
import { PageFrame } from "./PageFrame";

import { enumLabel, uiLabel } from "../domain/labels";
import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode
} from "react";
import { useLocation } from "react-router-dom";
import { Link, useNavigate } from "./ApplicationNavigation";
import {
  X,
  FileText,
  Users,
  Briefcase,
  ShoppingBag,
  Bell,
  Folder,
  MagnifyingGlass,
  BookOpen,
  Plus
} from "@phosphor-icons/react";
import { InlineLoader, LoadingIcon, PageLoader, SectionLoader } from "./loading/Loaders";
import { AppContext, useApp, usePerson, useTask } from "../app/state";
import { Field } from "./ui/field";
import { ErrorBox } from "./ui/errors";
export { Field, useFieldControl } from "./ui/field";
export { ErrorBox } from "./ui/errors";
export { MediaImage } from "./ui/media";
import { Arrow, controlLabel } from "./ui/cards";
export {
  Arrow,
  Avatar,
  SaveButton,
  ProjectMedia,
  ProjectCard,
  PersonCard,
  controlLabel
} from "./ui/cards";
/** Background read of content that stays visible. A zero-size float, so it
 * appears over the start of its section without moving the content. */
export function RefreshIndicator({ label = "Updating…" }: { label?: string }) {
  return (
    <span className="refresh-indicator" role="status">
      <span>
        <LoadingIcon size={22} />
        <span className="sr-only">{label}</span>
      </span>
    </span>
  );
}
/** Stands in for content that has not loaded yet, sized to the space it fills. */
export function ContentLoading({
  label,
  variant = "section"
}: {
  label: string;
  variant?: "inline" | "section" | "page";
}) {
  if (variant === "page") return <PageLoader label={label} />;
  if (variant === "inline") return <InlineLoader status label={label} />;
  return <SectionLoader label={label} />;
}
export function Empty({
  title,
  body,
  action,
  icon
}: {
  title: string;
  body: string;
  action?: ReactNode;
  icon?:
    | "people"
    | "recruitment"
    | "products"
    | "notifications"
    | "files"
    | "search"
    | "learning"
    | "project";
}) {
  const inferred =
    icon ||
    (/notification/i.test(title)
      ? "notifications"
      : /people|profile|member|hub/i.test(title)
        ? "people"
        : /application|offer|invitation|recruit/i.test(title)
          ? "recruitment"
          : /product|purchase|order|store/i.test(title)
            ? "products"
            : /search|result/i.test(title)
              ? "search"
              : /course|lesson|learning/i.test(title)
                ? "learning"
                : /project/i.test(title)
                  ? "project"
                  : "files");
  const Icon = {
    people: Users,
    recruitment: Briefcase,
    products: ShoppingBag,
    notifications: Bell,
    files: FileText,
    search: MagnifyingGlass,
    learning: BookOpen,
    project: Folder
  }[inferred];
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={30} aria-hidden="true" />
      </div>
      <h2>{title}</h2>
      {body && <p>{body}</p>}
      {action}
    </div>
  );
}
export function Loading() {
  return <SectionLoader label="Loading Results…" />;
}
export function PageHead({
  eyebrow,
  title,
  titleAccessory,
  body,
  actions,
  variant = "editorial"
}: {
  eyebrow?: string;
  title: string;
  titleAccessory?: ReactNode;
  body?: string;
  actions?: ReactNode;
  variant?: "editorial" | "operational";
}) {
  return (
    <div className={`page-head page-head-${variant}`}>
      <div>
        {eyebrow && <p className="eyebrow">{uiLabel(eyebrow)}</p>}
        {titleAccessory ? (
          <div className="page-head-title">
            <h1>{title}</h1>
            {titleAccessory}
          </div>
        ) : (
          <h1>{title}</h1>
        )}
        {body && <p className="lede">{body}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: string }) {
  return (
    <span className={`badge ${tone}`}>
      {tone === "active" && <span className="status-dot" />}
      {typeof children === "string"
        ? enumLabel(children)
        : Array.isArray(children)
          ? children.map(child => (typeof child === "string" ? uiLabel(child) : child))
          : children}
    </span>
  );
}
export function Tags({ items }: { items: string[] }) {
  return (
    <div className="tags">
      {items.map((x, i) => (
        <span key={`${x}-${i}`}>{enumLabel(x)}</span>
      ))}
    </div>
  );
}
const unchanging = () => () => {};
/** The timezone to show times in: UTC while a server-rendered page hydrates, so the markup
 * matches, then the viewer's own timezone. */
export function useViewerTimeZone(): string | undefined {
  return useSyncExternalStore(unchanging, () => undefined, () => "UTC");
}
/** A moment in time, shown as a date in the viewer's timezone. */
export function DateLabel({ value }: { value: string }) {
  const timeZone = useViewerTimeZone();
  return (
    <time className="date-label" dateTime={value}>
      {new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone
      })}
    </time>
  );
}
/** A calendar month ("2024-01") or day ("2024-01-05") a member entered. These name the same
 * month or day for every viewer, so they are never shifted between timezones. */
export function calendarLabel(value: string): string {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day || 1))).toLocaleDateString(
    "en-US",
    { month: "short", ...(day ? { day: "numeric" } : {}), year: "numeric", timeZone: "UTC" }
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
  dismissible = true,
  className = "",
  header,
  labelledBy,
  backdropDismissible = true,
  portal = false,
  ownsClose = false
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  dismissible?: boolean;
  className?: string;
  header?: ReactNode;
  labelledBy?: string;
  backdropDismissible?: boolean;
  portal?: boolean;
  /** The owner removes the dialog itself (after an exit animation, for example), so Escape asks
   * it to close instead of closing the dialog natively first. */
  ownsClose?: boolean;
}) {
  const application = useContext(AppContext)?.application || "foundry";
  const appearance = useContext(AlloyAppearanceContext);
  const ref = useRef<HTMLDialogElement>(null),
    mounted = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  useEffect(() => {
    mounted.current = true;
    const el = ref.current;
    if (!opener.current) opener.current = document.activeElement as HTMLElement;
    el?.showModal();
    return () => {
      mounted.current = false;
      if (el?.open) el.close();
      queueMicrotask(() => {
        if (!el?.isConnected) opener.current?.focus();
      });
    };
  }, []);
  const dialog = (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy || titleId}
      className={`app-dialog${wide ? " wide" : ""} ${className}`}
      data-application={application}
      data-font-scale={application === "alloy" ? appearance?.textSize : undefined}
      data-density={application === "alloy" ? appearance?.density : undefined}
      onCancel={event => {
        event.stopPropagation();
        if (ownsClose) {
          event.preventDefault();
          if (dismissible) onClose();
          return;
        }
        if (!backdropDismissible) event.preventDefault();
        if (dismissible) onClose();
        else event.preventDefault();
      }}
      onClose={event => {
        event.stopPropagation();
        if (mounted.current && ref.current && !ref.current.open) onClose();
      }}
      onClick={e => {
        if (dismissible && backdropDismissible && e.target === ref.current) onClose();
      }}
    >
      <header className="dialog-head">
        {header || <h2 id={titleId}>{title}</h2>}
        <button
          className="icon-button"
          type="button"
          aria-label="Close Dialog"
          disabled={!dismissible}
          onClick={onClose}
        >
          <X size={22} />
        </button>
      </header>
      {children}
    </dialog>
  );
  return portal ? createPortal(dialog, document.body) : dialog;
}
export function Confirm({
  title,
  body,
  confirmLabel,
  onClose,
  onConfirm,
  intent = "danger"
}: {
  title: string;
  body: string;
  confirmLabel: string;
  intent?: "danger" | "primary" | "neutral";
  onClose: () => void;
  onConfirm: () => Promise<unknown>;
}) {
  const task = useTask();
  return (
    <Modal title={title} onClose={onClose} dismissible={!task.pending}>
      <p className="muted">{body}</p>
      <ErrorBox error={task.error} />
      <div className="actions end">
        <button type="button" className="button subtle" disabled={task.pending} onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className={`button${intent === "danger" ? " danger" : intent === "neutral" ? " subtle" : ""}`}
          disabled={task.pending}
          onClick={() => {
            void task.run(async () => {
              await onConfirm();
              onClose();
            });
          }}
        >
          {controlLabel(confirmLabel)}
        </button>
      </div>
    </Modal>
  );
}
export function RequireSession({
  children,
  moderator = false
}: {
  children: ReactNode;
  moderator?: boolean;
}) {
  const person = usePerson();
  const { appLoading, mfaChallenge, application } = useApp();
  const location = useLocation();
  const Frame = application === "alloy" ? "div" : PageFrame;
  const frameClass = application === "alloy" ? "container narrow section" : "access-state-frame";
  if (appLoading) return <PageLoader label="Loading page…" />;
  if (!person || mfaChallenge)
    return (
      <Frame className={frameClass}>
        <Empty
          title={
            mfaChallenge
              ? "Complete Your Sign-In"
              : "Sign In to Continue"
          }
          body={""}
          action={
            <Link
              className="button"
              to={
                mfaChallenge
                  ? "/sign-in/mfa"
                  : `/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`
              }
            >
              {mfaChallenge ? "Verify Sign-In" : "Sign In"}{" "}
              <Arrow />
            </Link>
          }
        />
      </Frame>
    );
  if (moderator && !person.moderator)
    return (
      <Frame className={frameClass}>
        <Empty
          title="Moderator Access Required"
          body="Your account does not have permission to review reports."
          action={
            <Link className="button" to={"/workspace"}>
              Return to Workspace
            </Link>
          }
        />
      </Frame>
    );
  return <>{children}</>;
}
export function Unavailable({ label = "Page" }: { label?: string }) {
  const app = useContext(AppContext);
  const Frame = app?.application === "alloy" ? "div" : PageFrame;
  return (
    <Frame
      className={app?.application === "alloy" ? "container narrow section" : "access-state-frame"}
    >
      <Empty
        title={`${label} is unavailable`}
        body="The record may be private, archived, removed, or unavailable to your account."
        action={
          <Link className="button" to="/projects">
            Browse Projects <Arrow />
          </Link>
        }
      />
    </Frame>
  );
}

export { MediaLink } from "./ui/media";

export function ReportButton({ kind, targetId }: { kind: "project" | "person"; targetId: string }) {
  const person = usePerson();
  const { services } = useApp();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(
    kind === "project" ? "Misleading project information" : "Misleading profile or work claims"
  );
  const [details, setDetails] = useState("");
  const task = useTask();
  const navigate = useNavigate();
  return (
    <>
      <button
        className="text-link muted"
        onClick={() => {
          if (!person) {
            navigate(`/sign-in?next=${encodeURIComponent(location.pathname)}`);
            return;
          }
          setOpen(true);
        }}
      >
        Report {controlLabel(kind === "project" ? "listing" : "profile")}
      </button>
      {open && (
        <Modal
          title={kind === "project" ? "Report Listing" : "Report Profile"}
          onClose={() => setOpen(false)}
        >
          <p className="muted">Describe the specific concern.</p>
          <form
            className="form-stack"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void task.run(async () => {
                await services.moderation.report({
                  kind,
                  targetId,
                  reason,
                  details
                });
                setOpen(false);
              }, "Report added to the moderator queue.");
            }}
          >
            <Field label="Reason" required>
              <select value={reason} onChange={e => setReason(e.target.value)}>
                {[
                  "Misleading project information",
                  "Unclear compensation",
                  "Harassment or abuse",
                  "Rights or attribution concern",
                  "Spam"
                ].map(x => (
                  <option value={x} key={x}>
                    {uiLabel(x)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Details"
              required
              hint="At least 20 characters. Include what a moderator should inspect."
            >
              <textarea
                value={details}
                onChange={e => setDetails(e.target.value)}
                minLength={20}
                required
                rows={5}
              />
            </Field>
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending}>
              {controlLabel("Submit report")}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function AddLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="button" to={to}>
      <Plus size={17} />
      {children}
    </Link>
  );
}
