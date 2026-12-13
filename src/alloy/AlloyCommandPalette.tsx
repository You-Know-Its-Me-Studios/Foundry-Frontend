import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowRight,
  ChatCircle,
  Compass,
  Cube,
  GearSix,
  Hash,
  MagnifyingGlass,
  Plus,
  Pulse,
  SquaresFour,
  Stack,
  Tray,
  UsersThree
} from "@/components/icons";
import { useNavigate } from "../components/ApplicationNavigation";
import { alloyPath } from "../domain/origins";
import { openAmityWidget } from "../amity/amityWidgetStore";
import { alloyApi, type Community, type Conversation, type SearchResult } from "./api";
import styles from "./AlloyCommandPalette.module.css";

type PaletteEntry = {
  id: string;
  group: string;
  title: string;
  meta?: string;
  to?: string;
  action?: () => void;
  kind: "jump" | "hub" | "room" | "dm" | "person" | "artifact" | "message" | "search";
};

function EntryIcon({ kind }: { kind: PaletteEntry["kind"] }) {
  const props = { size: 16, className: styles.itemIcon, "aria-hidden": true as const };
  switch (kind) {
    case "hub":
      return <Stack {...props} />;
    case "room":
      return <Hash {...props} />;
    case "dm":
    case "message":
      return <ChatCircle {...props} />;
    case "person":
      return <UsersThree {...props} />;
    case "artifact":
      return <Cube {...props} />;
    case "search":
      return <MagnifyingGlass {...props} />;
    default:
      return <ArrowRight {...props} />;
  }
}

/** Unified Cmd/Ctrl+K command palette and global search across Alloy: Studio Home, Hubs,
 * Rooms, Inbox, People, Contributions, and Pulse. */
