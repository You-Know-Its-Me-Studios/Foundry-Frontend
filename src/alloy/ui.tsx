import { useEffect, useRef, type ReactNode } from "react";
import {
  ArrowClockwise,
  X,
  UserCircle,
  ChatCircle,
  ArrowUpRight,
} from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useApp } from "../app/state";
import type { Conversation, Person } from "./api";
import { humanDate } from "./state";

export function Avatar({
  person,
  small = false,
}: {
  person?: Person;
  small?: boolean;
}) {
  const { services } = useApp(),
    [url, setUrl] = useState(person?.avatar || "");
  useEffect(() => {
    let active = true;
    setUrl(person?.avatar || "");
    if (!person?.avatar && person?.avatarMediaId)
      void services.media
        .url(person.avatarMediaId)
        .then((value) => {
          if (active) setUrl(value);
        })
        .catch(() => {
          if (active) setUrl("");
        });
    return () => {
      active = false;
    };
  }, [person?.avatar, person?.avatarMediaId, services]);
  return url ? (
    <img
      className={`alloy-avatar${small ? " small" : ""}`}
      src={url}
      alt=""
      onError={() => setUrl("")}
    />
  ) : (
    <span className={`alloy-avatar${small ? " small" : ""}`} aria-hidden="true">
      <UserCircle size={small ? 28 : 38} weight="light" />
    </span>
  );
}
export function CommunityArtwork({
  mediaId,
  name,
}: {
  mediaId?: string;
  name: string;
}) {
  const { services } = useApp(),
    [url, setUrl] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setUrl("");
    setFailed(false);
    if (mediaId)
      void services.media
        .url(mediaId)
        .then((value) => {
          if (active) setUrl(value);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    return () => {
      active = false;
    };
  }, [mediaId, services]);
  if (!mediaId) return null;
  return failed ? (
    <p className="alloy-muted">Community artwork could not load.</p>
  ) : url ? (
    <img
      className="alloy-community-artwork"
      src={url}
      alt={`${name} community artwork`}
      onError={() => setFailed(true)}
    />
  ) : (
    <div className="alloy-artwork-loading" role="status">
      Loading artwork…
    </div>
  );
}
export function ErrorNotice({
  error,
  retry,
}: {
  error?: string;
  retry?: () => void;
}) {
  return error ? (
    <div className="alloy-error" role="alert">
      <span>{error}</span>
      {retry && (
        <button onClick={retry}>
          <ArrowClockwise size={16} /> Retry
        </button>
      )}
    </div>
  ) : null;
}
export function Loading({ label = "Opening your space…" }: { label?: string }) {
  return (
    <div className="alloy-empty" role="status">
      <span className="alloy-loading" />
      {label}
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="alloy-empty">
      <ChatCircle size={36} weight="light" />
      <h2>{title}</h2>
      {children && <div>{children}</div>}
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    node?.showModal();
    return () => {
      node?.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="alloy-modal"
      onKeyDown={(e) => {
        if (e.key !== "Tab") return;
        const fields = [
          ...e.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ].filter((node) => node.getClientRects().length > 0);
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
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="alloy-app alloy-modal-content">
        <header>
          <h2>{title}</h2>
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
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="alloy-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function PageTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="alloy-page-title">
      <div>
        {eyebrow && <span className="alloy-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}
export function ConversationCard({
  conversation,
}: {
  conversation: Conversation;
}) {
  return (
    <Link className="alloy-room-card" to={`/alloy/messages/${conversation.id}`}>
      <span className="alloy-room-icon">
        <ChatCircle size={25} weight="light" />
      </span>
      <div>
        <h3>{conversation.subject || "Conversation"}</h3>
        <p>
          {conversation.lastMessage ||
            `${conversation.participantIds.length} participants`}
        </p>
        {conversation.updatedAt && (
          <small>{humanDate(conversation.updatedAt)}</small>
        )}
      </div>
      {conversation.unread > 0 ? (
        <span
          className="alloy-badge"
          aria-label={`${conversation.unread} unread`}
        >
          {conversation.unread}
        </span>
      ) : (
        <ArrowUpRight size={18} />
      )}
    </Link>
  );
}
