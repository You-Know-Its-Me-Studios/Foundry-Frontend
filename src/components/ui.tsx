import { PageFrame } from "./PageFrame";
import { projectCoverMediaId } from "../domain/project-media";
import { BrowseLink } from "./BrowseReturn";
import { PROFILE_FIELD_LABELS } from "../domain/profile-publication";
import { BrowseMedia, BrowseCardTitle, BrowseMetadata } from "./browse/BrowseCard";
import { isDemoMode, isDemoSite, isLocalMockMode } from "../services/api";
import { interfaceLabel } from "../domain/live-ux";
import {
  weeklyLabel,
  roleDisciplines as displayedRoleDisciplines,
  recruitmentPolicy,
} from "../domain/collaboration";
import { OpportunitySummary, WorkSampleMedia } from "./ProfileFeatures";
import { enumLabel, uiLabel } from "../domain/labels";
import {
  Children,
  createContext,
  useContext,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookmarkSimple,
  Check,
  X,
  ArrowUpRight,
  WarningCircle,
  FileText,
  Users,
  Briefcase,
  ShoppingBag,
  Bell,
  Folder,
  MagnifyingGlass,
  BookOpen,
  Plus,
  CircleNotch,
} from "@phosphor-icons/react";
import type {
  CollaborationTerms,
  Compensation,
  Id,
  MediaAttachment,
  Opportunity,
  Profile,
  Project,
  ServiceError,
} from "../domain/models";
import { compensationLabel } from "../domain/validation";
import { AppContext, useApp, usePerson, useTask } from "../app/state";
import { useUploadDestination, useUploadPicker, selectUploadFiles } from "../uploads/hooks";
import { ExistingFilePicker } from "../files/MyFiles";
import { mediaCrossOrigin } from "../services/mediaPresentation";
export const Arrow = ({ up = false }: { up?: boolean }) =>
  up ? <ArrowUpRight size={18} /> : <ArrowRight size={18} />;
const FieldControlContext = createContext<
  | { id: string; "aria-labelledby": string; "aria-describedby"?: string; "aria-invalid"?: true }
  | undefined