export function AlloyCommandPalette({
  open,
  onClose,
  communities,
  conversations
}: {
  open: boolean;
  onClose: () => void;
  communities: Community[];
  conversations: Conversation[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const navigate = useNavigate();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [remote, setRemote] = useState<SearchResult | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      openerRef.current = document.activeElement as HTMLElement | null;
      setQuery("");
      setRemote(null);
      setActiveIndex(0);
      if (!dialog.open) dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (dialog.open) {
      dialog.close();
      openerRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setRemote(null);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(() => {
      void alloyApi
        .search(trimmed, "all", undefined, controller.signal)
        .then(result => {
          if (!controller.signal.aborted) {
            setRemote(result);
            setSearching(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteEntry[] = [];
    const hubById = new Map(communities.map(hub => [hub.id, hub]));

    // 1. Prioritize Joined Hubs at the top (unread hubs first).
    const sortedHubs = [...communities].sort(
      (a, b) => (b.unread || 0) - (a.unread || 0) || a.name.localeCompare(b.name)
    );
    for (const hub of sortedHubs) {
      if (!q || hub.name.toLowerCase().includes(q)) {
        list.push({
          id: `hub:${hub.id}`,
          group: "Your Hubs",
          title: hub.name,
          meta: hub.unread ? `${hub.unread} unread` : "Hub",
          to: alloyPath(`/alloy/communities/${encodeURIComponent(hub.id)}`),
          kind: "hub"
        });
      }
    }

    // 2. Prioritize Unread Rooms & Direct Messages ahead of static Navigate items.
    const visibleConversations = conversations.filter(c => c.service !== "amity");
    const unreadConversations = visibleConversations
      .filter(c => c.unread > 0)
      .sort(
        (a, b) =>
          b.unread - a.unread ||
          (b.updatedAt || "").localeCompare(a.updatedAt || "")
      );
    for (const convo of unreadConversations.slice(0, 10)) {
      const label = (convo.kind === "dm" && convo.peer?.name) || convo.subject;
      if (!label) continue;
      const hubName = convo.communityId ? hubById.get(convo.communityId)?.name : undefined;
      if (
        !q ||
        label.toLowerCase().includes(q) ||
        (hubName && hubName.toLowerCase().includes(q))
      ) {
        list.push({
          id: `unread:${convo.id}`,
          group: "Unread",
          title: label,
          meta: hubName ? `${hubName} · ${convo.unread} unread` : `${convo.unread} unread`,
          to: alloyPath(`/alloy/messages/${encodeURIComponent(convo.id)}`),
          kind: convo.communityId ? "room" : "dm"
        });
      }
    }

    // 3. Other recent Rooms and Direct Messages.
    const readConversations = visibleConversations
      .filter(c => c.unread <= 0)
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    for (const convo of readConversations.slice(0, 14)) {
      const label = (convo.kind === "dm" && convo.peer?.name) || convo.subject;
      if (!label) continue;
      const hubName = convo.communityId ? hubById.get(convo.communityId)?.name : undefined;
      if (
        !q ||
        label.toLowerCase().includes(q) ||
        (hubName && hubName.toLowerCase().includes(q))
      ) {
        list.push({
          id: `convo:${convo.id}`,
          group: convo.communityId ? "Rooms" : "Direct Messages",
          title: label,
          meta: hubName,
          to: alloyPath(`/alloy/messages/${encodeURIComponent(convo.id)}`),
          kind: convo.communityId ? "room" : "dm"
        });
      }
    }

    // 4. Static navigation destinations (Amity AI strictly launches the floating widget).
    const jumps: PaletteEntry[] = [
      { id: "jump:floor", group: "Navigate", title: "Studio Home", meta: "Attention, reviews, hubs, and rooms", to: alloyPath("/alloy"), kind: "jump" },
      { id: "jump:pulse", group: "Navigate", title: "Pulse", meta: "Build logs and community updates", to: alloyPath("/alloy/pulse"), kind: "jump" },
      { id: "jump:dms", group: "Navigate", title: "Inbox", meta: "Messages, attention, and creators", to: alloyPath("/alloy/messages"), kind: "dm" },
      { id: "jump:amity", group: "Navigate", title: "Amity AI", meta: "Open Amity AI assistant", action: openAmityWidget, kind: "jump" },
      { id: "jump:people", group: "Navigate", title: "Creators Directory", meta: "Find creators in Inbox", to: alloyPath("/alloy/people"), kind: "person" },
      { id: "jump:create", group: "Navigate", title: "Create a Hub", meta: "Start a new project workspace", to: alloyPath("/alloy/communities/new"), kind: "hub" },
      { id: "jump:explore", group: "Navigate", title: "Explore Hubs", meta: "Browse public project hubs", to: alloyPath("/alloy/communities"), kind: "hub" },
      { id: "jump:settings", group: "Navigate", title: "Alloy Settings", meta: "Appearance, notifications, profile, AI agents", to: alloyPath("/alloy/settings"), kind: "jump" }
    ];
    for (const item of jumps) {
      if (!q || item.title.toLowerCase().includes(q) || item.meta?.toLowerCase().includes(q)) {
        list.push(item);
      }
    }

    if (remote && q.length >= 2) {
      const seen = new Set(list.flatMap(e => (e.to ? [e.to] : [])));
      for (const person of remote.people.slice(0, 5)) {
        const to = alloyPath(`/alloy/people?q=${encodeURIComponent(person.name)}`);
        if (!seen.has(to)) {
          seen.add(to);
          list.push({
            id: `remote-person:${person.id}`,
            group: "Creators",
            title: person.name,
            meta: person.handle ? `@${person.handle}` : undefined,
            to,
            kind: "person"
          });
        }
      }
      for (const artifact of remote.artifacts.slice(0, 5)) {
        const to = alloyPath(`/alloy/messages/${encodeURIComponent(artifact.conversationId)}?artifact=${encodeURIComponent(artifact.id)}`);
        if (!seen.has(to)) {
          seen.add(to);
          list.push({
            id: `remote-artifact:${artifact.id}`,
            group: "Workbench Contributions",
            title: artifact.title,
            meta: artifact.kind,
            to,
            kind: "artifact"
          });
        }
      }
      for (const message of remote.messages.slice(0, 5)) {
        const to = alloyPath(`/alloy/messages/${encodeURIComponent(message.conversationId)}`);
        if (!seen.has(to)) {
          seen.add(to);
          list.push({
            id: `remote-msg:${message.id}`,
            group: "Messages",
            title: message.body.slice(0, 80),
            meta: message.author?.name,
            to,
            kind: "message"
          });
        }
      }
    }

    if (q) {
      list.push({
        id: "full-search",
        group: "Search",
        title: `Search all of Alloy for "${query.trim()}"`,
        meta: "Messages, contributions, hubs, and people",
        to: alloyPath(`/alloy/search?q=${encodeURIComponent(query.trim())}`),
        kind: "search"
      });
    }

    return list;
  }, [query, communities, conversations, remote]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, entries.length]);

  const choose = (entry: PaletteEntry) => {
    onClose();
    if (entry.action) entry.action();
    else if (entry.to) navigate(entry.to);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(i => (entries.length ? (i + 1) % entries.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(i => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
    } else if (event.key === "Enter" && entries[activeIndex]) {
      event.preventDefault();
      choose(entries[activeIndex]);
    }
  };

  // Preserve visual grouping while keeping flat keyboard index
  const grouped = useMemo(() => {
    const map = new Map<string, { entry: PaletteEntry; index: number }[]>();
    entries.forEach((entry, index) => {
      const bucket = map.get(entry.group) || [];
      bucket.push({ entry, index });
      map.set(entry.group, bucket);
    });
    return [...map.entries()];
  }, [entries]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label="Search Alloy"
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClick={event => {
        if (event.target === dialogRef.current) onClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div className={styles.head}>
        <MagnifyingGlass size={17} className={styles.searchIcon} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          className={styles.input}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={entries[activeIndex] ? `${listId}-${activeIndex}` : undefined}
          placeholder="Jump to a hub, room, person, or search Alloy…"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
        <kbd className={styles.escKey}>Esc</kbd>
      </div>
      <div id={listId} role="listbox" className={styles.list}>
        {entries.length === 0 ? (
          <p className={styles.empty}>
            {searching ? "Searching Alloy…" : "No matching hubs, rooms, or messages."}
          </p>
        ) : (
          grouped.map(([groupName, groupItems]) => (
            <div className={styles.group} key={groupName}>
              <p className={styles.groupLabel}>{groupName}</p>
              {groupItems.map(({ entry, index }) => {
                const active = index === activeIndex;
                return (
                  <button
                    key={entry.id}
                    id={`${listId}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`${styles.item}${active ? ` ${styles.itemActive}` : ""}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => choose(entry)}
                  >
                    {entry.id === "jump:floor" ? (
                      <SquaresFour size={16} className={styles.itemIcon} aria-hidden="true" />
                    ) : entry.id === "jump:pulse" ? (
                      <Pulse size={16} className={styles.itemIcon} aria-hidden="true" />
                    ) : entry.id === "jump:dms" ? (
                      <Tray size={16} className={styles.itemIcon} aria-hidden="true" />
                    ) : entry.id === "jump:explore" ? (
                      <Compass size={16} className={styles.itemIcon} aria-hidden="true" />
                    ) : entry.id === "jump:create" ? (
                      <Plus size={16} className={styles.itemIcon} aria-hidden="true" />
                    ) : entry.id === "jump:settings" ? (
                      <GearSix size={16} className={styles.itemIcon} aria-hidden="true" />
                    ) : (
                      <EntryIcon kind={entry.kind} />
                    )}
                    <span className={styles.itemText}>
                      <span className={styles.itemTitle}>{entry.title}</span>
                      {entry.meta && <span className={styles.itemMeta}>{entry.meta}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
      <div className={styles.footer}>
        <span>{searching ? "Searching…" : "Use ↑↓ to move, Enter to open"}</span>
        <span>Alloy Quick Switcher</span>
      </div>
    </dialog>
  );
}
