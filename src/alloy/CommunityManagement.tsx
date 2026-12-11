import { alloyPath } from "../domain/origins";
import { HubBoard } from "./Board";
import { initials } from "./BoardControls";
import { RolesPanel, permissionLabels } from "./CommunityRoles";
import { Invitations, InviteCreator } from "./CommunityInvitations";
import { TransferOwnership, MembersPanel } from "./CommunityMembers";
import { hasCommandModifier, shouldDismissOnEscape } from "../app/keyboardShortcuts";
import { HubBriefing } from "./Briefing";
import { HubWorkbenchCollection } from "./Worktable";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  CaretDown,
  DotsThree,
  Hash,
  LinkBreak,
  LockSimple,
  Plus,
  SlidersHorizontal,
  X
} from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { request } from "../services/api";
import { alloyApi, ROOM_PURPOSE_MAX_LENGTH, type Artifact, type Community } from "./api";
import { useAction, useAlloy, useResource, humanDate } from "./state";
import {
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
import { exportContents, exportDay, exportPreparing, useDataExports } from "../services/exports";
import "./hubs.css";

import {
  useActivePage,
  useCommunityDraft,
  invitationDate,
  detailsErrors,
  DetailsFields
} from "./communityShared";
const hubTypeLabel = (template?: string) =>
  template === "project" ? "Team Hub" : spaceTypeLabel(template);

/** The Hub owner's export of the whole Hub: start it, see it being prepared, and download it
 * until it expires. */
function HubExport({ community }: { community: Community }) {
  const state = useDataExports();
  const latest = state.latest("hub", community.id);
  return (
    <section className="alloy-hub-panel" aria-labelledby="hub-export-title">
      <h2 id="hub-export-title">Export This Hub</h2>
      <p>
        Download a ZIP archive of this Hub, including settings, members, Rooms, tasks, pins,
        Workbench versions, and uploaded files. Direct messages are not included.
      </p>
      <ErrorNotice error={state.error?.message} retry={state.retry} />
      {state.loading ? (
        <InlineLoader label="Checking for an export…" />
      ) : exportPreparing(latest) ? (
        <p role="status" className="alloy-form-feedback">
          The export is being prepared. A large Hub can take a while. We'll notify you and email
          you when it's ready.
        </p>
      ) : (
        <>
          {latest?.state === "ready" && latest.expiresAt && (
            <p role="status" className="alloy-form-feedback">
              The export from {exportDay(latest.completedAt || latest.requestedAt)} is ready
              {exportContents(latest) ? `: ${exportContents(latest)}` : ""}. You can download it until{" "}
              {exportDay(latest.expiresAt)}. After that the file is deleted.
            </p>
          )}
          {latest?.state === "failed" && (
            <p role="status" className="alloy-form-feedback">
              The last export could not be finished. Nothing was lost. Start it again.
            </p>
          )}
          {latest?.state === "expired" && <p>The last export has expired. You can make a new one.</p>}
          <div className="alloy-actions">
            {latest?.state === "ready" && (
              <button type="button" className="alloy-primary" disabled={state.busy} onClick={() => state.download(latest.id)}>
                Download Export
              </button>
            )}
            <button
              type="button"
              className={latest?.state === "ready" ? "alloy-secondary" : "alloy-primary"}
              disabled={state.busy}
              onClick={() => state.beginHub(community.id)}
            >
              {latest ? "Make a New Export" : "Start Export"}
            </button>
          </div>
          {state.linkDays !== undefined && (
            <p className="alloy-muted">
              A finished export can be downloaded for {state.linkDays} days. It doesn't count
              toward anyone's storage.
            </p>
          )}
        </>
      )}
    </section>
  );
}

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
    visibility: community.visibility,
    projectId: community.projectId || ""
  });
  const { name, description, visibility, projectId } = draft.value;
  const [ownedProjects, setOwnedProjects] = useState<{ id: string; name: string; status: string }[]>(
    []
  );
  useEffect(() => {
    const controller = new AbortController();
    request<{ items: { id: string; name: string; status: string }[] }>(
      "/alloy/projects",
      "GET",
      undefined,
      { signal: controller.signal }
    )
      .then(res => {
        if (!controller.signal.aborted && Array.isArray(res?.items)) {
          setOwnedProjects(res.items);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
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
      const nextProjectId = projectId.trim();
      const projectChanged = nextProjectId !== (community.projectId || "");
      await alloyApi.saveCommunity(
        {
          name: name.trim(),
          description,
          visibility,
          ...(projectChanged ? { projectId: nextProjectId || null } : {})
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
        <form className="alloy-stack" onSubmit={submit} aria-label="General Hub Settings">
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
              descriptionLabel="Hub Description"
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
            {(ownedProjects.length > 0 || !!projectId) && (
              <Field
                label="Linked Foundry Project (optional)"
                hint="Connect a Foundry project you own so its workspace shows an Open Project Hub button."
              >
                <Select
                  value={projectId}
                  onChange={event => {
                    draft.update(current => ({
                      ...current,
                      projectId: event.target.value
                    }));
                    setSaved(false);
                  }}
                >
                  <option value="">None (standalone Hub)</option>
                  {projectId && !ownedProjects.some(item => item.id === projectId) && (
                    <option value={projectId}>{projectId}</option>
                  )}
                  {ownedProjects.map(project => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                      {project.status === "draft" ? " (Draft)" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </fieldset>
          <div className="alloy-hub-save-actions">
            <button className="alloy-primary" disabled={action.pending}>
              {"Save Changes"}
            </button>
          </div>
        </form>
        <details className="alloy-hub-advanced">
          <summary>
            <SlidersHorizontal size={16} />
            Advanced
            <CaretDown size={16} />
          </summary>
          <div>
            <Link
              className="alloy-secondary"
              to={alloyPath(`/alloy/communities/${community.id}/settings/ownership`)}
            >
              Transfer Ownership
            </Link>
          </div>
        </details>
        {/* Deleting stays on the settings page itself rather than inside Advanced, so owners can find it. */}
        <DeleteCommunity community={community} />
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
  const workKind = (query.get("kind") as Artifact["kind"]) || undefined;
  const state = useResource(
    signal =>
      alloyApi.community(
        communityId,
        signal,
        !query.has("view") || query.get("view") === "overview",
        "work",
        undefined,
        {
          q: query.get("q") || undefined,
          roomId: query.get("roomId") || undefined,
          kind: workKind
        }
      ),
    `community:${communityId}:${query.get("view") || "overview"}:${query.get("q") || ""}:${query.get("roomId") || ""}:${workKind || ""}`,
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
          roomId: query.get("roomId") || undefined,
          kind: workKind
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
        <Empty icon={LinkBreak} title="This Page Is Unavailable">
          <Link to={alloyPath(`/alloy/communities/${communityId}`)}>Back to Briefing</Link>
        </Empty>
      </div>
    );
  const typeLabel = hubTypeLabel(community.template);
  const purposeLabel = spacePurposeLabel(community, global.home?.templates);
  const membershipControls = !joined ? (
    community.visibility === "private" ? (
      <p className="alloy-muted">
        Invite only. Ask a Hub member with invite access to send you an invite.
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
    <HubBriefingActions
      communityId={communityId}
      projectId={community.projectId}
      projectOwner={person.id === community.ownerId}
      leaveLabel={person.id !== community.ownerId ? `Leave ${typeLabel.toLowerCase()}` : undefined}
      pending={action.pending}
      leave={() =>
        void action.run(async () => {
          await alloyApi.communityAction(communityId, "leave");
          navigate(alloyPath("/alloy/communities"));
        })
      }
    />
  );
  return (
    <div className="alloy-page alloy-hub-workspace">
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
            <h1>{community.name}</h1>
          </div>
          {community.description && <p>{community.description}</p>}
          <dl className="alloy-space-overview-details">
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
          hubName={community.name}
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
  const ordering = useAction();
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
    { id: "appearance", label: "General", allowed: permissions.owner },
    { id: "members", label: "Members", allowed: joined },
    { id: "roles", label: "Roles", allowed: permissions.owner },
    {
      id: "invitations",
      label: "Invitations",
      allowed: permissions.manageInvites
    },
    { id: "rooms", label: "Rooms", allowed: permissions.manageRooms },
    { id: "export", label: "Export", allowed: permissions.owner }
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
      <div className="alloy-page alloy-pane-page alloy-hub-settings-page">
        <PageTitle
          title={section === "ownership" ? "Transfer Ownership" : "Hub Settings"}
          description={
            section === "ownership"
              ? "Review the new owner before continuing."
              : `${community.name} · ${hubTypeLabel(community.template)}`
          }
        >
          {section === "ownership" && (
            <Link
              className="alloy-secondary alloy-hub-settings-back"
              to={alloyPath(`/alloy/communities/${communityId}/settings`)}
            >
              <ArrowLeft size={16} /> Back to Hub Settings
            </Link>
          )}
        </PageTitle>
        <div className="alloy-pane-body alloy-hub-settings-body">
          <ErrorNotice error={state.error || paging.error || ordering.error} />
          <div className="alloy-hub-settings">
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
                <Empty icon={LinkBreak} title="This Settings Page Is Unavailable" />
              ) : !active.allowed ? (
                <Empty icon={LockSimple} title="You Don’t Have Permission to Open These Settings">
                  <p>Your hub role controls which settings you can manage.</p>
                </Empty>
              ) : (
                <>
                  {section === "appearance" && (
                    <>
                      <h2>General</h2>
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
                  {section === "export" && <HubExport community={community} />}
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
                            <Plus size={16} />
                            Create a Room
                          </button>
                        </div>
                        <div className="alloy-hub-room-list">
                          {rooms.map((room, index) => (
                            <div className="alloy-hub-room-row" key={room.id}>
                              <Hash size={16} />
                              <strong>{room.subject}</strong>
                              <span>
                                {room.roomPermissions?.read || room.roomPermissions?.send
                                  ? "Selected Roles"
                                  : "Hub Default"}
                              </span>
                              <Link to={alloyPath(`/alloy/messages/${room.id}`)}>
                                Open Room
                                <ArrowUpRight size={16} />
                              </Link>
                              <RoomMenu
                                room={room}
                                first={index === 0}
                                last={index === rooms.length - 1 && !state.data?.next}
                                move={
                                  community.permissions?.owner && !ordering.pending
                                    ? direction =>
                                        void ordering.run(async () => {
                                          await alloyApi.moveRoom(community.id, room.id, direction);
                                          await done();
                                        })
                                    : undefined
                                }
                              />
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

/** Briefing header actions: quick task creation, project link, and Leave for non-owners.
 * Context Pack and Hub Settings now live permanently in the Unified Hub Header above. */
function HubBriefingActions({
  communityId,
  leaveLabel,
  pending,
  leave,
  projectId,
  projectOwner = false
}: {
  communityId: string;
  leaveLabel?: string;
  pending: boolean;
  leave: () => void;
  /** The Foundry project this Hub belongs to, when the member can see it. */
  projectId?: string;
  projectOwner?: boolean;
}) {
  const [more, setMore] = useState<HTMLButtonElement | null>(null);
  return (
    <div className="alloy-actions alloy-briefing-actions">
      {projectId && (
        <Link
          className="alloy-secondary"
          to={
            projectOwner
              ? `/manage/${encodeURIComponent(projectId)}`
              : `/projects/${encodeURIComponent(projectId)}`
          }
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Foundry Project (Opens in a New Tab)"
        >
          Foundry Project <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      )}
      <Link
        className="alloy-primary"
        to={alloyPath(`/alloy/communities/${communityId}?view=board&task=new&column=backlog`)}
      >
        <Plus size={15} aria-hidden="true" />
        New Task
      </Link>
      {leaveLabel && (
        <>
          <button
            type="button"
            className="alloy-icon"
            aria-label="More Hub Actions"
            aria-haspopup="menu"
            aria-expanded={!!more}
            onClick={event => setMore(more ? null : event.currentTarget)}
          >
            <DotsThree size={20} weight="bold" />
          </button>
          <ActionPopover
            anchor={more}
            title="More Hub Actions"
            menu
            align="end"
            close={() => setMore(null)}
          >
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={pending}
              onClick={() => {
                setMore(null);
                leave();
              }}
            >
              {leaveLabel}
            </button>
          </ActionPopover>
        </>
      )}
    </div>
  );
}

/** `move` is present only for the Hub owner, who alone sets the order Rooms appear in. */
function RoomMenu({
  room,
  first,
  last,
  move
}: {
  room: import("./api").Conversation;
  first: boolean;
  last: boolean;
  move?: (direction: "up" | "down") => void;
}) {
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
        {move && (
          <>
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={first}
              onClick={() => {
                setAnchor(null);
                move("up");
              }}
            >
              <ArrowUp size={18} />
              Move Up
            </button>
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={last}
              onClick={() => {
                setAnchor(null);
                move("down");
              }}
            >
              <ArrowDown size={18} />
              Move Down
            </button>
          </>
        )}
      </ActionPopover>
    </>
  );
}

function DeleteCommunity({ community }: { community: Community }) {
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
                await alloyApi.communityAction(community.id, "delete", {});
                // Access-revocation events can unmount this form before the request resolves.
                // Still leave the deleted hub, but do not redirect a user who already left it.
                const deletedPath = alloyPath(`/alloy/communities/${community.id}`);
                if (
                  window.location.pathname === deletedPath ||
                  window.location.pathname.startsWith(`${deletedPath}/`)
                )
                  navigate(alloyPath("/alloy/communities"), { replace: true });
                await global.refresh();
              });
            }}
          >
            <p>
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
    purpose: "",
    amityEnabled: false as boolean,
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
          const purpose = draft.value.purpose.trim();
          const result = await alloyApi.createRoom(community.id, {
            subject: draft.value.subject.trim(),
            ...(purpose ? { purpose } : {}),
            amityEnabled: !!community.permissions?.owner && draft.value.amityEnabled === true,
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
        <Field
          label="Room Purpose"
          hint="Shown under the room name at the top of the conversation."
        >
          <textarea
            name="purpose"
            rows={2}
            maxLength={ROOM_PURPOSE_MAX_LENGTH}
            value={draft.value.purpose}
            onChange={event =>
              draft.update(current => ({ ...current, purpose: event.target.value }))
            }
          />
        </Field>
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
          <label className="alloy-room-amity-setting alloy-toggle">
            <span>
              <strong>Allow Amity AI in This Room</strong>
              <small>Owner only.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={draft.value.amityEnabled === true}
              onChange={event =>
                draft.update(current => ({ ...current, amityEnabled: event.target.checked }))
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
          {action.pending ? "Creating…" : "Create Room"}
        </button>
      </footer>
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
    <div className="alloy-page alloy-pane-page alloy-hub-invite-page">
      <ErrorNotice error={state.error || action.error} retry={() => void state.refresh()} />
      {state.data && (
        <div className="alloy-hub-invite">
          <header>
            {/* The Hub's artwork, or its initials on a copper tile. */}
            <div
              className="alloy-hub-invite-artwork"
              aria-hidden={state.data.community.artworkMediaId ? undefined : true}
            >
              {state.data.community.artworkMediaId ? (
                <CommunityArtwork
                  mediaId={state.data.community.artworkMediaId}
                  name={state.data.community.name}
                />
              ) : (
                initials(state.data.community.name).toLocaleUpperCase()
              )}
            </div>
            <div>
              <span className="alloy-hub-type">
                {hubTypeLabel(state.data.community.template)}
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
                {Date.parse(state.data.invite.expiresAt) < Date.now()
                  ? "Invitation Expired"
                  : "Join Hub"}
              </button>
              <Link className="alloy-secondary" to={alloyPath("/alloy")}>
                Cancel
              </Link>
            </div>
            <p className="alloy-muted">After you join, you can open this Hub’s Rooms.</p>
          </section>
        </div>
      )}
    </div>
  );
}
