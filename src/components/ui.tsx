import { AlloyAppearanceContext } from "../alloy/appearance";
import { createPortal } from "react-dom";
import {
  fileReady,
  inspectionPending,
  inspectionFailed,
  inspectionNeedsReview,
  inspectionBlocked,
  fileInspectionLabel,
  fileInspectionMessage
} from "../domain/file-inspection";
import { PageFrame } from "./PageFrame";
import { PROFILE_FIELD_LABELS } from "../domain/profile-publication";
import { isDemoMode, isLocalMockMode } from "../services/api";
import { interfaceLabel } from "../domain/live-ux";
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
  type ReactNode
} from "react";
import { useLocation } from "react-router-dom";
import { Link, useNavigate } from "./ApplicationNavigation";
import {
  X,
  WarningCircle,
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
import type { Id, MediaAttachment, ServiceError } from "../domain/models";
import { AppContext, useApp, usePerson, useTask } from "../app/state";
import { MY_FILES_DESTINATION } from "../domain/uploads";
import {
  useUploadDestination,
  useUploadPicker,
  selectUploadFiles,
  uploadFiles,
  useUploads
} from "../uploads/hooks";
import { uploadStatusLabel, uploadManager } from "../uploads/manager";
import { ExistingFilePicker } from "../files/MyFiles";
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
const FieldControlContext = createContext<
  | {
      id: string;
      "aria-labelledby": string;
      "aria-describedby"?: string;
      "aria-invalid"?: true;
      "aria-required"?: true;
    }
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
  error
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
    [hint && hintId, error && errorId, required && `${fieldId}-required`]
      .filter(Boolean)
      .join(" ") || undefined;
  const controls = (nodes: ReactNode): ReactNode =>
    Children.map(nodes, node => {
      if (!isValidElement(node)) return node;
      const el = node as ReactElement<{
        children?: ReactNode;
        [key: string]: unknown;
      }>;
      if (typeof el.type === "string" && ["input", "select", "textarea"].includes(el.type))
        return cloneElement(el, {
          id: fieldId,
          "aria-label": label,
          "aria-labelledby": labelId,
          "aria-describedby": describedBy,
          "aria-invalid": error ? true : undefined,
          ...(!isDemoMode && required ? { "aria-required": true } : {})
        });
      if (el.props.children) return cloneElement(el, {}, controls(el.props.children));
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
                "aria-required": required ? true : undefined
              }
            : undefined
        }
      >
        {controls(children)}
      </FieldControlContext.Provider>
      {required && (
        <span id={`${fieldId}-required`} className="sr-only">
          Required
        </span>
      )}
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
  retry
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
    ([key, value], index) => fields.findIndex(([k, v]) => k === key && v === value) === index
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
                <strong>{PROFILE_FIELD_LABELS[key] || uiLabel(key.replaceAll(".", " · "))}:</strong>{" "}
                {value}
              </li>
            ))}
          </ul>
        )}
        {typeof error === "object" && "code" in error && error.code === "MFA_REQUIRED" && (
          <p>
            <Link to="/sign-in/mfa">Complete Sign-In</Link>
          </p>
        )}
        {retry && (
          <button type="button" className="button subtle small" onClick={retry}>
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
export function Pending({ label = "Saving…" }: { label?: string }) {
  return <InlineLoader label={label} className="pending" />;
}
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
export function DateLabel({ value }: { value: string }) {
  return (
    <time className="date-label" dateTime={value}>
      {new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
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
  className = "",
  header,
  labelledBy,
  backdropDismissible = true,
  portal = false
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
          {controlLabel(task.pending ? <Pending /> : confirmLabel)}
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
              {mfaChallenge ? "Verify Sign-In" : isDemoMode ? "Choose a Persona" : "Sign In"}{" "}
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
            <Link className="button" to={isDemoMode ? "/preview" : "/workspace"}>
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
export { TermsSummary } from "./ui/TermsSummary";

export { MediaLink } from "./ui/media";

function UploadAction({ pending, open }: { pending: boolean; open: () => void }) {
  const { "aria-required": _required, ...control } = useFieldControl() || {};
  return (
    <button type="button" {...control} className="button subtle" disabled={pending} onClick={open}>
      Upload File(s)
    </button>
  );
}
export function UploadField({
  onStored,
  destinationKey,
  archive = false,
  imageOnly = false,
  label = "Upload Supporting Material",
  name: fieldName,
  error,
  initialMediaId,
  onRemove,
  multiple = false,
  maxFiles,
  onSelection,
  required = false
}: {
  onStored: (mediaId: Id, name: string, selectionIndex?: number, batchId?: string) => void;
  destinationKey: string;
  archive?: boolean;
  imageOnly?: boolean;
  label?: string;
  name?: string;
  error?: string;
  initialMediaId?: string;
  onRemove?: () => void;
  multiple?: boolean;
  maxFiles?: number;
  onSelection?: (batchId: string) => void;
  required?: boolean;
}) {
  const { services, application, data } = useApp(),
    task = useTask(),
    location = useLocation(),
    openPicker = useUploadPicker();
  const scope = `${application}:${data.session.profileId || ""}:${destinationKey}`;
  const [existing, setExisting] = useState(false),
    [upload, setUpload] = useState<{
      scope: string;
      media: MediaAttachment;
      index?: number;
      batchId?: string;
    }>(),
    [statusError, setStatusError] = useState("");
  const [pollAttempt, setPollAttempt] = useState(0);
  const selectionRevision = useRef(0);
  const latestScope = useRef(scope);
  latestScope.current = scope;
  const attached = useRef(initialMediaId),
    onStoredRef = useRef(onStored);
  onStoredRef.current = onStored;
  const delivered = useRef(new Set<string>()),
    capacity = useRef(maxFiles),
    selectionStart = useRef(onSelection);
  capacity.current = maxFiles;
  selectionStart.current = onSelection;
  const jobs = useUploads().filter(
    job =>
      job.application === application &&
      job.profileId === data.session.profileId &&
      job.destination.key === destinationKey
  );
  const media = upload?.scope === scope ? upload.media : undefined;
  const waiting = !!media && inspectionPending(media);
  const acceptMedia = (item: MediaAttachment, index = 0, batchId = "existing") => {
    const ready = fileReady(item);
    const deliveryKey = `${batchId}:${item.id}`;
    if (
      ready &&
      !delivered.current.has(deliveryKey) &&
      (multiple || attached.current !== item.id)
    ) {
      onStoredRef.current(item.id, item.name, index, batchId);
      delivered.current.add(deliveryKey);
      attached.current = item.id;
    }
    if (!ready || !multiple || item.id === initialMediaId)
      setUpload({ scope, media: item, index, batchId });
    else if (!initialMediaId) setUpload(undefined);
    setStatusError("");
  };
  const receive = useRef(acceptMedia);
  receive.current = acceptMedia;
  useEffect(() => {
    setUpload(undefined);
    setStatusError("");
    setExisting(false);
    attached.current = initialMediaId;
    delivered.current.clear();
  }, [scope]);
  const supersedeUpload = useUploadDestination<MediaAttachment>(
    destinationKey,
    (item, _file, _id, entry) => {
      task.clearError();
      receive.current(item, entry.destination.selectionIndex, entry.destination.batchId);
    }
  );
  useEffect(() => {
    if (!initialMediaId) return;
    const controller = new AbortController(),
      selection = selectionRevision.current;
    attached.current = initialMediaId;
    void services.media.status(initialMediaId, controller.signal).then(
      item => {
        if (
          !controller.signal.aborted &&
          latestScope.current === scope &&
          selectionRevision.current === selection
        )
          setUpload({ scope, media: item });
      },
      () => {
        if (!controller.signal.aborted && selectionRevision.current === selection)
          setStatusError("Could not check the attached file. Check its status again.");
      }
    );
    return () => controller.abort();
  }, [initialMediaId, scope, services]);
  useEffect(() => {
    if (!media || !waiting) return;
    const controller = new AbortController(),
      started = Date.now(),
      selection = selectionRevision.current;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await services.media.status(media.id, controller.signal);
        if (
          controller.signal.aborted ||
          latestScope.current !== scope ||
          selectionRevision.current !== selection
        )
          return;
        receive.current(next, upload?.index, upload?.batchId);
        if (!inspectionPending(next)) return;
      } catch {
        if (!controller.signal.aborted && selectionRevision.current === selection) {
          setStatusError(
            "Could not check inspection. Your upload is saved; check its status again."
          );
          return;
        }
      }
      if (controller.signal.aborted) return;
      if (Date.now() - started >= 300000) {
        setStatusError(
          "Inspection has not completed. Your upload is saved; check its status again."
        );
        return;
      }
      timer = setTimeout(() => void poll(), 2000);
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [media?.id, waiting, scope, services, pollAttempt]);
  const remainingFiles = () => {
    const outstanding = uploadManager
      .forDestination(application, data.session.profileId, destinationKey)
      .filter(
        job =>
          !job.consumed && !["Cancelled", "Threat Detected", "Review Required"].includes(job.status)
      ).length;
    return Math.max(0, (capacity.current ?? Infinity) - outstanding);
  };
  const types = imageOnly
    ? ["image/png", "image/jpeg", "image/webp"]
    : [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
        "application/pdf",
        "text/plain",
        "text/markdown",
        ...(archive ? ["application/zip"] : [])
      ];
  const hint = `${imageOnly ? "PNG, JPEG or WebP" : archive ? "ZIP, images, PDF, text or Markdown" : "Images, PDF, text or Markdown"} · up to ${10} MB per file.${multiple ? " Files attach here after inspection." : " The first file attaches here; additional files are saved in My Files."}`;
  const failed = !!media && inspectionFailed(media),
    blocked = !!media && inspectionBlocked(media),
    review = !!media && inspectionNeedsReview(media);
  return (
    <div className="upload-field">
      <Field required={required} label={label} hint={hint} name={fieldName} error={error}>
        <UploadAction
          pending={task.pending}
          open={() =>
            openPicker({
              destination: label,
              accept: (imageOnly
                ? types
                : [...types, ".md", ".txt", ...(archive ? [".zip"] : [])]
              ).join(","),
              hint,
              choose: files => {
                const remaining = remainingFiles();
                if (multiple && files.length > remaining)
                  throw new Error(
                    `You can add ${remaining} more file${remaining === 1 ? "" : "s"} here. Select fewer files or remove an existing attachment.`
                  );
                const selection = ++selectionRevision.current,
                  batchId = crypto.randomUUID();
                selectionStart.current?.(batchId);
                return selectUploadFiles(task.run, () =>
                  uploadFiles(files, async (file, index) => {
                    const attach = multiple || index === 0;
                    const item = await services.media.upload(file, {
                      destination: attach
                        ? {
                            key: destinationKey,
                            label,
                            href: location.pathname + location.search,
                            replace: !multiple,
                            batchId,
                            selectionIndex: index
                          }
                        : MY_FILES_DESTINATION
                    });
                    // The manager delivers inspected uploads, including background completion and retries.
                    // Local adapters do not use that queue, so deliver their ready result here.
                    if (
                      attach &&
                      isLocalMockMode &&
                      latestScope.current === scope &&
                      (multiple || selectionRevision.current === selection)
                    )
                      receive.current(item, index, batchId);
                  })
                );
              }
            })
          }
        />
      </Field>
      {media && (!multiple || initialMediaId || !fileReady(media)) && (
        <div className="attachment-preview">
          <span>
            {media.name} · {fileReady(media) ? "Attached · Ready" : fileInspectionLabel(media)}
          </span>
        </div>
      )}
      {jobs
        .filter(job => !job.consumed)
        .map(job => (
          <p key={job.id} className="hint" role="status">
            {job.name} ·{" "}
            {job.status === "Processing" ? "Inspecting file…" : uploadStatusLabel(job.status)}
            {job.error && ` · ${job.error}`}
          </p>
        ))}
      {(media || statusError) && (
        <p
          className={blocked || statusError ? "inline-error" : "hint"}
          role={blocked || statusError ? "alert" : "status"}
        >
          {statusError || (media && fileInspectionMessage(media))}
        </p>
      )}
      {review && (
        <Link className="text-link" to="/help">
          Help &amp; Support
        </Link>
      )}
      {(failed || statusError) && (
        <button
          type="button"
          className="text-link"
          disabled={task.pending}
          onClick={() =>
            void task.run(async () => {
              const id = media?.id || initialMediaId;
              if (!id) return;
              const result = await (failed
                ? services.media.retryValidation(id)
                : services.media.status(id));
              if (latestScope.current !== scope) return;
              receive.current(result, upload?.index, upload?.batchId);
              setPollAttempt(value => value + 1);
            })
          }
        >
          {failed ? "Retry Inspection" : "Check Inspection Status"}
        </button>
      )}
      <ErrorBox error={task.error} />
      <div className="upload-field-actions">
        <button
          type="button"
          className="text-link"
          disabled={task.pending}
          onClick={() => setExisting(true)}
        >
          Choose From My Files
        </button>
        {onRemove && (media || initialMediaId) && (
          <button
            type="button"
            className="text-link"
            disabled={task.pending}
            onClick={() => {
              selectionRevision.current++;
              supersedeUpload();
              setUpload(undefined);
              setStatusError("");
              attached.current = undefined;
              onRemove();
            }}
          >
            Remove Image
          </button>
        )}
      </div>
      {existing && (
        <ExistingFilePicker
          accept={types}
          close={() => setExisting(false)}
          choose={row => {
            const selection = ++selectionRevision.current,
              batchId = crypto.randomUUID();
            selectionStart.current?.(batchId);
            if (!multiple) supersedeUpload();
            void task.run(async () => {
              if (multiple && remainingFiles() < 1)
                throw new Error(
                  "Existing and uploading files fill this destination. Remove an attachment before adding another."
                );
              const result = await services.media.status(row.id);
              if (latestScope.current !== scope || selectionRevision.current !== selection) return;
              receive.current(result, 0, batchId);
              setExisting(false);
            });
          }}
        />
      )}
    </div>
  );
}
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
