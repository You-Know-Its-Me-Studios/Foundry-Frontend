import { alloyPath } from "../domain/origins";
import { HubBoard } from "./Board";
import { hasCommandModifier, shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { HubBriefing } from "./Briefing";
import { HubWorkbenchCollection } from "./Worktable";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CaretDown,
  Check,
  Copy,
  DotsThree,
  Hash,
  LockSimple,
  MagnifyingGlass,
  Plus,
  SlidersHorizontal,
  UsersThree,
  X
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import {
  alloyApi,
  assignableRole,
  type Role,
  type Community,
  type Member,
  type Person
} from "./api";
import { useAction, useAlloy, useResource, humanDate } from "./state";
import {
  Avatar,
  CommunityArtwork,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageTitle,
  Select,
  spaceTypeLabel,
  spacePurposeLabel,
  spaceListingLabel,
  membershipLabels
} from "./ui";

import { RoomAccessFields, validateRoomAccess, type RoomAccess } from "./RoomAccess";
import { ActionPopover } from "./ActionPopover";
import { useAlloyBreadcrumbs } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";
import "./hubs.css";

import {
  useActivePage,
  useCommunityDraft,
  invitationDate,
  detailsErrors,
  DetailsFields
} from "./Communities";
const permissionLabels: Record<string, string> = {
  read: "Read Rooms",
  send: "Send Messages",
  call: "Calls (Unavailable)",
  manageRooms: "Manage Rooms",
  manageMembers: "Manage Members",
  manageInvites: "Manage Invitations",
  manageMessages: "Moderate Messages"
};
function CommunityAppearanceForm({
  community,
  done
}: {
  community: Community;
  done?: () => Promise<void>;
}) {
  const { refresh } = useAlloy();
  const draft = useCommunityDraft(`${community.id}/settings/appearance`, {
    name: community.name,
    description: community.description,
    visibility: community.visibility
  });
  const { name, description, visibility } = draft.value;
  const action = useAction(),
    active = useActivePage();
  const [errors, setErrors] = useState({ name: "", description: "" });
  const [saved, setSaved] = useState(false);
  function update(field: "name" | "description", value: string) {
    draft.update(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: "" }));
    setSaved(false);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = detailsErrors(name, description);
    setErrors(invalid);
    if (invalid.name || invalid.description) return;
    const submitted = draft.value;
    draft.update(submitted);
    await action.run(async () => {
      if (!Object.hasOwn(membershipLabels, visibility))
        throw new Error("Choose who can join your hub.");
      if (
        community.listingVisibility &&
        community.template === "project" &&
        visibility === "public"
      )
        throw new Error("Teams support invitations or membership requests.");
      await alloyApi.saveCommunity(
        {
          name: name.trim(),
          description,
          visibility
        },
        community.id
      );
      if (!active.current || !draft.matches(submitted)) return;
      draft.clear(submitted);
      setSaved(true);
      if (done) await done();
      else await refresh();
    });
  }
  return (
    <div className="alloy-hub-edit">
      <div>
        <form className="alloy-stack" onSubmit={submit} aria-label="Hub Appearance">
          <ErrorNotice error={action.error || draft.error} />
          {saved && (
            <p role="status" className="alloy-form-feedback">
              Hub changes saved.
            </p>
          )}
          <fieldset className="alloy-stack alloy-form-fields" disabled={action.pending}>
            <DetailsFields
              name={name}
              description={description}
              descriptionLabel="What Brings You Together?"
              rows={3}
              update={update}
              errors={errors}
            />
            <Field label="Joining">
              <Select
                value={visibility}
                onChange={event => {
                  draft.update(current => ({
                    ...current,
                    visibility: event.target.value as Community["visibility"]
                  }));
                  setSaved(false);
                }}
              >
                {Object.entries(membershipLabels)
                  .filter(
                    ([value]) =>
                      value !== "public" ||
                      !community.listingVisibility ||
                      community.template !== "project"
                  )
                  .map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
              </Select>
            </Field>
            <p className="alloy-muted">
              {visibility === "private"
                ? "People join through an invitation."
                : visibility === "restricted"
                  ? "Membership requests must be approved."
                  : "People can join without approval."}
            </p>
          </fieldset>
          <div className="alloy-hub-save-actions">
            <button className="alloy-primary" disabled={action.pending}>
              {action.pending ? <InlineLoader label="Saving…" /> : "Save Changes"}
            </button>
            <Link className="alloy-secondary" to={alloyPath(`/alloy/communities/${community.id}`)}>
              Back to Hub
            </Link>
          </div>
        </form>
        <details className="alloy-hub-advanced">
          <summary>
            <SlidersHorizontal size={22} />
            Advanced
            <CaretDown size={18} />
          </summary>
          <div>
            <Link
              className="alloy-secondary"
              to={alloyPath(`/alloy/communities/${community.id}/settings/ownership`)}
            >
              Transfer Ownership
            </Link>
            <DeleteCommunity community={community} />
          </div>
        </details>
      </div>
    </div>
  );
}