>(undefined);
export const useFieldControl = () => useContext(FieldControlContext);
export function Field({
  label,
  children,
  hint,
  required = false,
  labelHidden = false,
  name,
  error,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
  labelHidden?: boolean;
  name?: string;
  error?: string;
}) {
  label = uiLabel(label);
  if (!isDemoMode) label = interfaceLabel(label);
  const fieldId = useId();
  const labelId = fieldId + "-label";
  const hintId = fieldId + "-hint";
  const errorId = fieldId + "-error";
  const describedBy =
    [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;
  const controls = (nodes: ReactNode): ReactNode =>
    Children.map(nodes, (node) => {
      if (!isValidElement(node)) return node;
      const el = node as ReactElement<{
        children?: ReactNode;
        [key: string]: unknown;
      }>;
      if (
        typeof el.type === "string" &&
        ["input", "select", "textarea"].includes(el.type)
      )
        return cloneElement(el, {
          id: fieldId,
          "aria-label": label,
          "aria-labelledby": labelId,
          "aria-describedby": describedBy,
          "aria-invalid": error ? true : undefined,
          ...(!isDemoMode && required ? { "aria-required": true } : {}),
        });
      if (el.props.children)
        return cloneElement(el, {}, controls(el.props.children));
      return el;
    });
  return (
    <div className={`field${error ? " field-invalid" : ""}`} data-field={name}>
      <label htmlFor={fieldId} className={labelHidden ? "sr-only" : undefined}>
        <span id={labelId}>{label}</span>
        {required && (
          <span className="required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      <FieldControlContext.Provider
        value={
          !isDemoMode
            ? {
                id: fieldId,
                "aria-labelledby": labelId,
                "aria-describedby": describedBy,
                "aria-invalid": error ? true : undefined,
              }
            : undefined
        }
      >
        {controls(children)}
      </FieldControlContext.Provider>
      {hint && <small id={hintId}>{hint}</small>}
      {error && (
        <small className="field-error" id={errorId}>
          {error}
        </small>
      )}
    </div>
  );
}
export function ErrorBox({
  error,
  hideFields = false,
  variant = "section",
  retry,
}: {
  error?: ServiceError | Error | string;
  hideFields?: boolean;
  variant?: "inline" | "section" | "page";
  retry?: () => void;
}) {
  if (!error) return null;
  const fields =
    typeof error === "object" && "fields" in error
      ? (Object.entries(error.fields || {}) as [string, string][])
      : [];
  const message = typeof error === "string" ? error : error.message;
  const distinct = fields.filter(
    ([key, value], index) =>
      fields.findIndex(([k, v]) => k === key && v === value) === index,
  );
  return (
    <div className={`error-box error-box-${variant}`} role="alert">
      <WarningCircle size={22} />
      <div>
        {(hideFields || !distinct.some(([, value]) => value === message)) && (
          <strong>{message}</strong>
        )}
        {!hideFields && distinct.length > 0 && (
          <ul>
            {distinct.map(([key, value]) => (
              <li key={key} data-error-field={key}>
                <strong>
                  {PROFILE_FIELD_LABELS[key] ||
                    uiLabel(key.replaceAll(".", " · "))}
                  :
                </strong>{" "}
                {value}
              </li>
            ))}
          </ul>
        )}
        {typeof error === "object" &&
          "code" in error &&
          error.code === "MFA_REQUIRED" && (
            <p>
              <Link to="/sign-in/mfa">Complete Sign-In</Link>
            </p>
          )}
        {retry && <button type="button" className="button subtle small" onClick={retry}>Retry</button>}
      </div>
    </div>
  );
}
export function Pending({ label = "Saving…" }: { label?: string }) {
  return (
    <span className="pending">
      <CircleNotch className="spin" size={18} />
      {label}
    </span>
  );
}
export function Empty({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  icon?: "people" | "recruitment" | "products" | "notifications" | "files" | "search" | "learning" | "project";
}) {
  const inferred = icon || (/notification/i.test(title) ? "notifications" : /people|profile|member|hub/i.test(title) ? "people" : /application|offer|invitation|recruit/i.test(title) ? "recruitment" : /product|purchase|order|store/i.test(title) ? "products" : /search|result/i.test(title) ? "search" : /course|lesson|learning/i.test(title) ? "learning" : /project/i.test(title) ? "project" : "files");
  const Icon = { people: Users, recruitment: Briefcase, products: ShoppingBag, notifications: Bell, files: FileText, search: MagnifyingGlass, learning: BookOpen, project: Folder }[inferred];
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
  return (
    <div className="skeleton-grid" aria-label="Loading Results" role="status">
      {[1, 2, 3].map((x) => (
        <div className="skeleton" key={x} />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}
export function PageHead({
  eyebrow,
  title,
  titleAccessory,
  body,
  actions,
  variant = "editorial",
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
        {titleAccessory ? <div className="page-head-title"><h1>{title}</h1>{titleAccessory}</div> : <h1>{title}</h1>}
        {body && <p className="lede">{body}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span className={`badge ${tone}`}>
      {tone === "active" && <span className="status-dot" />}
      {typeof children === "string"
        ? enumLabel(children)
        : Array.isArray(children)
          ? children.map((child) =>
              typeof child === "string" ? uiLabel(child) : child,
            )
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
export function Avatar({
  person,
  size = "medium",
}: {
  person?: Profile;
  size?: string;
}) {
  const app = useContext(AppContext);
  const source = person?.avatarMediaId ? "" : person?.avatar || "";
  const [url, setUrl] = useState(source);
  useEffect(() => {
    let current = true;
    setUrl(source);
    if (person?.avatarMediaId && app?.services)
      void app.services.media.url(person.avatarMediaId).then(value => { if (current) setUrl(value); }).catch(() => { if (current) setUrl(""); });
    return () => { current = false; };
  }, [source, person?.avatarMediaId, app?.services]);
  return url ? (
    <img className={`avatar ${size}`} src={url} crossOrigin={mediaCrossOrigin(url)} alt="" onError={() => setUrl("")} />
  ) : (
    <span className={`avatar initials ${size}`} aria-hidden="true">
      {person?.name
        .split(" ")
        .map((s) => s[0])
        .slice(0, 2)
        .join("") || "?"}
    </span>
  );
}
export function DateLabel({ value }: { value: string }) {
  return (
    <time className="date-label" dateTime={value}>
      {new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}
    </time>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
  dismissible = true,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  dismissible?: boolean;
}) {
  const application = useContext(AppContext)?.application || "foundry";
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!opener.current) opener.current = document.activeElement as HTMLElement;
    el?.showModal();
    return () => {
      if (el?.open) el.close();
      queueMicrotask(() => {
        if (!el?.isConnected) opener.current?.focus();
      });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`app-dialog${wide ? " wide" : ""}`}
      data-application={application}
      onCancel={event => {
        if (dismissible) onClose();
        else event.preventDefault();
      }}
      onClose={() => {
        if (ref.current && !ref.current.open) onClose();
      }}
      onClick={(e) => {
        if (dismissible && e.target === ref.current) onClose();
      }}
    >
      <header className="dialog-head">
        <h2 id={titleId}>{title}</h2>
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
}
export function Confirm({
  title,
  body,
  confirmLabel,
  onClose,
  onConfirm,
  intent = "danger",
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
          {controlLabel(task.pending ? <Pending /> : confirmLabel)}
        </button>
      </div>
    </Modal>
  );
}
export function RequireSession({
  children,
  moderator = false,
}: {
  children: ReactNode;
  moderator?: boolean;
}) {
  const person = usePerson();
  const { appLoading, mfaChallenge, application } = useApp();
  const location = useLocation();
  const Frame = application === "alloy" ? "div" : PageFrame;
  const frameClass = application === "alloy" ? "container narrow section" : "access-state-frame";
  if (appLoading) return null;
  if (!person || mfaChallenge)
    return (
      <Frame className={frameClass}>
        <Empty
          title={
            mfaChallenge
              ? "Complete Your Sign-In"
              : isDemoMode
                ? "Enter a Demo Workspace"
                : "Sign In to Continue"
          }
          body={isDemoMode ? "Choose a sample persona." : ""}
          action={
            <Link
              className="button"
              to={
                mfaChallenge
                  ? "/sign-in/mfa"
                  : `/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`
              }
            >
              {mfaChallenge
                ? "Verify Sign-In"
                : isDemoMode
                  ? "Choose a Persona"
                  : "Sign In"}{" "}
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
            <Link
              className="button"
              to={isDemoMode ? "/preview" : "/workspace"}
            >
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
    <Frame className={app?.application === "alloy" ? "container narrow section" : "access-state-frame"}>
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
export function SaveButton({
  kind,
  targetId,
  compact = false,
}: {
  kind: "project" | "person";
  targetId: Id;
  compact?: boolean;
}) {
  const { data, services } = useApp();
  const person = usePerson();
  const navigate = useNavigate();
  const location = useLocation();
  const task = useTask();
  const saved = data.saved.some(
    (s) => s.targetId === targetId && s.kind === kind,
  );
  return (
    <span className="save-control">
      <button
        className={
          compact
            ? "icon-button save-button"
            : `button subtle ${saved ? "selected" : ""}`
        }
        aria-label={`${saved ? "Unsave" : "Save"} ${kind}`}
        aria-pressed={saved}
        disabled={task.pending}
        onClick={() => {
          if (!person) {
            navigate(`/sign-in?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`);
            return;
          }
          void task.run(
            () => services.library.save(kind, targetId, !saved),
            saved ? "Removed from saved items." : "Added to saved items.",
          );
        }}
      >
        {controlLabel(
          task.pending ? (
            <CircleNotch className="spin" size={19} />
          ) : (
            <BookmarkSimple size={19} weight={saved ? "fill" : "regular"} />
          ),
        )}
        {controlLabel(
          !compact && (task.pending ? "Saving…" : saved ? "Saved" : "Save"),
        )}
      </button>
      {task.error && (
        <span className="inline-error" role="alert">
          {task.error.message}
        </span>
      )}
    </span>
  );
}
export function ProjectMedia({
  project,
  large = false,
  retryable = true,
}: {
  project: Project;
  large?: boolean;
  retryable?: boolean;
}) {
  const mediaId = projectCoverMediaId(project);
  if (mediaId) return <MediaImage mediaId={mediaId} alt={project.coverAlt || `${project.name} cover`} className={`project-art ${project.preview === "product" ? "product-art" : ""} ${large ? "large" : ""}`} retryable={retryable} />;
  if (
    project.cover &&
    (project.preview === "image" || project.preview === "product")
  )
    return (
      <img
        className={`project-art ${project.preview === "product" ? "product-art" : ""} ${large ? "large" : ""}`}
        src={project.cover}
        alt={project.coverAlt || `${project.name} environment reference`}
        loading={large ? "eager" : "lazy"}
      />
    );
  return (
    <div className="project-evidence-preview">
      <span>{project.name}</span>
      <p>{project.completed || project.tagline}</p>
    </div>
  );
}
export function ProjectCard({
  project,
  compact = false,
  variant,
}: {
  project: Project;
  compact?: boolean;
  browse?: boolean;
  variant?: "gallery" | "compact";
}) {
  compact = compact || variant === "compact";
  const { data } = useApp();
  const roles = data.roles.filter(
    (r) => r.projectId === project.id && r.status === "open",
  );
  const openRoleCount = project.openRoleCount ?? roles.length;
  const compensationKinds = project.compensationKinds ?? [
    ...new Set(roles.flatMap((role) => role.compensation.kinds)),
  ];
  return (
    <article className={`browse-card${compact ? " browse-card-compact" : variant === "gallery" ? " browse-card-gallery" : ""}`}>
      <BrowseMedia
        to={`/projects/${project.id}`}
        mediaId={projectCoverMediaId(project)}
        src={
          project.preview === "image" || project.preview === "product"
            ? project.cover
            : undefined
        }
        alt={project.coverAlt || ""}
        kind={project.preview === "product" ? "product" : "image"}
        badge={project.demo ? "Demo" : undefined}
      />
      <BrowseCardTitle
        to={`/projects/${project.id}`}
        title={project.name}
        action={<SaveButton kind="project" targetId={project.id} compact />}
      />
      <p className="browse-card-description">{project.tagline}</p>
      <p className="browse-card-secondary">
        {enumLabel(project.stage)}
        {project.earlyAccess && " · Early Access"}
      </p>
      <BrowseMetadata>
        <span>
          {project.recruitment === "active"
            ? `${openRoleCount} Open ${openRoleCount === 1 ? "Role" : "Roles"}`
            : enumLabel(project.recruitment)}
        </span>
        {project.recruitment === "active" &&
          project.applicationAccess === "invite-only" && (
            <span>Invite Only</span>
          )}
        {compensationKinds.map((kind) => (
          <span key={kind}>{enumLabel(kind)}</span>
        ))}
      </BrowseMetadata>
    </article>
  );
}

export function PersonCard({
  person,
  compact = false,
  variant,
}: {
  person: Profile;
  compact?: boolean;
  browse?: boolean;
  variant?: "gallery" | "compact";
}) {
  compact = compact || variant === "compact";
  const actor = usePerson();
  const featured = person.workPreview ? { ...person.workPreview, description: "" } : person.portfolio?.find(item => item.mediaId) || person.portfolio?.[0];
  if (!compact) return <article className={`browse-card browse-person-card${variant === "gallery" ? " browse-card-gallery" : ""}`}>
    <div className="browse-person-identity"><BrowseLink to={`/people/${person.id}`} tabIndex={-1} aria-hidden="true"><Avatar person={person} size="large" /></BrowseLink><div><BrowseCardTitle to={`/people/${person.id}`} title={person.name} action={<SaveButton kind="person" targetId={person.id} compact />} /><p>{person.headline}</p><BrowseMetadata>{person.disciplines.slice(0, 2).map(discipline => <span key={discipline}>{enumLabel(discipline)}</span>)}</BrowseMetadata><span className="browse-person-availability" data-availability={person.availability}>{person.availability === "open" ? "Available for New Work" : person.availability === "limited" ? "Limited Availability" : person.availability === "unset" ? "Availability Not Set" : "Unavailable"}</span></div></div>
    <div className="browse-person-work">{featured?.mediaId ? <WorkSampleMedia item={featured} /> : <span className="browse-person-work-fallback"><FileText size={30} weight="light" /><span>{featured?.title || "View Profile and Work"}</span></span>}{person.demo && <span className="browse-media-badge">Demo</span>}</div>
    <div className="browse-card-actions"><Link className="text-link" to={`/people/${person.id}`}>View Profile <Arrow /></Link>{actor?.id !== person.id && !actor?.blockedIds.includes(person.id) && <Link className="text-link" to={`/alloy/messages/new?to=${encodeURIComponent(person.id)}`} target="_blank" rel="noopener noreferrer" aria-label={`Message ${person.name} in Alloy (opens in a new tab)`}>Message <Arrow up /></Link>}</div>
  </article>;
  return (
    <article className={`browse-card${compact ? " browse-card-compact" : variant === "gallery" ? " browse-card-gallery" : ""}`}>
      <BrowseMedia
        to={`/people/${person.id}`}
        kind="person"
        badge={person.demo ? "Demo" : undefined}
      >
        <Avatar person={person} size="large" />
      </BrowseMedia>
      <BrowseCardTitle
        to={`/people/${person.id}`}
        title={person.name}
        action={<SaveButton kind="person" targetId={person.id} compact />}
      />
      <p className="browse-card-description">{person.headline}</p>
      <p className="browse-card-secondary">
        {person.availability === "open"
          ? "Open to Projects"
          : person.availability === "limited"
            ? "Limited Availability"
            : person.availability === "unset"
              ? "Availability Not Set"
              : "Unavailable"}
        {(person.weeklyCommitment?.min !== undefined ||
          person.weeklyCommitment?.max !== undefined ||
          person.weeklyCommitment?.flexible ||
          person.hours > 0) &&
          ` · ${weeklyLabel(person)}`}
      </p>
      <BrowseMetadata>
        {person.skills.slice(0, 3).map((skill) => (
          <span key={skill}>{skill}</span>
        ))}
        {person.technologyExperience.slice(0, 2).map((item) => (
          <span key={item.id}>
            {item.name} · {enumLabel(item.proficiency)}
          </span>
        ))}
      </BrowseMetadata>
      <div className="browse-card-actions">
        <Link className="text-link" to={`/people/${person.id}`}>
          View Profile <Arrow />
        </Link>
        {actor?.id !== person.id &&
          !actor?.blockedIds.includes(person.id) && (
            <Link
              className="text-link"
              to={`/alloy/messages/new?to=${encodeURIComponent(person.id)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Message ${person.name} in Alloy (opens in a new tab)`}
            >
              Message <Arrow up />
            </Link>
          )}
      </div>
    </article>
  );
}

export function TermsSummary({
  compensation,
  terms,
  opportunities = [],
}: {
  compensation: Compensation;
  terms: CollaborationTerms;
  opportunities?: Opportunity[];
}) {
  const c = compensation;
  return (
    <div className="terms-summary">
      <h3>{compensationLabel(c)}</h3>
      <div className="tags">
        <span>
          {c.kinds.includes("cash")
            ? "Guaranteed Cash Included"
            : "No Guaranteed Cash"}
        </span>
        {c.negotiable && <span>Stated terms negotiable</span>}
      </div>
      <dl>
        {c.kinds.includes("cash") && (
          <>
            <dt>Cash Schedule</dt>
            <dd>{c.paymentSchedule}</dd>
          </>
        )}
        {c.kinds.includes("revenue share") && (
          <>
            <dt>Revenue Basis</dt>
            <dd>{c.revenueBasis}</dd>
            <dt>Deductions</dt>
            <dd>{c.revenueDeductions}</dd>
            <dt>Share Duration</dt>
            <dd>{c.revenueDuration}</dd>
          </>
        )}
        {c.kinds.includes("profit share") && (
          <>
            <dt>Profit Expense Basis</dt>
            <dd>{c.profitExpenses}</dd>
          </>
        )}
        {c.kinds.includes("equity") && (
          <>
            <dt>Proposed Vesting</dt>
            <dd>{c.vesting}</dd>
          </>
        )}
        {c.kinds.includes("deferred cash") && (
          <>
            <dt>Conditional Payment</dt>
            <dd>{c.deferredTrigger}</dd>
          </>
        )}
        {c.kinds.includes("skill exchange") && (
          <>
            <dt>Your Scope</dt>
            <dd>{c.exchangeScope}</dd>
            <dt>In Return</dt>
            <dd>{c.reciprocalObligations}</dd>
          </>
        )}
        {c.kinds.includes("unpaid") && (
          <>
            <dt>Unpaid Contribution & Credit</dt>
            <dd>{c.unpaidCredit}</dd>
          </>
        )}
        <dt>Commitment</dt>
        <dd>
          {weeklyLabel(terms)} · {terms.duration}
        </dd>
        <dt>Deliverables</dt>
        <dd>{terms.deliverables}</dd>
        <dt>Review Process</dt>
        <dd>{terms.review}</dd>
      </dl>
      <details>
        <summary>Ownership, Credit & Departure</summary>
        <dl>
          {(
            [
              "ownership",
              "portfolioUse",
              "credit",
              "access",
              "departure",
            ] as const
          ).map((k) => (
            <div key={k}>
              <dt>
                {k === "portfolioUse"
                  ? "Portfolio Use"
                  : k.charAt(0).toUpperCase() + k.slice(1)}
              </dt>
              <dd>{terms[k]}</dd>
            </div>
          ))}
        </dl>
      </details>
      <OpportunitySummary items={opportunities} />
    </div>
  );
}
export function MediaLink({
  mediaId,
  label,
}: {
  mediaId: string;
  label: string;
}) {
  const { services } = useApp();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    let objectUrl = "";
    void services.media
      .url(mediaId)
      .then((u) => {
        objectUrl = u;
        if (alive) setUrl(u);
        else URL.revokeObjectURL(u);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [mediaId, services]);
  return error ? (
    <span role="alert" className="inline-error">
      {error}
    </span>
  ) : url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="text-link"
      onClick={
        isDemoMode
          ? undefined
          : (event) => {
              event.preventDefault();
              const popup = window.open("about:blank", "_blank");
              if (popup) popup.opener = null;
              void services.media
                .url(mediaId)
                .then((fresh) => {
                  setUrl(fresh);
                  if (popup) popup.location.href = fresh;
                })
                .catch((e) => {
                  popup?.close();
                  setError(e.message);
                });
            }
      }
    >
      {label}
      <Arrow up />
    </a>
  ) : (
    <span className="muted">Loading attachment…</span>
  );
}
export function UploadField({ onStored, destinationKey, archive = false, imageOnly = false, label = "Upload Supporting Material" }: {
  onStored: (mediaId: Id, name: string) => void; destinationKey: string; archive?: boolean; imageOnly?: boolean; label?: string;
}) {
  const { services } = useApp(), task = useTask(), location = useLocation(), openPicker = useUploadPicker();
  const [existing, setExisting] = useState(false), [name, setName] = useState(""), [validation, setValidation] = useState(""), [rejected, setRejected] = useState(false);
  const supersedeUpload = useUploadDestination<MediaAttachment>(destinationKey, media => {
    task.clearError(); setName(media.name);
    const waiting = media.scanState === "quarantined" || media.scanState === "rejected" || /^(application\/(pdf|zip))$/.test(media.mime) && media.scanState !== "clean" && !isLocalMockMode;
    setRejected(media.scanState === "rejected");
    setValidation(waiting ? media.validationError || (media.scanState === "rejected" ? "This file did not pass validation. Choose a different file." : "Stored in My Files; validation is pending. Choose the file from My Files once validation completes.") : "");
    if (!waiting) onStored(media.id, media.name);
  });
  const types = imageOnly ? ["image/png", "image/jpeg", "image/webp"] : ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf", "text/plain", "text/markdown", ...(archive ? ["application/zip"] : [])];
  const hint = `${imageOnly ? "PNG, JPEG or WebP" : archive ? "ZIP, images, PDF, text or Markdown" : "Images, PDF, text or Markdown"} · up to ${isDemoSite ? 2 : 10} MB.`;
  return <div className="upload-field"><Field label={label} hint={hint}><button type="button" className="button subtle" disabled={task.pending} onClick={() => openPicker({
    destination: label, accept: (imageOnly ? types : [...types, ".md", ".txt", ...(archive ? [".zip"] : [])]).join(","), multiple: false, hint,
    choose: files => selectUploadFiles(task.run, async () => { const media = await services.media.upload(files[0], { destination: { key: destinationKey, label, href: location.pathname + location.search, replace: true } }); if (isLocalMockMode) { setName(media.name); onStored(media.id, media.name); } }),
  })}>Upload File(s)</button></Field>{name && <div className="attachment-preview"><span>{name} · {validation ? rejected ? "Validation failed" : "Awaiting validation" : "Stored"}</span></div>}{validation && <p className="hint" role="status">{validation}</p>}<ErrorBox error={task.error} /><button type="button" className="text-link" disabled={task.pending} onClick={() => setExisting(true)}>Choose From My Files</button>
    {existing && <ExistingFilePicker accept={types} close={() => setExisting(false)} choose={row => { supersedeUpload(); task.clearError(); setValidation(""); onStored(row.id, row.name); setName(row.name); setExisting(false); }} />}
  </div>;
}
export function ReportButton({
  kind,
  targetId,
}: {
  kind: "project" | "person";
  targetId: string;
}) {
  const person = usePerson();
  const { services } = useApp();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(
    kind === "project"
      ? "Misleading project information"
      : "Misleading profile or work claims",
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
                  details,
                });
                setOpen(false);
              }, "Report added to the moderator queue.");
            }}
          >
            <Field label="Reason">
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                {[
                  "Misleading project information",
                  "Unclear compensation",
                  "Harassment or abuse",
                  "Rights or attribution concern",
                  "Spam",
                ].map((x) => (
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
                onChange={(e) => setDetails(e.target.value)}
                minLength={20}
                required
                rows={5}
              />
            </Field>
            <ErrorBox error={task.error} />
            <button className="button" disabled={task.pending}>
              {controlLabel(task.pending ? <Pending /> : "Submit report")}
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

export function controlLabel(value: ReactNode): ReactNode {
  return typeof value === "string" ? uiLabel(value) : value;
}

export function MediaImage({
  mediaId,
  alt,
  className,
  retryable = true,
}: {
  mediaId: string;
  alt: string;
  className?: string;
  retryable?: boolean;
}) {
  const { services } = useApp(),
    [image, setImage] = useState<{ id: string; services: typeof services; url: string; error?: boolean }>(),
    [retry, setRetry] = useState(0);
  const current = image?.id === mediaId && image.services === services ? image : undefined;
  const url = current?.url;
  useEffect(() => {
    let active = true;
    setImage(undefined);
    void services.media
      .url(mediaId)
      .then((value) => {
        if (active) setImage({ id: mediaId, services, url: value });
      })
      .catch(() => {
        if (active) {
          setImage({ id: mediaId, services, url: "", error: true });
        }
      });
    return () => {
      active = false;
    };
  }, [mediaId, services, retry]);
  return current?.error ? (retryable ? (
    <button
      type="button"
      className="text-link"
      onClick={() => setRetry((n) => n + 1)}
    >
      Retry Loading Image
    </button>
  ) : <span className="muted">Image unavailable</span>) : url ? (
    <img
      src={url}
      crossOrigin={mediaCrossOrigin(url)}
      alt={alt}
      className={className}
      onError={() => {
        setImage({ id: mediaId, services, url: "", error: true });
      }}
    />
  ) : null;
}
