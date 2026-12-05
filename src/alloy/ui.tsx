import { AlloyAppearanceContext } from "./appearance";
import { alloyPath } from "../domain/origins";
import {
  Children,
  isValidElement,
  useEffect,
  useContext,
  useId,
  useRef,
  type ReactNode,
  type SelectHTMLAttributes
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowRight,
  X,
  UserCircle,
  UsersThree,
  ChatCircle,
  CaretDown,
  type Icon as PhosphorIcon
} from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { useState } from "react";
import type { Community, Conversation, Home, Person } from "./api";
import { humanDate } from "./state";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { connectionRecovery } from "../services/connection";
import { PageLoader, SectionLoader } from "../components/loading/Loaders";
import { hasCommandModifier } from "../app/keyboardShortcuts";

export function Status({ value }: { value: string }) {
  const label = value.replace(/[-_]/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
  return (
    <span className="alloy-status" data-status={value}>
      {label}
    </span>
  );
}

export function spaceTypeLabel(template?: string) {
  const labels: Record<string, string> = {
    project: "Project Hub",
    community: "Community Hub",
    "study-group": "Study Group Hub",
    studio: "Studio Hub",
    blank: "Custom Hub"
  };
  return labels[template || ""] || "Hub";
}
export function spacePurposeLabel(
  space: Pick<Community, "template" | "purpose">,
  templates: Home["templates"]
) {
  return templates
    ?.find(template => template.id === space.template)
    ?.purposes.find(purpose => purpose.id === space.purpose)?.label;
}

export const membershipLabels: Record<Community["visibility"], string> = {
  private: "Invite Only",
  restricted: "Request to Join",
  public: "Open Joining"
};
export function spaceListingLabel(space: Pick<Community, "listingVisibility" | "visibility">) {
  const listing =
    space.listingVisibility || (space.visibility === "private" ? "unlisted" : "listed");
  return listing === "listed" ? "Listed" : "Unlisted";
}

type SelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "onChange" | "multiple" | "size" | "value" | "defaultValue"
> & {
  value: string;
  onChange: (event: { target: { value: string } }) => void;
};
/** Single-choice control with a themed popup and standard listbox keyboard behavior. */
export function Select({
  children,
  value,
  onChange,
  disabled,
  required,
  name,
  id,
  className,
  ...props
}: SelectProps) {
  const generated = useId(),
    listId = `${generated}-options`,
    trigger = useRef<HTMLButtonElement>(null),
    list = useRef<HTMLDivElement>(null);
  const options: { value: string; label: string; disabled: boolean }[] = [];
  function collect(nodes: ReactNode, groupDisabled = false) {
    Children.forEach(nodes, node => {
      if (
        !isValidElement<{
          value?: string;
          disabled?: boolean;
          children?: ReactNode;
        }>(node)
      )
        return;
      if (node.type === "option")
        options.push({
          value: String(node.props.value ?? node.props.children ?? ""),
          label: Children.toArray(node.props.children).join(""),
          disabled: groupDisabled || !!node.props.disabled
        });
      else collect(node.props.children, groupDisabled || !!node.props.disabled);
    });
  }
  collect(children);
  const [open, setOpen] = useState(false),
    [active, setActive] = useState(0),
    [position, setPosition] = useState({
      left: 0,
      top: 0,
      width: 0,
      maxHeight: 240
    });
  const search = useRef({ text: "", at: 0 });
  function show() {
    if (disabled) return;
    const selected = options.findIndex(option => option.value === value && !option.disabled);
    setActive(
      selected >= 0
        ? selected
        : Math.max(
            0,
            options.findIndex(option => !option.disabled)
          )
    );
    setOpen(true);
  }
  function move(direction: number) {
    for (let step = 1; step <= options.length; step++) {
      const index = (active + direction * step + options.length) % options.length;
      if (!options[index].disabled) {
        setActive(index);
        break;
      }
    }
  }
  function choose(index: number) {
    const option = options[index];
    if (!option || option.disabled) return;
    onChange({ target: { value: option.value } });
    setOpen(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    function positionPopup() {
      const box = trigger.current?.getBoundingClientRect();
      if (!box) return;
      // An on-screen keyboard shrinks the visual viewport; the list stays in the part still visible.
      const view = window.visualViewport,
        viewTop = view?.offsetTop ?? 0,
        viewBottom = viewTop + (view?.height ?? innerHeight);
      const below = viewBottom - box.bottom - 12,
        above = box.top - viewTop - 12;
      const height = Math.min(240, Math.max(below, above), options.length * 44 + 12);
      setPosition({
        left: Math.max(8, Math.min(box.left, innerWidth - box.width - 8)),
        top: below >= height ? box.bottom + 6 : Math.max(viewTop + 8, box.top - height - 6),
        width: Math.min(box.width, innerWidth - 16),
        maxHeight: height
      });
    }
    function outside(event: PointerEvent) {
      if (
        !trigger.current?.contains(event.target as Node) &&
        !list.current?.contains(event.target as Node)
      )
        setOpen(false);
    }
    positionPopup();
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", positionPopup);
    window.addEventListener("scroll", positionPopup, true);
    window.visualViewport?.addEventListener("resize", positionPopup);
    window.visualViewport?.addEventListener("scroll", positionPopup);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", positionPopup);
      window.removeEventListener("scroll", positionPopup, true);
      window.visualViewport?.removeEventListener("resize", positionPopup);
      window.visualViewport?.removeEventListener("scroll", positionPopup);
    };
  }, [open, options.length]);
  useEffect(() => {
    if (open) list.current?.children.item(active)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);
  // Keep the popup in the nearest overlay's top layer and appearance scope.
  const host = trigger.current?.closest(
    ".alloy-action-popover, .alloy-modal-content, dialog, .alloy-app"
  );
  const label =
    props["aria-label"] ||
    trigger.current?.closest("label")?.querySelector("span")?.textContent ||
    "Choose an option";
  // data-* attributes, such as a form's field marker, belong on the control people focus.
  const dataAttributes = Object.fromEntries(
    Object.entries(props).filter(([name]) => name.startsWith("data-"))
  );
  const popup = (
    <div
      ref={list}
      id={listId}
      role="listbox"
      aria-label={label}
      className="alloy-select-list"
      style={{ position: "fixed", ...position }}
    >
      {options.map((option, index) => (
        <div
          key={option.value}
          id={`${listId}-${index}`}
          role="option"
          aria-selected={option.value === value}
          aria-disabled={option.disabled || undefined}
          data-active={active === index}
          className="alloy-select-option"
          onPointerMove={() => !option.disabled && setActive(index)}
          onPointerDown={event => event.preventDefault()}
          onClick={() => choose(index)}
        >
          {option.label}
        </div>
      ))}
    </div>
  );
  return (
    <div className={`alloy-select${className ? ` ${className}` : ""}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        {...dataAttributes}
        ref={trigger}
        id={id}
        type="button"
        className="alloy-select-trigger"
        role="combobox"
        aria-label={props["aria-label"]}
        aria-labelledby={props["aria-labelledby"]}
        aria-describedby={props["aria-describedby"]}
        aria-invalid={props["aria-invalid"]}
        aria-required={required || undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onBlur={() => setOpen(false)}
        onKeyDown={event => {
          if (
            event.defaultPrevented ||
            event.nativeEvent.isComposing ||
            event.keyCode === 229 ||
            hasCommandModifier(event)
          )
            return;
          if (["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            open ? move(event.key === "ArrowDown" ? 1 : -1) : show();
          } else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            open ? choose(active) : show();
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          } else if (open && ["Home", "End"].includes(event.key)) {
            event.preventDefault();
            setActive(
              event.key === "Home"
                ? options.findIndex(o => !o.disabled)
                : (options
                    .map((o, i) => (o.disabled ? -1 : i))
                    .filter(i => i >= 0)
                    .at(-1) ?? 0)
            );
          } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault();
            const now = Date.now();
            search.current = {
              text:
                (now - search.current.at < 700 ? search.current.text : "") +
                event.key.toLowerCase(),
              at: now
            };
            const index = options.findIndex(
              option =>
                !option.disabled && option.label.toLowerCase().startsWith(search.current.text)
            );
            if (!open) show();
            if (index >= 0) setActive(index);
          }
        }}
      >
        <span className="alloy-select-value">
          {options.find(option => option.value === value)?.label || "Choose an Option"}
        </span>
        <CaretDown size={16} aria-hidden="true" />
      </button>
      {open && (host ? createPortal(popup, host) : popup)}
    </div>
  );
}

export function TaskPage({
  title,
  close,
  children,
  fullWidth = false,
  backLabel = "Back to Conversation",
  description,
  actions,
  className = ""
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  fullWidth?: boolean;
  backLabel?: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`alloy-task-page${fullWidth ? " alloy-task-page-wide" : ""} ${className}`}>
      <button type="button" className="alloy-back-link" onClick={close}>
        <ArrowLeft size={18} />
        {backLabel}
      </button>
      <header className="alloy-section-title">
        <div>
          <h1>{title}</h1>
          {description && <p className="alloy-page-description">{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

export const AMITY_AVATAR = "/media/amity-ai.png";
/** Amity's wordmark (483 × 144) where the name stands as a brand: the sidebar entry and Amity's page.
 * Avatars and the small Room badge keep the square mark, since a 3:1 wordmark can't read in them. */
export function AmityWordmark({ className, height }: { className?: string; height: number }) {
  return (
    <img
      src="/media/amity-wordmark.png"
      className={className ? `alloy-amity-wordmark ${className}` : "alloy-amity-wordmark"}
      alt={AMITY_PROFILE.name}
      width={Math.round((483 / 144) * height)}
      height={height}
      decoding="async"
    />
  );
}
export const AMITY_PROFILE: Person = {
  id: "amity-ai",
  name: "Amity AI",
  handle: "amity-ai",
  avatar: AMITY_AVATAR,
  role: "AI assistant",
  service: "amity"
};
/** The sender of messages a Room's GitHub webhook posts. */
export const GITHUB_PROFILE: Person = {
  id: "github-webhook",
  name: "GitHub",
  role: "Integration",
  service: "github",
  kind: "bot"
};

export function Avatar({
  person,
  small = false,
  initials = false
}: {
  person?: Person;
  small?: boolean;
  initials?: boolean;
}) {
  const assistant = person?.service === "amity";
  const className = `alloy-avatar${small ? " small" : ""}${assistant ? " alloy-avatar-amity" : ""}`;
  const fallback = (
    <span className={className} aria-hidden="true">
      {initials && person?.name ? (
        person.name
          .trim()
          .split(/\s+/u)
          .slice(0, 2)
          .map(part => Array.from(part)[0])
          .join("")
          .toLocaleUpperCase()
      ) : (
        <UserCircle size={small ? 28 : 38} weight="light" />
      )}
    </span>
  );
  const src = assistant ? AMITY_AVATAR : person?.avatar;
  return src || person?.avatarMediaId ? (
    <ResponsiveMedia
      mediaId={assistant ? undefined : person?.avatarMediaId}
      src={src}
      imageWidth={128}
      sizes={small ? "28px" : "38px"}
      className={className}
      alt=""
      width={38}
      height={38}
      fallback={fallback}
      retryable={false}
    />
  ) : (
    fallback
  );
}
export function CommunityArtwork({
  mediaId,
  name,
  cover = false
}: {
  mediaId?: string;
  name: string;
  cover?: boolean;
}) {
  return mediaId ? (
    <ResponsiveMedia
      mediaId={mediaId}
      imageWidth={cover ? 1920 : 256}
      sizes={cover ? "(max-width: 768px) 100vw, calc(100vw - 300px)" : "80px"}
      retryable={cover}
      className="alloy-community-artwork"
      alt={`${name} hub artwork`}
    />
  ) : null;
}

export function ConversationAvatar({
  conversation,
  small = false,
  initials = false
}: {
  conversation: Conversation;
  small?: boolean;
  initials?: boolean;
}) {
  return (
    <span
      className={`alloy-conversation-avatar${small ? " small" : ""}`}
      aria-hidden="true"
    >
      {conversation.kind === "dm" || conversation.service === "amity" ? (
        <Avatar
          person={conversation.service === "amity" ? AMITY_PROFILE : conversation.peer}
          small={small}
          initials={initials}
        />
      ) : conversation.kind === "group" ? (
        conversation.participantPreview?.length ? (
          <span className="alloy-group-avatars">
            {conversation.participantPreview.slice(0, 2).map(person => (
              <Avatar key={person.id} person={person} small={small} />
            ))}
          </span>
        ) : (
          <UsersThree size={small ? 18 : 22} />
        )
      ) : (
        <ChatCircle size={small ? 18 : 22} />
      )}
    </span>
  );
}
export function ErrorNotice({ error, retry }: { error?: string; retry?: () => void }) {
  return error ? (
    <div className="alloy-error" role="alert">
      <span>{error}</span>
      {retry && (
        <button
          className="alloy-text-action"
          onClick={() => {
            // After Foundry could not be reached, reads are refused until this clears it.
            connectionRecovery.retry();
            retry();
          }}
        >
          <ArrowClockwise size={16} /> Retry
        </button>
      )}
    </div>
  ) : null;
}
/** `page` when a whole screen is loading; otherwise a section-sized loader
 * that falls back to the icon in narrow spaces such as the room sidebar. */
export function Loading({
  label = "Opening Alloy…",
  page = false
}: {
  label?: string;
  page?: boolean;
}) {
  return page ? <PageLoader label={label} /> : <SectionLoader label={label} />;
}
/** A content-area placeholder sized like a page, used while the screen's own
 * context is not yet known. Navigation around it stays usable. */
export function PagePending({ label }: { label: string }) {
  return (
    <div className="alloy-page alloy-page-pending" aria-busy="true">
      <PageLoader label={label} />
    </div>
  );
}
export function Empty({
  title,
  icon: Icon,
  children
}: {
  title: string;
  /** What the empty space is for, such as conversations, Hubs or search results. */
  icon: PhosphorIcon;
  children?: ReactNode;
}) {
  return (
    <div className="alloy-empty">
      <Icon size={36} weight="light" aria-hidden="true" />
      <h2>{title}</h2>
      {children && <div>{children}</div>}
    </div>
  );
}
/** Asks before a destructive action. Cancel, Escape and the close button leave everything as it was. */
export function ConfirmDialog({
  title,
  confirmLabel,
  pending,
  error,
  confirm,
  close,
  children
}: {
  title: string;
  confirmLabel: string;
  pending: boolean;
  error?: string;
  confirm: () => void;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Modal title={title} close={close}>
      <div className="alloy-stack">
        {children}
        <ErrorNotice error={error} />
        <div className="alloy-actions">
          <button type="button" className="alloy-secondary" onClick={close}>
            Cancel
          </button>
          <button type="button" className="alloy-danger" disabled={pending} onClick={confirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
export function Modal({
  title,
  close,
  children
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const appearance = useContext(AlloyAppearanceContext);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = dialog.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    node?.showModal();
    return () => {
      node?.close();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="alloy-modal"
      data-font-scale={appearance?.textSize}
      data-density={appearance?.density}
      aria-labelledby={titleId}
      onKeyDown={e => {
        if (e.target instanceof Element && e.target.closest("dialog") !== e.currentTarget) return;
        if (
          e.key !== "Tab" ||
          e.defaultPrevented ||
          e.nativeEvent.isComposing ||
          hasCommandModifier(e)
        )
          return;
        const fields = [
          ...e.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ].filter(node => node.getClientRects().length > 0);
        const first = fields[0],
          last = fields.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }}
      onCancel={e => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onClick={e => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            close();
        }
      }}
    >
      <div className="alloy-app alloy-modal-content">
        <header>
          <h2 id={titleId}>{title}</h2>
          <button className="alloy-icon" onClick={close} aria-label="Close">
            <X size={22} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Field({
  label,
  children,
  hint,
  required = false
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className="alloy-field">
      <span>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function PageTitle({
  eyebrow,
  title,
  description,
  children
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="alloy-page-title">
      <div>
        {eyebrow && <span className="alloy-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p className="alloy-page-description">{description}</p>}
      </div>
      {children}
    </header>
  );
}
/** Time of day in the reader's own 12- or 24-hour convention, for every message time in Alloy. */
export const messageClock = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit"
});
const messageDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric"
});
export function ConversationRow({
  conversation,
  selected = false,
  showDestination = false
}: {
  conversation: Conversation;
  selected?: boolean;
  showDestination?: boolean;
}) {
  const date = conversation.lastMessageAt ? new Date(conversation.lastMessageAt) : undefined;
  const timestamp =
    date && Number.isFinite(date.getTime())
      ? (date.toDateString() === new Date().toDateString() ? messageClock : messageDate).format(
          date
        )
      : "";
  return (
    <Link
      className="alloy-conversation-row"
      to={alloyPath(`/alloy/messages/${conversation.id}`)}
      aria-current={selected ? "page" : undefined}
      data-unread={conversation.unread > 0 ? "true" : undefined}
    >
      <ConversationAvatar conversation={conversation} initials />
      <span className="alloy-conversation-row-copy">
        {/* The name line: the name, then the assistant label and the unread count beside it. */}
        <strong>
          <span className="alloy-conversation-row-name">
            {(conversation.kind === "dm" && conversation.peer?.name) ||
              conversation.subject ||
              "Conversation"}
          </span>
          {conversation.service === "amity" && (
            <span className="alloy-status alloy-conversation-bot-label">AI assistant</span>
          )}
          {conversation.unread > 0 && (
            <span
              className="alloy-conversation-row-unread"
              aria-label={`${conversation.unread} unread`}
            >
              {conversation.unread > 99 ? "99+" : conversation.unread}
            </span>
          )}
        </strong>
        <span>{conversation.lastMessage || "No messages yet"}</span>
      </span>
      <span className="alloy-conversation-row-meta">
        {timestamp && <time dateTime={conversation.lastMessageAt}>{timestamp}</time>}
        {showDestination && <ArrowRight size={20} aria-hidden="true" />}
      </span>
    </Link>
  );
}
export function ConversationCard({ conversation }: { conversation: Conversation }) {
  return (
    <Link className="alloy-room-card" to={alloyPath(`/alloy/messages/${conversation.id}`)}>
      <span className="alloy-room-icon">
        <ChatCircle size={25} weight="light" />
      </span>
      <div>
        <h3>{conversation.subject || "Conversation"}</h3>
        <p>{conversation.lastMessage || `${conversation.participantIds.length} participants`}</p>
        {conversation.updatedAt && <small>{humanDate(conversation.updatedAt)}</small>}
      </div>
      {conversation.unread > 0 && (
        <span className="alloy-badge" aria-label={`${conversation.unread} unread`}>
          {conversation.unread}
        </span>
      )}
    </Link>
  );
}