export function CommunityScreen() {
  const { communityId = "" } = useParams(),
    [query] = useSearchParams();
  return query.get("view") === "board" ? (
    <HubBoard key={communityId} communityId={communityId} />
  ) : (
    <CommunityWorkspace />
  );
}
function CommunityWorkspace() {
  const { communityId = "" } = useParams(),
    [query] = useSearchParams(),
    navigate = useNavigate(),
    person = usePerson()!,
    global = useAlloy();
  const { resources } = useApp();
  const visit = useRef<{ communityId: string; id: string } | null>(null);
  if (!visit.current || visit.current.communityId !== communityId)
    visit.current = { communityId, id: crypto.randomUUID() };
  const briefingVisitId = visit.current.id;
  const briefingPage = resources.selection(`briefing-pages:${communityId}`, {
    cursors: [""],
    page: 0
  });
  // A known joined Hub can read its ordinary sections alongside its context.
  useResource(
    signal =>
      alloyApi.briefing(
        communityId,
        undefined,
        briefingPage.cursors[briefingPage.page],
        signal,
        "content"
      ),
    `briefing:${communityId}:${briefingPage.cursors[briefingPage.page]}`,
    {
      hubId: communityId,
      enabled:
        (!query.has("view") || query.get("view") === "overview") &&
        !!global.home?.communities.some(hub => hub.id === communityId && hub.joined)
    }
  );
  const state = useResource(
    signal =>
      alloyApi.community(
        communityId,
        signal,
        !query.has("view") || query.get("view") === "overview",
        "work",
        undefined,
        { q: query.get("q") || undefined, roomId: query.get("roomId") || undefined }
      ),
    `community:${communityId}:${query.get("view") || "overview"}:${query.get("q") || ""}:${query.get("roomId") || ""}`,
    { hubId: communityId }
  );
  const paging = useAction();
  const roomChoices = useResource(
    signal => alloyApi.navigation("rooms", { communityId }, signal),
    `community:${communityId}:work-room-choices`,
    { hubId: communityId, enabled: query.get("view") === "work" && !!state.data?.joined }
  );
  async function moreRoomChoices() {
    const next = roomChoices.data?.next;
    if (!next) return;
    await roomChoices.loadMore(
      signal => alloyApi.navigation("rooms", { communityId, after: next }, signal),
      (previous, page) =>
        previous
          ? {
              ...page,
              conversations: [
                ...new Map(
                  [...previous.conversations, ...page.conversations].map(room => [room.id, room])
                ).values()
              ]
            }
          : page
    );
  }
  async function loadMoreWork() {
    const next = state.data?.next;
    if (!next) return;
    await state.loadMore(
      signal =>
        alloyApi.community(communityId, signal, false, "work", next, {
          q: query.get("q") || undefined,
          roomId: query.get("roomId") || undefined
        }),
      (previous, page) =>
        previous
          ? {
              ...page,
              artifacts: [
                ...new Map([...previous.artifacts, ...page.artifacts].map(a => [a.id, a])).values()
              ]
            }
          : page
    );
  }
  const action = useAction(async () => {
    await state.refresh();
    await global.refresh();
  });
  if (state.loading && !state.data) return <Loading page label="Opening Hub…" />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to={alloyPath("/alloy/communities")}>Explore Hubs</Link>
      </div>
    );
  const { community, joined, requested, artifacts = [] } = state.data;
  const view = query.get("view") || "overview";
  const isOverview = view === "overview";
  if (!isOverview && view !== "work")
    return (
      <div className="alloy-page">
        <Empty title="This Page Is Unavailable">
          <Link to={alloyPath(`/alloy/communities/${communityId}`)}>Back to Briefing</Link>
        </Empty>
      </div>
    );
  const typeLabel = spaceTypeLabel(community.template);
  const purposeLabel = spacePurposeLabel(community, global.home?.templates);
  const membershipControls = !joined ? (
    community.visibility === "private" ? (
      <p className="alloy-muted">
        Invite only. Ask someone authorized to invite members for an invitation.
      </p>
    ) : (
      <button
        className="alloy-primary"
        disabled={action.pending || !!requested}
        onClick={() => void action.run(() => alloyApi.communityAction(communityId, "join"))}
      >
        {requested
          ? "Membership Requested"
          : community.visibility === "restricted"
            ? "Request to Join"
            : `Join ${typeLabel.toLowerCase()}`}
      </button>
    )
  ) : (
    <div className="alloy-actions">
      {person.id !== community.ownerId && (
        <button
          disabled={action.pending}
          onClick={() =>
            void action.run(async () => {
              await alloyApi.communityAction(communityId, "leave");
              navigate(alloyPath("/alloy/communities"));
            })
          }
        >
          Leave {typeLabel.toLowerCase()}
        </button>
      )}
    </div>
  );
  return (
    <div className="alloy-page">
      <ErrorNotice error={state.error || action.error || paging.error} />
      {isOverview && community.coverMediaId && (
        <div className="alloy-hub-cover">
          <CommunityArtwork cover mediaId={community.coverMediaId} name={community.name} />
        </div>
      )}
      {isOverview && joined ? (
        <HubBriefing
          key={communityId}
          visitId={briefingVisitId}
          community={community}
          purpose={purposeLabel || community.description || ""}
          controls={membershipControls}
        />
      ) : isOverview ? (
        <section className="alloy-section alloy-stack alloy-space-overview">
          <div>
            <p className="alloy-eyebrow">{typeLabel}</p>
            <h2>Briefing</h2>
          </div>
          {community.description && <p>{community.description}</p>}
          <dl className="alloy-space-overview-details">
            <div>
              <dt>Name</dt>
              <dd>{community.name}</dd>
            </div>
            {community.purpose && (
              <div>
                <dt>Purpose</dt>
                <dd>
                  {purposeLabel ||
                    (global.loading ? (
                      <InlineLoader label="Loading purpose…" />
                    ) : (
                      "Purpose unavailable"
                    ))}
                </dd>
              </div>
            )}
            <div>
              <dt>Joining</dt>
              <dd>{membershipLabels[community.visibility]}</dd>
            </div>
            <div>
              <dt>Visibility</dt>
              <dd>{spaceListingLabel(community)}</dd>
            </div>
            {typeof community.memberCount === "number" && (
              <div>
                <dt>Members</dt>
                <dd>{community.memberCount}</dd>
              </div>
            )}
          </dl>
          {community.projectId && (
            <Link
              to={`/projects/${encodeURIComponent(community.projectId)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open Foundry Project (Opens in a New Tab)"
            >
              Open Foundry Project <ArrowUpRight size={18} />
            </Link>
          )}
          {membershipControls}
        </section>
      ) : (
        <HubWorkbenchCollection
          communityId={communityId}
          artifacts={artifacts}
          rooms={roomChoices.data?.conversations || state.data.rooms}
          people={state.data.profiles}
          joined={joined}
          more={
            <>
              <ErrorNotice error={roomChoices.error} retry={() => void roomChoices.refresh()} />
              {roomChoices.data?.next && (
                <button
                  className="alloy-secondary"
                  disabled={paging.pending}
                  onClick={() => void paging.run(moreRoomChoices)}
                >
                  Load More Rooms
                </button>
              )}
              {state.data.next && (
                <button
                  className="alloy-secondary"
                  disabled={paging.pending}
                  onClick={() => void paging.run(loadMoreWork)}
                >
                  More Contributions
                </button>
              )}
              {!joined && membershipControls}
            </>
          }
        />
      )}
    </div>
  );
}

export function CommunitySettings() {
  const { communityId = "", section = "appearance" } = useParams(),
    person = usePerson()!,
    global = useAlloy();
  const [query, setQuery] = useSearchParams();
  const memberQuery = section === "members" ? (query.get("q") || "").trim() : "";
  const memberOptions = memberQuery ? { q: memberQuery } : {};
  const state = useResource(
    signal => alloyApi.community(communityId, signal, false, section, undefined, memberOptions),
    `community:${communityId}:settings:${section}${memberQuery ? `:q:${memberQuery}` : ""}`,
    { hubId: communityId, searchOnly: section === "members" }
  );
  const paging = useAction();
  async function loadMore() {
    const next = state.data?.next;
    if (!next) return;
    await state.loadMore(
      signal => alloyApi.community(communityId, signal, false, section, next, memberOptions),
      (previous, page) =>
        previous
          ? {
              ...page,
              members: [
                ...new Map(
                  [...previous.members, ...page.members].map(m => [m.profileId, m])
                ).values()
              ],
              profiles: [
                ...new Map([...previous.profiles, ...page.profiles].map(p => [p.id, p])).values()
              ],
              rooms: [...new Map([...previous.rooms, ...page.rooms].map(r => [r.id, r])).values()],
              invites: [
                ...new Map([...previous.invites, ...page.invites].map(i => [i.id, i])).values()
              ]
            }
          : page
    );
  }
  const done = async () => {
    await state.refresh();
    await global.refresh();
  };
  if (state.loading && !state.data) return <Loading page label="Opening Hub Settings…" />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to={alloyPath("/alloy/communities")}>Explore Hubs</Link>
      </div>
    );
  const { community, members, profiles, permissions, invites, rooms, joined } = state.data;
  const sections = [
    { id: "appearance", label: "Appearance", allowed: permissions.owner },
    { id: "members", label: "Members", allowed: joined },
    { id: "roles", label: "Roles", allowed: permissions.owner },
    {
      id: "invitations",
      label: "Invitations",
      allowed: permissions.manageInvites
    },
    { id: "rooms", label: "Rooms", allowed: permissions.manageRooms }
  ];
  const active =
    section === "ownership"
      ? { id: "ownership", label: "Transfer Ownership", allowed: permissions.owner }
      : sections.find(item => item.id === section);
  const creating =
    section === "rooms" && permissions.manageRooms && query.get("create") === "room"
      ? "room"
      : section === "invitations" &&
          permissions.manageInvites &&
          query.get("create") === "invitation"
        ? "invitation"
        : undefined;
  function setCreation(value?: "room" | "invitation") {
    const next = new URLSearchParams(query);
    value ? next.set("create", value) : next.delete("create");
    setQuery(next);
  }
  return (
    <div className="alloy-hub-settings-screen" data-drawer={!!creating}>
      <div className="alloy-page alloy-hub-settings-page">
        <Link
          className="alloy-back"
          to={alloyPath(
            `/alloy/communities/${communityId}${section === "ownership" ? "/settings" : ""}`
          )}
        >
          <ArrowLeft size={17} /> {section === "ownership" ? "Back to Hub Settings" : "Back to Hub"}
        </Link>
        <PageTitle title={section === "ownership" ? "Transfer Ownership" : "Hub Settings"}>
          {section === "appearance" && permissions.owner && (
            <HubSettingsMenu communityId={communityId} />
          )}
        </PageTitle>
        <p className="alloy-lede">
          {section === "ownership"
            ? "Review the new owner before continuing."
            : `${community.name} · ${spaceTypeLabel(community.template)}`}
        </p>
        <ErrorNotice error={state.error || paging.error} />
        <div className="alloy-settings-layout alloy-hub-settings">
          {section !== "ownership" && (
            <nav className="alloy-hub-settings-nav" aria-label="Hub Settings">
              {sections
                .filter(item => item.allowed)
                .map(item => (
                  <Link
                    key={item.id}
                    className={item.id === section ? "active" : undefined}
                    aria-current={item.id === section ? "page" : undefined}
                    to={alloyPath(
                      `/alloy/communities/${communityId}/settings${item.id === "appearance" ? "" : `/${item.id}`}`
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
            </nav>
          )}
          <div className="alloy-settings-content" key={`${person.id}:${communityId}:${section}`}>
            {!active ? (
              <Empty title="This Settings Page Is Unavailable" />
            ) : !active.allowed ? (
              <Empty title="You Don’t Have Permission to Open These Settings">
                <p>Your hub role controls which settings you can manage.</p>
              </Empty>
            ) : (
              <>
                {section === "appearance" && (
                  <>
                    <h2>Appearance</h2>
                    <CommunityAppearanceForm community={community} done={done} />
                  </>
                )}
                {section === "ownership" && (
                  <TransferOwnership
                    community={community}
                    members={members}
                    profiles={profiles}
                    done={done}
                  />
                )}
                {section === "members" && (
                  <MembersPanel
                    community={community}
                    members={members}
                    profiles={profiles}
                    canManage={permissions.manageMembers}
                    query={memberQuery}
                    search={value => {
                      const next = new URLSearchParams(query);
                      value ? next.set("q", value) : next.delete("q");
                      setQuery(next);
                    }}
                    done={done}
                  />
                )}
                {section === "roles" && <RolesPanel community={community} done={done} />}
                {section === "invitations" && (
                  <Invitations
                    community={community}
                    invites={invites}
                    done={done}
                    create={() => setCreation("invitation")}
                  />
                )}
                {section === "rooms" && (
                  <>
                    <section className="alloy-hub-rooms">
                      <div className="alloy-section-title">
                        <h2>Rooms</h2>
                        <button
                          type="button"
                          className="alloy-primary"
                          onClick={() => setCreation("room")}
                        >
                          <Plus size={20} />
                          Create a Room
                        </button>
                      </div>
                      <div className="alloy-hub-room-list">
                        {rooms.map(room => (
                          <div className="alloy-hub-room-row" key={room.id}>
                            <Hash size={22} />
                            <strong>{room.subject}</strong>
                            <span>
                              {room.roomPermissions?.read || room.roomPermissions?.send
                                ? "Selected Roles"
                                : "Hub Default"}
                            </span>
                            <Link to={alloyPath(`/alloy/messages/${room.id}`)}>
                              Open Room
                              <ArrowUpRight size={17} />
                            </Link>
                            <RoomMenu room={room} />
                          </div>
                        ))}
                      </div>
                    </section>
                  </>
                )}
              </>
            )}
            {state.data.next && (
              <button
                className="alloy-secondary"
                disabled={paging.pending}
                onClick={() => void paging.run(loadMore)}
              >
                Load More
              </button>
            )}
          </div>
        </div>
      </div>
      {creating && (
        <HubDrawer
          title={creating === "room" ? "Create a Room" : "Create Invitation"}
          close={() => setCreation()}
        >
          {creating === "room" ? (
            <RoomEditor community={community} done={done} close={() => setCreation()} />
          ) : (
            <InviteCreator community={community} done={done} close={() => setCreation()} />
          )}
        </HubDrawer>
      )}
    </div>
  );
}

function HubDrawer({
  title,
  close,
  children
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const pane = useRef<HTMLElement>(null),
    closeRef = useRef(close);
  closeRef.current = close;
  function dismiss() {
    if (!pane.current?.querySelector('[aria-busy="true"]')) closeRef.current();
  }
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    pane.current?.querySelector<HTMLElement>("h2")?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || hasCommandModifier(event)) return;
      if (shouldDismissOnEscape(event, pane.current)) {
        event.preventDefault();
        dismiss();
      }
      if (
        event.key === "Tab" &&
        pane.current?.contains(event.target as Node) &&
        !document.querySelector("dialog[open]") &&
        window.matchMedia("(max-width: 1050px)").matches
      ) {
        const controls = [
          ...pane.current!.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
          )
        ].filter(node => node.getClientRects().length);
        const first = controls[0],
          last = controls.at(-1);
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === pane.current?.querySelector("h2"))
        ) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      document.removeEventListener("keydown", keydown);
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <aside ref={pane} className="alloy-hub-drawer" role="dialog" aria-label={title}>
      <header>
        <h2 tabIndex={-1}>{title}</h2>
        <button
          type="button"
          className="alloy-icon"
          aria-label={`Close ${title}`}
          onClick={dismiss}
        >
          <X size={21} />
        </button>
      </header>
      {children}
    </aside>
  );
}

function HubSettingsMenu({ communityId }: { communityId: string }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button
        type="button"
        className="alloy-icon"
        aria-label="Hub Actions"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={event => setAnchor(event.currentTarget)}
      >
        <DotsThree size={22} weight="bold" />
      </button>
      <ActionPopover
        anchor={anchor}
        title="Hub Actions"
        close={() => setAnchor(null)}
        menu
        topLayer
      >
        <Link
          role="menuitem"
          tabIndex={-1}
          to={alloyPath(`/alloy/communities/${communityId}/settings/ownership`)}
        >
          Transfer Ownership
        </Link>
        <Link
          role="menuitem"
          tabIndex={-1}
          to={alloyPath(`/alloy/communities/${communityId}/settings/rooms`)}
        >
          Manage Rooms
        </Link>
      </ActionPopover>
    </>
  );
}

function RoomMenu({ room }: { room: import("./api").Conversation }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button
        type="button"
        className="alloy-icon"
        aria-label={`Room Actions: ${room.subject}`}
        aria-expanded={!!anchor}
        aria-haspopup="menu"
        onClick={event => setAnchor(event.currentTarget)}
      >
        <DotsThree size={22} weight="bold" />
      </button>
      <ActionPopover
        anchor={anchor}
        close={() => setAnchor(null)}
        title="Room Actions"
        menu
        topLayer
      >
        <Link role="menuitem" tabIndex={-1} to={alloyPath(`/alloy/messages/${room.id}`)}>
          Open Room
        </Link>
        {room.permissions.manageRooms && (
          <Link
            role="menuitem"
            tabIndex={-1}
            to={alloyPath(`/alloy/messages/${room.id}?panel=menu`)}
          >
            Room Settings
          </Link>
        )}
      </ActionPopover>
    </>
  );
}

function DeleteCommunity({ community }: { community: Community }) {
  const active = useActivePage();
  const [open, setOpen] = useState(false),
    [confirmName, setConfirmName] = useState("");
  const navigate = useNavigate(),
    global = useAlloy(),
    action = useAction();
  return (
    <div className="alloy-danger-zone">
      <button
        onClick={() => {
          setConfirmName("");
          setOpen(true);
        }}
      >
        Delete Hub
      </button>
      {open && (
        <Modal
          title="Delete Hub"
          close={() => {
            if (!action.pending) setOpen(false);
          }}
        >
          <form
            className="alloy-stack"
            onSubmit={event => {
              event.preventDefault();
              if (confirmName !== community.name) return;
              void action.run(async () => {
                await alloyApi.communityAction(
                  community.id,
                  "delete",
                  community.permanentCommunity ? { confirmPermanentDeletion: true } : {}
                );
                if (active.current) navigate(alloyPath("/alloy/communities"), { replace: true });
                await global.refresh();
              });
            }}
          >
            <p>
              {community.permanentCommunity &&
                "This is the permanent Community Hub. Delete it only if you intend to remove this shared community. "}
              This removes the hub and access to its rooms. Type <strong>{community.name}</strong>{" "}
              to confirm.
            </p>
            <Field label="Hub Name">
              <input
                value={confirmName}
                disabled={action.pending}
                onChange={event => setConfirmName(event.target.value)}
              />
            </Field>
            <ErrorNotice error={action.error} />
            <button
              className="alloy-danger"
              disabled={confirmName !== community.name || action.pending}
            >
              Delete Hub
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function RoomEditor({
  community,
  done,
  close
}: {
  community: Community;
  done: () => Promise<void>;
  close: () => void;
}) {
  const draft = useCommunityDraft(`${community.id}/settings/rooms`, {
    subject: "",
    fluxEnabled: false as boolean,
    readMode: "",
    sendMode: "",
    read: [] as string[],
    send: [] as string[]
  });
  const action = useAction(),
    navigate = useNavigate();
  const active = useActivePage();
  const [nameError, setNameError] = useState("");
  const permissions: RoomAccess = {
    ...(draft.value.readMode === "selected" || (!draft.value.readMode && draft.value.read.length)
      ? { read: draft.value.read }
      : {}),
    ...(draft.value.sendMode === "selected" || (!draft.value.sendMode && draft.value.send.length)
      ? { send: draft.value.send }
      : {})
  };
  return (
    <form
      className="alloy-hub-drawer-form"
      aria-label="Create a Room"
      aria-busy={action.pending}
      onSubmit={event => {
        event.preventDefault();
        if (!draft.value.subject.trim()) {
          setNameError("Enter a room name.");
          return;
        }
        setNameError("");
        void action.run(async () => {
          validateRoomAccess(permissions);
          const result = await alloyApi.createRoom(community.id, {
            subject: draft.value.subject.trim(),
            fluxEnabled: !!community.permissions?.owner && draft.value.fluxEnabled === true,
            permissions
          });
          draft.clear();
          if (active.current) {
            navigate(alloyPath(`/alloy/messages/${result.id}`));
            await done();
          }
        });
      }}
    >
      <ErrorNotice error={action.error || draft.error} />
      <fieldset className="alloy-stack alloy-form-fields" disabled={action.pending}>
        <Field label="Room Name">
          <input
            required
            maxLength={100}
            value={draft.value.subject}
            aria-invalid={!!nameError}
            aria-describedby={nameError ? "room-name-error" : undefined}
            onChange={event =>
              draft.update(current => ({
                ...current,
                subject: event.target.value
              }))
            }
          />
        </Field>
        {nameError && (
          <p className="alloy-error-text" id="room-name-error" role="alert">
            {nameError}
          </p>
        )}
        <RoomAccessFields
          roles={community.roles}
          value={permissions}
          onChange={next =>
            draft.update(current => ({
              ...current,
              readMode: next.read === undefined ? "default" : "selected",
              sendMode: next.send === undefined ? "default" : "selected",
              read: next.read || [],
              send: next.send || []
            }))
          }
        />
        {community.permissions?.owner && (
          <label className="alloy-room-flux-setting alloy-toggle">
            <span>
              <strong>Allow Flux AI in This Room</strong>
              <small>Owner only.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={draft.value.fluxEnabled === true}
              onChange={event =>
                draft.update(current => ({ ...current, fluxEnabled: event.target.checked }))
              }
            />
          </label>
        )}
      </fieldset>
      <footer className="alloy-hub-drawer-footer">
        <button type="button" className="alloy-secondary" disabled={action.pending} onClick={close}>
          Cancel
        </button>
        <button className="alloy-primary" disabled={action.pending}>
          {action.pending ? <InlineLoader label="Creating…" /> : "Create Room"}
        </button>
      </footer>
    </form>
  );
}

function Invitations({
  community,
  invites,
  done,
  create
}: {
  community: Community;
  invites: Awaited<ReturnType<typeof alloyApi.community>>["invites"];
  done: () => Promise<void>;
  create: () => void;
}) {
  const action = useAction(done);
  return (
    <div className="alloy-hub-invitations">
      <section>
        <div className="alloy-section-title">
          <h2>Invitations</h2>
          <button type="button" className="alloy-primary" onClick={create}>
            <Plus size={20} />
            Create Invitation
          </button>
        </div>
        <ErrorNotice error={action.error} />
        {invites.length ? (
          <div className="alloy-hub-invitation-table" role="table" aria-label="Invitations">
            <div role="row" className="alloy-hub-invitation-heading">
              <span role="columnheader">Invitation</span>
              <span role="columnheader">Expiry</span>
              <span role="columnheader">Uses</span>
              <span role="columnheader">Status</span>
              <span role="columnheader" aria-label="Actions" />
            </div>
            {invites.map(invite => {
              const status = invite.revokedAt
                ? "Revoked"
                : Date.parse(invite.expiresAt) <= Date.now()
                  ? "Expired"
                  : invite.maxUses !== undefined && (invite.uses || 0) >= invite.maxUses
                    ? "Fully Used"
                    : "Active";
              return (
                <div role="row" key={invite.id}>
                  <strong role="cell">Invitation</strong>
                  <span role="cell">
                    <time dateTime={invite.expiresAt} title={humanDate(invite.expiresAt)}>
                      {invitationDate(invite.expiresAt)}
                    </time>
                  </span>
                  <span role="cell">
                    {invite.maxUses !== undefined
                      ? `${invite.uses || 0} of ${invite.maxUses}`
                      : "—"}
                  </span>
                  <span role="cell">
                    <span className="alloy-hub-invite-status" data-state={status.toLowerCase()}>
                      {status}
                    </span>
                  </span>
                  <span role="cell">
                    {status === "Active" && (
                      <InvitationMenu
                        revoke={() =>
                          void action.run(() => alloyApi.revokeInvite(community.id, invite.id))
                        }
                        pending={action.pending}
                      />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="alloy-muted">No invitations have been created.</p>
        )}
      </section>
    </div>
  );
}

function InvitationMenu({ revoke, pending }: { revoke: () => void; pending: boolean }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button
        type="button"
        className="alloy-icon"
        aria-label="Invitation Actions"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={event => setAnchor(event.currentTarget)}
      >
        <DotsThree size={22} weight="bold" />
      </button>
      <ActionPopover
        anchor={anchor}
        title="Invitation Actions"
        close={() => setAnchor(null)}
        menu
        topLayer
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="alloy-danger"
          disabled={pending}
          onClick={() => {
            setAnchor(null);
            revoke();
          }}
        >
          Revoke Invitation
        </button>
      </ActionPopover>
    </>
  );
}

function InviteCreator({
  community,
  done,
  close
}: {
  community: Community;
  done: () => Promise<void>;
  close: () => void;
}) {
  const draft = useCommunityDraft(`${community.id}/settings/invitations`, {
    hours: 24,
    uses: 1,
    roles: community.roles.some(role => role.id === "member") ? ["member"] : ([] as string[])
  });
  const { hours, uses } = draft.value;
  const roles = draft.value.roles.filter(id => id !== "owner");
  const [url, setUrl] = useState(""),
    [copied, setCopied] = useState(false);
  const action = useAction();
  const active = useActivePage();
  return (
    <form
      className="alloy-hub-drawer-form alloy-hub-invitation-form"
      aria-label="Create Invitation"
      aria-busy={action.pending}
      onSubmit={event => {
        event.preventDefault();
        if (url) return;
        void action.run(async () => {
          const result = await alloyApi.invite(community.id, {
            expiresInHours: hours,
            maxUses: uses,
            roleIds: roles
          });
          if (active.current)
            setUrl(`${window.location.origin}/alloy/invites/${encodeURIComponent(result.token)}`);
          draft.clear();
          if (active.current) await done();
        });
      }}
    >
      <ErrorNotice error={action.error || draft.error} />
      {url ? (
        <>
          <Field label="Invitation Link">
            <input readOnly value={url} onFocus={event => event.target.select()} />
          </Field>
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-primary"
              disabled={action.pending}
              onClick={() =>
                void action.run(async () => {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                })
              }
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
              {copied ? "Copied" : "Copy Invitation"}
            </button>
            <button
              type="button"
              onClick={() => {
                setUrl("");
                setCopied(false);
              }}
            >
              Create Another Invitation
            </button>
          </div>
          <p className="alloy-muted">
            The link expires in {hours} hours and can be used {uses} {uses === 1 ? "time" : "times"}
            . Anyone you share it with can accept it.
          </p>
        </>
      ) : (
        <fieldset className="alloy-stack alloy-form-fields" disabled={action.pending}>
          <div className="alloy-stack">
            <Field label="Expires After">
              <Select
                value={String(hours)}
                onChange={event =>
                  draft.update(current => ({
                    ...current,
                    hours: Number(event.target.value)
                  }))
                }
              >
                <option value={1}>1 Hour</option>
                <option value={24}>24 Hours</option>
                <option value={168}>7 Days</option>
              </Select>
            </Field>
            <Field label="Maximum Uses">
              <input
                type="number"
                min={1}
                max={100}
                required
                value={uses}
                onChange={event =>
                  draft.update(current => ({
                    ...current,
                    uses: Number(event.target.value)
                  }))
                }
              />
            </Field>
          </div>
          <fieldset className="alloy-invitation-roles">
            <legend>Roles on Joining</legend>
            <div className="alloy-invitation-role-options">
              {community.roles.filter(assignableRole).map(role => (
                <label key={role.id} className="alloy-invitation-role-option">
                  <input
                    type="checkbox"
                    checked={roles.includes(role.id)}
                    onChange={event =>
                      draft.update(current => ({
                        ...current,
                        roles: event.target.checked
                          ? [...current.roles, role.id]
                          : current.roles.filter(id => id !== role.id)
                      }))
                    }
                  />
                  <span>
                    {role.name}
                    <small>
                      {role.permissions
                        .filter(permission => permission !== "call")
                        .map(permission => permissionLabels[permission] || permission)
                        .join(", ") || "No permissions"}
                    </small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="alloy-hub-role-explanation">
            People accepting this link receive these roles and their permissions.
          </p>
        </fieldset>
      )}
      <footer className="alloy-hub-drawer-footer">
        <button type="button" className="alloy-secondary" disabled={action.pending} onClick={close}>
          {url ? "Done" : "Cancel"}
        </button>
        {!url && (
          <button className="alloy-primary" disabled={action.pending}>
            {action.pending ? <InlineLoader label="Creating…" /> : "Create Invitation"}
          </button>
        )}
      </footer>
    </form>
  );
}

function TransferOwnership({
  community,
  members,
  profiles,
  done
}: {
  community: Community;
  members: Member[];
  profiles: Person[];
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    navigate = useNavigate(),
    action = useAction(),
    active = useActivePage();
  const [recipientId, setRecipientId] = useState("");
  const [review, setReview] = useState(false);
  const eligible = members
    .filter(member => member.state === "active" && member.profileId !== community.ownerId)
    .flatMap(member => {
      const profile = profiles.find(profile => profile.id === member.profileId);
      return profile ? [profile] : [];
    });
  const recipient = eligible.find(profile => profile.id === recipientId);
  if (person.id !== community.ownerId)
    return <ErrorNotice error="Only the current hub owner can transfer ownership." />;
  return (
    <section className="alloy-stack alloy-hub-transfer" aria-label="Transfer Ownership">
      <ErrorNotice error={action.error} />
      {!eligible.length ? (
        <>
          <p>Add another member to transfer ownership.</p>
          <div className="alloy-actions">
            <Link
              className="alloy-secondary"
              to={alloyPath(`/alloy/communities/${community.id}/settings/invitations`)}
            >
              Invite Member
            </Link>
          </div>
        </>
      ) : (
        <form
          className="alloy-stack"
          onSubmit={event => {
            event.preventDefault();
            if (!recipient || action.pending) return;
            if (!review) {
              setReview(true);
              return;
            }
            void action.run(async () => {
              await alloyApi.communityAction(community.id, "transfer", { profileId: recipient.id });
              if (active.current)
                navigate(alloyPath(`/alloy/communities/${community.id}/settings/members`), {
                  replace: true
                });
              await done();
            });
          }}
        >
          <Field label="New Owner">
            {review && recipient ? (
              <div className="alloy-hub-transfer-recipient">
                <Avatar person={recipient} />
                <span>
                  {recipient.name}
                  {recipient.handle && ` (@${recipient.handle})`}
                </span>
                <LockSimple size={20} />
              </div>
            ) : (
              <Select
                value={recipientId}
                disabled={action.pending}
                onChange={event => {
                  setRecipientId(event.target.value);
                  setReview(false);
                }}
              >
                <option value="" disabled>
                  Select a Member
                </option>
                {eligible.map(profile => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                    {profile.handle ? ` (@${profile.handle})` : ""}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {review && recipient && (
            <div
              className="alloy-stack alloy-hub-transfer-review"
              role="region"
              aria-label="Confirm Ownership Transfer"
            >
              <h2>Confirm Transfer</h2>
              <div className="alloy-hub-transfer-people">
                <div>
                  <Avatar person={person} />
                  <span>Current Owner · {person.name}</span>
                </div>
                <ArrowRight size={26} />
                <div>
                  <Avatar person={recipient} />
                  <span>New Owner · {recipient.name}</span>
                </div>
              </div>
              <p>
                {recipient.name} will become the owner of {community.name}. You will no longer have
                owner permissions.
              </p>
              <button
                type="button"
                className="alloy-secondary"
                disabled={action.pending}
                onClick={() => setReview(false)}
              >
                Change Member
              </button>
            </div>
          )}
          <div className="alloy-actions">
            <button className="alloy-primary" disabled={!recipient || action.pending}>
              {action.pending ? (
                <InlineLoader label="Transferring…" />
              ) : review ? (
                "Transfer Ownership"
              ) : (
                "Review Transfer"
              )}
            </button>
            <Link
              className="alloy-secondary"
              aria-disabled={action.pending || undefined}
              onClick={event => {
                if (action.pending) event.preventDefault();
              }}
              to={alloyPath(`/alloy/communities/${community.id}/settings`)}
            >
              Cancel
            </Link>
          </div>
        </form>
      )}
    </section>
  );
}

function MembersPanel({
  community,
  members,
  profiles,
  canManage,
  query,
  search,
  done
}: {
  community: Community;
  members: Member[];
  profiles: Person[];
  canManage: boolean;
  query: string;
  search: (value: string) => void;
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    action = useAction(done);
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);
  const [editing, setEditing] = useState<string | null>(null),
    [roles, setRoles] = useState<string[]>([]);
  const matching = members.filter(member => member.state !== "removed");
  const requests = matching.filter(member => member.state === "requested"),
    current = matching.filter(member => member.state === "active");
  function identity(member: Member) {
    const profile = profiles.find(profile => profile.id === member.profileId);
    return (
      <div className="alloy-person">
        <Avatar person={profile} />
        <div>
          <strong>{profile?.name || "Hub member"}</strong>
          {profile?.handle && <p>@{profile.handle}</p>}
        </div>
      </div>
    );
  }
  return (
    <section aria-label="Hub Members" className="alloy-hub-members">
      <div className="alloy-section-title">
        <div>
          <h2>Members</h2>
          <p className="alloy-muted">Roles determine access within this Hub.</p>
        </div>
        {community.permissions?.manageInvites && (
          <Link
            className="alloy-primary"
            to={alloyPath(
              `/alloy/communities/${community.id}/settings/invitations?create=invitation`
            )}
          >
            Invite Member
          </Link>
        )}
      </div>
      <form
        className="alloy-hub-search"
        onSubmit={event => {
          event.preventDefault();
          search(input.trim());
        }}
      >
        <MagnifyingGlass size={20} />
        <input
          type="search"
          aria-label="Search Members"
          placeholder="Search members…"
          maxLength={200}
          value={input}
          onChange={event => setInput(event.target.value)}
        />
        {input && (
          <button
            type="button"
            className="alloy-icon"
            aria-label="Clear Member Search"
            onClick={() => {
              setInput("");
              search("");
            }}
          >
            <X size={18} />
          </button>
        )}
      </form>
      <ErrorNotice error={action.error} />
      {!!requests.length && (
        <details open className="alloy-hub-member-requests">
          <summary>
            <CaretDown size={20} />
            Membership Requests · {requests.length}
          </summary>
          {requests.map(member => (
            <div className="alloy-hub-member-row" key={member.profileId}>
              {identity(member)}
              <span className="alloy-hub-type">Requested membership</span>
              {canManage && (
                <div className="alloy-actions">
                  <button
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.communityAction(community.id, "approve-member", {
                          profileId: member.profileId
                        })
                      )
                    }
                  >
                    Approve
                  </button>
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.communityAction(community.id, "remove-member", {
                          profileId: member.profileId
                        })
                      )
                    }
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </details>
      )}
      <h3>Members · {current.length}</h3>
      <div className="alloy-hub-member-list">
        {current.map(member => {
          const profile = profiles.find(profile => profile.id === member.profileId),
            isOwner = member.profileId === community.ownerId;
          return (
            <div
              className="alloy-hub-member-row"
              data-editing={editing === member.profileId}
              key={member.profileId}
            >
              {identity(member)}
              {editing === member.profileId ? (
                <div className="alloy-hub-member-role-editor">
                  <div className="alloy-role-options">
                    {community.roles.filter(assignableRole).map(role => (
                      <label className="alloy-check" key={role.id}>
                        <input
                          type="checkbox"
                          disabled={action.pending}
                          checked={roles.includes(role.id)}
                          onChange={event =>
                            setRoles(previous =>
                              event.target.checked
                                ? [...previous, role.id]
                                : previous.filter(id => id !== role.id)
                            )
                          }
                        />
                        {role.name}
                      </label>
                    ))}
                  </div>
                  <button
                    className="alloy-primary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(async () => {
                        await alloyApi.communityAction(community.id, "set-roles", {
                          profileId: member.profileId,
                          roleIds: roles
                        });
                        setEditing(null);
                      })
                    }
                  >
                    {action.pending ? <InlineLoader label="Saving…" /> : "Save Roles"}
                  </button>
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() => setEditing(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div className="alloy-hub-member-role-chips">
                    {isOwner ? (
                      <span className="alloy-hub-type">Owner</span>
                    ) : (
                      member.roleIds
                        .map(id => community.roles.find(role => role.id === id))
                        .filter((role): role is Role => !!role)
                        .map(role => (
                          <span className="alloy-hub-type" key={role.id}>
                            {role.name}
                          </span>
                        ))
                    )}
                  </div>
                  {
                    <MemberMenu
                      profileId={member.profileId}
                      name={profile?.name || "Member"}
                      pending={action.pending}
                      edit={
                        person.id === community.ownerId && !isOwner
                          ? () => {
                              setEditing(member.profileId);
                              setRoles(
                                member.roleIds.filter(id =>
                                  community.roles.some(
                                    role => role.id === id && assignableRole(role)
                                  )
                                )
                              );
                            }
                          : undefined
                      }
                      remove={
                        canManage && !isOwner && person.id !== member.profileId
                          ? () =>
                              void action.run(() =>
                                alloyApi.communityAction(community.id, "remove-member", {
                                  profileId: member.profileId
                                })
                              )
                          : undefined
                      }
                    />
                  }
                </>
              )}
            </div>
          );
        })}
      </div>
      {!matching.length && (
        <Empty title={query ? "No Members Match This Search" : "No Members to Display"} />
      )}
    </section>
  );
}
function MemberMenu({
  profileId,
  name,
  pending,
  edit,
  remove
}: {
  profileId: string;
  name: string;
  pending: boolean;
  edit?: () => void;
  remove?: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button
        type="button"
        className="alloy-icon"
        aria-label={`Member Actions: ${name}`}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={event => setAnchor(event.currentTarget)}
      >
        <DotsThree size={22} weight="bold" />
      </button>
      <ActionPopover
        anchor={anchor}
        title="Member Actions"
        close={() => setAnchor(null)}
        menu
        topLayer
      >
        <Link
          role="menuitem"
          tabIndex={-1}
          to={`/people/${encodeURIComponent(profileId)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View Profile <ArrowUpRight size={16} />
        </Link>
        {edit && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={pending}
            onClick={() => {
              setAnchor(null);
              edit();
            }}
          >
            Edit Roles
          </button>
        )}
        {remove && (
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="alloy-danger"
            disabled={pending}
            onClick={() => {
              setAnchor(null);
              remove();
            }}
          >
            Remove Member
          </button>
        )}
      </ActionPopover>
    </>
  );
}
function RolesPanel({ community, done }: { community: Community; done: () => Promise<void> }) {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<Role | null>(
    () =>
      community.roles.find(role => role.id === params.get("role")) ||
      community.roles.find(role => !assignableRole(role)) ||
      community.roles[0] ||
      null
  );
  const [creating, setCreating] = useState(params.get("role") === "new");
  const [pending, setPending] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const selectedRoleId = params.get("role");
  const currentRoles = useRef(community.roles);
  currentRoles.current = community.roles;
  const role = community.roles.find(role => role.id === selected?.id) || selected;
  const roles = [...community.roles].sort(
    (a, b) => Number(assignableRole(a)) - Number(assignableRole(b))
  );
  useEffect(() => {
    if (creating) nameInput.current?.focus();
  }, [creating]);
  useEffect(() => {
    const id = selectedRoleId;
    setCreating(id === "new");
    if (id !== "new") {
      const current =
        currentRoles.current.find(item => item.id === id) ||
        (!id
          ? currentRoles.current.find(item => !assignableRole(item)) || currentRoles.current[0]
          : undefined);
      if (current) setSelected(current);
    }
  }, [selectedRoleId]);
  function selectRole(id: string) {
    setParams(
      current => {
        const next = new URLSearchParams(current);
        next.set("role", id);
        return next;
      },
      { replace: true }
    );
  }
  return (
    <section aria-label="Hub Roles" className="alloy-hub-roles">
      <div className="alloy-section-title">
        <div>
          <h2>Roles</h2>
          <p className="alloy-muted">Choose what each role can do within this Hub.</p>
        </div>
        <button
          type="button"
          className="alloy-primary"
          disabled={pending}
          onClick={() => {
            if (creating) nameInput.current?.focus();
            else {
              setCreating(true);
              selectRole("new");
            }
          }}
        >
          <Plus size={20} /> New Role
        </button>
      </div>
      <div className="alloy-hub-role-layout">
        <div>
          <div className="alloy-hub-role-list" aria-label="Hub Roles">
            {roles.map(item => (
              <button
                key={item.id}
                className="alloy-hub-role-option"
                aria-pressed={!creating && role?.id === item.id}
                disabled={pending}
                onClick={() => {
                  setSelected(item);
                  setCreating(false);
                  selectRole(item.id);
                }}
              >
                {assignableRole(item) ? <UsersThree size={22} /> : <LockSimple size={22} />}
                <strong>{item.name}</strong>
                {!assignableRole(item) && <small>Read-only</small>}
              </button>
            ))}
          </div>
          <p className="alloy-hub-owner-note">
            <LockSimple size={22} />
            Owner permissions are managed through ownership.
          </p>
        </div>
        <div className="alloy-hub-role-editor">
          {!creating && role && !assignableRole(role) ? (
            <section className="alloy-stack">
              <h3>Owner · Read-only</h3>
              <Link to={alloyPath(`/alloy/communities/${community.id}/settings/ownership`)}>
                Transfer Ownership
              </Link>
              <fieldset disabled>
                <legend>Permissions (Read-Only)</legend>
                {Object.entries(permissionLabels).map(([id, label]) => (
                  <label key={id} className="alloy-check">
                    <input type="checkbox" checked={role.permissions.includes(id)} readOnly />
                    {label}
                  </label>
                ))}
              </fieldset>
            </section>
          ) : (
            (creating || role) && (
              <RoleEditor
                key={creating ? "new" : role!.id}
                communityId={community.id}
                role={creating ? undefined : role!}
                nameInput={nameInput}
                pending={pending}
                setPending={setPending}
                cancel={() => {
                  setCreating(false);
                  if (role) selectRole(role.id);
                }}
                saved={async result => {
                  setSelected(result);
                  setCreating(false);
                  selectRole(result.id);
                  await done();
                }}
              />
            )
          )}
        </div>
      </div>
    </section>
  );
}
function RoleEditor({
  communityId,
  role,
  nameInput,
  pending,
  setPending,
  cancel,
  saved
}: {
  communityId: string;
  role?: Role;
  nameInput: React.RefObject<HTMLInputElement | null>;
  pending: boolean;
  setPending: (pending: boolean) => void;
  cancel: () => void;
  saved: (role: Role) => Promise<void>;
}) {
  // IDs come exclusively from the selected saved role, never from a restored form draft.
  const draft = useCommunityDraft(`${communityId}/settings/roles/${role?.id || "new"}`, {
    name: role?.name || "",
    permissions: role?.permissions || ["read", "send"]
  });
  const action = useAction();
  const active = useActivePage();
  return (
    <form
      className="alloy-stack"
      onSubmit={event => {
        event.preventDefault();
        void action.run(async () => {
          if (!draft.value.name.trim()) throw new Error("Enter a role name.");
          setPending(true);
          try {
            const result = await alloyApi.saveRole(communityId, {
              ...(role ? { id: role.id } : {}),
              name: draft.value.name.trim(),
              permissions: draft.value.permissions
            });
            draft.clear();
            if (active.current) await saved(result);
          } finally {
            setPending(false);
          }
        });
      }}
    >
      <h3>{role ? "Edit Role" : "New Role"}</h3>
      <ErrorNotice error={action.error || draft.error} />
      <Field label="Role Name">
        <input
          ref={nameInput}
          required
          maxLength={100}
          disabled={pending}
          value={draft.value.name}
          onChange={event =>
            draft.update(current => ({
              ...current,
              name: event.target.value
            }))
          }
        />
      </Field>
      {(
        [
          ["Participation", ["read", "send"]],
          ["Management", ["manageRooms", "manageMembers", "manageInvites", "manageMessages"]]
        ] as const
      ).map(([group, ids]) => (
        <fieldset key={group} disabled={pending}>
          <legend>{group}</legend>
          {Object.entries(permissionLabels)
            .filter(([id]) => (ids as readonly string[]).includes(id))
            .map(([id, label]) => (
              <label className="alloy-check" key={id}>
                <input
                  type="checkbox"
                  checked={draft.value.permissions.includes(id)}
                  onChange={event =>
                    draft.update(current => ({
                      ...current,
                      permissions: event.target.checked
                        ? [...current.permissions, id]
                        : current.permissions.filter(value => value !== id)
                    }))
                  }
                />
                {label}
              </label>
            ))}
        </fieldset>
      ))}
      <div className="alloy-actions">
        <button className="alloy-primary" disabled={pending || action.pending}>
          {pending ? <InlineLoader label="Saving…" /> : role ? "Save Role" : "Create Role"}
        </button>
        {
          <button
            type="button"
            className="alloy-secondary"
            disabled={pending}
            onClick={() => {
              draft.update({
                name: role?.name || "",
                permissions: role?.permissions || ["read", "send"]
              });
              draft.clear();
              action.clearError();
              cancel();
            }}
          >
            Cancel
          </button>
        }
      </div>
    </form>
  );
}
export function InviteScreen() {
  const { inviteId = "" } = useParams(),
    navigate = useNavigate(),
    global = useAlloy();
  const state = useResource(() => alloyApi.inviteInfo(inviteId), `alloy-invite:${inviteId}`),
    action = useAction();
  useAlloyBreadcrumbs(
    state.data ? [{ label: "Invitation" }, { label: state.data.community.name }] : undefined
  );
  if (state.loading && !state.data) return <Loading page label="Opening Invitation…" />;
  return (
    <div className="alloy-page alloy-hub-invite-page">
      <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
      {state.data && (
        <div className="alloy-hub-invite">
          <header>
            <div className="alloy-hub-invite-artwork">
              {state.data.community.artworkMediaId ? (
                <CommunityArtwork
                  mediaId={state.data.community.artworkMediaId}
                  name={state.data.community.name}
                />
              ) : (
                <UsersThree size={72} weight="light" />
              )}
            </div>
            <div>
              <span className="alloy-hub-type">
                {spaceTypeLabel(state.data.community.template)}
              </span>
              <h1>
                You’re invited to
                <br />
                {state.data.community.name}
              </h1>
              {state.data.community.description && <p>{state.data.community.description}</p>}
            </div>
          </header>
          {!!state.data.joiningRoles?.length && (
            <section>
              <h2>Your {state.data.joiningRoles.length === 1 ? "Role" : "Roles"}</h2>
              {state.data.joiningRoles.map(role => (
                <div key={role.id}>
                  <span className="alloy-hub-type">{role.name}</span>
                  <p>
                    {role.permissions
                      .filter(permission => permission !== "call")
                      .map(permission => permissionLabels[permission] || permission)
                      .join(" · ") || "No permissions"}
                  </p>
                </div>
              ))}
            </section>
          )}
          <section>
            <p>
              This invitation expires{" "}
              <time
                dateTime={state.data.invite.expiresAt}
                title={humanDate(state.data.invite.expiresAt)}
              >
                {invitationDate(state.data.invite.expiresAt)}
              </time>
              .
            </p>
            <div className="alloy-actions">
              <button
                className="alloy-primary"
                disabled={action.pending || Date.parse(state.data.invite.expiresAt) < Date.now()}
                onClick={() =>
                  void action.run(async () => {
                    const result = await alloyApi.acceptInvite(inviteId);
                    await global.refresh();
                    navigate(
                      alloyPath(
                        `/alloy/communities/${result.communityId || state.data!.community.id}`
                      )
                    );
                  })
                }
              >
                {Date.parse(state.data.invite.expiresAt) < Date.now() ? (
                  "Invitation Expired"
                ) : action.pending ? (
                  <InlineLoader label="Joining…" />
                ) : (
                  "Join Hub"
                )}
              </button>
              <Link className="alloy-secondary" to={alloyPath("/alloy")}>
                Cancel
              </Link>
            </div>
            <p className="alloy-muted">You’ll gain access to this Hub’s Rooms after joining.</p>
          </section>
        </div>
      )}
    </div>
  );
}
