import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Hash,
  Plus,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import { alloyApi, type Community, type Member, type Person } from "./api";
import { useAction, useAlloy, useResource, humanDate } from "./state";
import {
  Avatar,
  CommunityArtwork,
  ConversationCard,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageTitle,
  Select,
} from "./ui";

type DraftValue = string | number | string[];
function useActivePage() {
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return active;
}
function useCommunityDraft<T extends Record<string, DraftValue>>(
  route: string,
  initial: T,
) {
  const person = usePerson()!;
  const key = `foundry:alloy:community-draft:${person.id}:${route}`;
  const [restored] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved === null) return { value: initial, error: "" };
      if (typeof saved !== "object" || Array.isArray(saved))
        throw new Error("Invalid draft");
      const restored = { ...initial };
      for (const [field, fallback] of Object.entries(initial)) {
        const candidate = saved[field];
        if (
          Array.isArray(fallback)
            ? Array.isArray(candidate) &&
              candidate.every((item) => typeof item === "string")
            : typeof candidate === typeof fallback &&
              (typeof candidate !== "number" || Number.isFinite(candidate))
        )
          (restored as Record<string, DraftValue>)[field] = candidate;
      }
      return { value: restored, error: "" };
    } catch {
      return {
        value: initial,
        error:
          "This browser could not restore your draft. Review the fields before continuing.",
      };
    }
  });
  const [error, setError] = useState(restored.error);
  const [value, setValue] = useState<T>(restored.value);
  const current = useRef(value);
  current.current = value;
  function update(next: SetStateAction<T>) {
    const updated = typeof next === "function" ? next(current.current) : next;
    current.current = updated;
    setValue(updated);
    try {
      localStorage.setItem(key, JSON.stringify(updated));
      setError("");
    } catch {
      setError(
        "This browser could not save your draft. Keep this page open until you finish.",
      );
    }
  }
  function clear() {
    try {
      if (localStorage.getItem(key) === JSON.stringify(current.current))
        localStorage.removeItem(key);
    } catch {
      setError(
        "Your changes were saved, but this browser could not clear the local draft.",
      );
    }
  }
  return { value, update, clear, error };
}

export function Communities() {
  const { home, loading } = useAlloy();
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle eyebrow="COMMUNITIES" title="A place for your people.">
        <Link className="alloy-primary" to="/alloy/communities/new">
          <Plus size={18} /> Create community
        </Link>
      </PageTitle>
      <p className="alloy-lede">
        Keep the conversation and the work together, with room for everyone
        involved.
      </p>
      {home?.communities.length ? (
        <div className="alloy-card-grid">
          {home.communities.map((community) => (
            <Link
              key={community.id}
              className="alloy-panel alloy-community-card"
              to={`/alloy/communities/${community.id}`}
            >
              {community.artworkMediaId ? (
                <CommunityArtwork
                  mediaId={community.artworkMediaId}
                  name={community.name}
                />
              ) : (
                <UsersThree size={32} weight="light" />
              )}
              <h2>{community.name}</h2>
              <p>
                {community.description ||
                  "Open the community to see its rooms and members."}
              </p>
              <span>
                {community.visibility} <ArrowUpRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <Empty title="Your next community starts here">
          <p>
            Choose a template or start with a blank community. You can shape its
            rooms and roles as you go.
          </p>
          <Link className="alloy-secondary" to="/alloy/communities/new">
            Create your first community
          </Link>
        </Empty>
      )}
    </div>
  );
}

export function CommunitySetup() {
  const person = usePerson()!;
  return (
    <div className="alloy-page alloy-community-create">
      <PageTitle title="Create a community" />
      <p className="alloy-lede">
        Bring your team, conversations, and shared work into one place.
      </p>
      <CommunityForm key={`${person.id}:new`} />
    </div>
  );
}

const membershipLabels: Record<Community["visibility"], string> = {
  private: "Private, invitation only",
  restricted: "Membership requests need approval",
  public: "Open to signed-in Foundry members",
};
const communityNameLimit = 100;
const communityDescriptionLimit = 4000;
const permissionLabels: Record<string, string> = {
  read: "Read rooms",
  send: "Send messages",
  call: "Calls (unavailable)",
  manageRooms: "Manage rooms",
  manageMembers: "Manage members",
  manageInvites: "Manage invitations",
  manageMessages: "Moderate messages",
};

function CommunityForm({
  community,
  done,
}: {
  community?: Community;
  done?: () => Promise<void>;
}) {
  const { home, loading, error: homeError, refresh } = useAlloy(),
    { services } = useApp(),
    navigate = useNavigate();
  const draft = useCommunityDraft(
    community ? `${community.id}/settings/appearance` : "new",
    {
      name: community?.name || "",
      description: community?.description || "",
      visibility: community?.visibility || "private",
      template: "community",
      artworkMediaId: community?.artworkMediaId || "",
      artworkName: "",
      clientId: crypto.randomUUID(),
    },
  );
  const {
    name,
    description,
    visibility,
    template,
    artworkMediaId,
    artworkName,
  } = draft.value;
  const action = useAction(),
    upload = useAction();
  const active = useActivePage();
  const fileInput = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File>();
  const [nameError, setNameError] = useState(""),
    [descriptionError, setDescriptionError] = useState(""),
    [saved, setSaved] = useState(false),
    [createdId, setCreatedId] = useState("");
  const update = (field: keyof typeof draft.value, value: string) => {
    setSaved(false);
    draft.update((current) => ({ ...current, [field]: value }));
  };
  async function uploadArtwork(file: File) {
    setSelectedFile(file);
    await upload.run(async () => {
      if (!file.size || file.size > 10 * 1024 * 1024)
        throw new Error("Choose a non-empty image up to 10 MB.");
      if (
        !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
          file.type,
        )
      )
        throw new Error("Choose a PNG, JPEG, WebP, or GIF image.");
      const media = await services.media.upload(file);
      if (!active.current) return;
      draft.update((current) => ({
        ...current,
        artworkMediaId: media.id,
        artworkName: media.name,
      }));
      setSelectedFile(undefined);
      setSaved(false);
      if (fileInput.current) fileInput.current.value = "";
    });
  }
  const selectedTemplate = home?.templates?.find(
    (item) => item.id === template,
  );
  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalidName = !name.trim()
      ? "Enter a community name."
      : name.trim().length > communityNameLimit
        ? `Use ${communityNameLimit} characters or fewer for the community name.`
        : "";
    const invalidDescription =
      description.length > communityDescriptionLimit
        ? `Use ${communityDescriptionLimit} characters or fewer for the description.`
        : "";
    setNameError(invalidName);
    setDescriptionError(invalidDescription);
    if (invalidName || invalidDescription) return;
    draft.update(draft.value);
    await action.run(async () => {
      if (!community && !createdId && !selectedTemplate)
        throw new Error("Choose a starting structure for your community.");
      if (!Object.hasOwn(membershipLabels, visibility))
        throw new Error("Choose who can join your community.");
      const result = createdId
        ? { id: createdId }
        : await alloyApi.saveCommunity(
            {
              name: name.trim(),
              description,
              visibility,
              accent: "#FFBF00",
              artworkMediaId: artworkMediaId || undefined,
              ...(community
                ? {}
                : { template, clientId: draft.value.clientId }),
            },
            community?.id,
          );
      if (!community && active.current) setCreatedId(result.id);
      await refresh();
      if (!active.current) return;
      if (community) {
        draft.clear();
        setSaved(true);
        await done?.();
      } else {
        const created = await alloyApi.community(result.id);
        if (!active.current) return;
        const initialRoom =
          created.rooms.find(
            (room) => room.subject === selectedTemplate?.rooms[0],
          ) || created.rooms[0];
        draft.clear();
        navigate(
          initialRoom
            ? `/alloy/messages/${initialRoom.id}`
            : `/alloy/communities/${result.id}?view=rooms`,
          { replace: true },
        );
      }
    });
  }
  return (
    <div className="alloy-community-setup">
      <form
        className="alloy-stack alloy-community-form"
        onSubmit={submit}
        aria-label={community ? "Community appearance" : "Create community"}
      >
        <ErrorNotice error={action.error || draft.error} />
        {!community && homeError && <ErrorNotice error={homeError} />}
        {!community && !home?.templates?.length && homeError && (
          <button
            type="button"
            className="alloy-secondary"
            onClick={() => void refresh()}
          >
            Retry starting structures
          </button>
        )}
        {createdId && (
          <p role="status" className="alloy-form-feedback">
            Your community was created. Continue to open it.
          </p>
        )}
        {saved && (
          <p role="status" className="alloy-form-feedback">
            Community changes saved.
          </p>
        )}
        <fieldset
          className="alloy-stack"
          disabled={action.pending || upload.pending || !!createdId}
        >
          <div
            className={community ? "alloy-stack" : "alloy-community-section"}
          >
            {!community && <h2>Community details</h2>}
            <Field
              label="Name"
              hint={`${name.length}/${communityNameLimit} characters`}
            >
              <input
                required
                maxLength={communityNameLimit}
                value={name}
                onChange={(event) => {
                  update("name", event.target.value);
                  if (
                    event.target.value.trim() &&
                    event.target.value.trim().length <= communityNameLimit
                  )
                    setNameError("");
                }}
                aria-invalid={!!nameError}
                aria-describedby={
                  nameError ? "community-name-error" : undefined
                }
              />
            </Field>
            {nameError && (
              <p
                id="community-name-error"
                role="alert"
                className="alloy-error-text"
              >
                {nameError}
              </p>
            )}
            <Field
              label={
                community
                  ? "What brings you together?"
                  : "What’s this community for?"
              }
              hint={`Optional · ${description.length}/${communityDescriptionLimit} characters`}
            >
              <textarea
                rows={community ? 4 : 3}
                maxLength={communityDescriptionLimit}
                value={description}
                aria-invalid={!!descriptionError}
                aria-describedby={
                  descriptionError ? "community-description-error" : undefined
                }
                onChange={(event) => {
                  update("description", event.target.value);
                  if (event.target.value.length <= communityDescriptionLimit)
                    setDescriptionError("");
                }}
              />
            </Field>
            {descriptionError && (
              <p
                id="community-description-error"
                role="alert"
                className="alloy-error-text"
              >
                {descriptionError}
              </p>
            )}
          </div>
          {!community && (
            <fieldset className="alloy-community-section">
              <legend>Starting structure</legend>
              {loading && !home?.templates?.length && (
                <p role="status">Loading starting structures…</p>
              )}
              <div className="alloy-template-options">
                {(home?.templates || []).map((item) => (
                  <label
                    className="alloy-template-card"
                    data-selected={template === item.id}
                    key={item.id}
                  >
                    <input
                      type="radio"
                      name="community-template"
                      value={item.id}
                      checked={template === item.id}
                      onChange={() => update("template", item.id)}
                      required
                    />
                    <span>
                      <strong>{item.name}</strong>
                      {item.description && (
                        <span className="alloy-template-description">
                          {item.description}
                        </span>
                      )}
                      <span className="alloy-template-channels">
                        {item.rooms.length
                          ? item.rooms.map((room) => `#${room}`).join(" · ")
                          : "Start without channels"}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {community ? (
            <Field label="Membership">
              <Select
                value={visibility}
                onChange={(event) => update("visibility", event.target.value)}
              >
                {Object.entries(membershipLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <fieldset className="alloy-community-section">
              <legend>Membership</legend>
              <div className="alloy-membership-options">
                {Object.entries(membershipLabels).map(([value, label]) => (
                  <label
                    className="alloy-membership-option"
                    data-selected={visibility === value}
                    key={value}
                  >
                    <input
                      type="radio"
                      name="community-membership"
                      value={value}
                      checked={visibility === value}
                      onChange={() => update("visibility", value)}
                      required
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {community ? (
            <Field label="Community artwork">
              <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadArtwork(file);
                }}
              />
            </Field>
          ) : (
            <fieldset className="alloy-community-section">
              <legend>Community artwork</legend>
              <div className="alloy-artwork-control">
                <input
                  ref={fileInput}
                  hidden
                  type="file"
                  aria-label="Community image"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadArtwork(file);
                  }}
                />
                {artworkMediaId && (
                  <div className="alloy-artwork-preview">
                    <CommunityArtwork
                      mediaId={artworkMediaId}
                      name={name.trim() || "Your community"}
                    />
                  </div>
                )}
                <p className="alloy-artwork-file">
                  {selectedFile?.name ||
                    artworkName ||
                    (artworkMediaId
                      ? "Community image uploaded"
                      : "PNG, JPEG, WebP, or GIF. Up to 10 MB.")}
                </p>
                <div className="alloy-actions">
                  <button
                    type="button"
                    className="alloy-secondary"
                    onClick={() => fileInput.current?.click()}
                  >
                    {artworkMediaId || selectedFile
                      ? "Replace image"
                      : "Upload image"}
                  </button>
                  {(artworkMediaId || selectedFile) && (
                    <button
                      type="button"
                      onClick={() => {
                        draft.update((current) => ({
                          ...current,
                          artworkMediaId: "",
                          artworkName: "",
                        }));
                        setSelectedFile(undefined);
                        upload.clearError();
                        if (fileInput.current) fileInput.current.value = "";
                      }}
                    >
                      Remove image
                    </button>
                  )}
                </div>
              </div>
            </fieldset>
          )}
          {community && artworkName && (
            <p className="alloy-muted">{artworkName} uploaded</p>
          )}
        </fieldset>
        <ErrorNotice error={upload.error} />
        {upload.error && selectedFile && (
          <button
            type="button"
            className="alloy-secondary"
            disabled={action.pending || upload.pending}
            onClick={() => void uploadArtwork(selectedFile)}
          >
            Retry image upload
          </button>
        )}
        {upload.pending && <p role="status">Uploading image…</p>}
        <div className="alloy-actions">
          <button
            className="alloy-primary"
            disabled={
              action.pending ||
              upload.pending ||
              (!community &&
                !createdId &&
                (!selectedTemplate || !!selectedFile))
            }
          >
            {action.pending
              ? community
                ? "Saving…"
                : createdId
                  ? "Opening community…"
                  : "Creating community…"
              : community
                ? "Save changes"
                : createdId
                  ? "Continue to community"
                  : "Create community"}
          </button>
          <Link
            to={
              community
                ? `/alloy/communities/${community.id}`
                : "/alloy/communities"
            }
          >
            {community ? "Back to community" : "Cancel"}
          </Link>
        </div>
      </form>
      <aside
        className="alloy-panel alloy-community-preview"
        aria-label="Community preview"
      >
        <div className="alloy-community-preview-banner">
          {artworkMediaId ? (
            <CommunityArtwork
              mediaId={artworkMediaId}
              name={name || "Your community"}
            />
          ) : (
            <span className="alloy-community-preview-initial" aria-hidden="true">
              {Array.from(name.trim() || "C")[0].toLocaleUpperCase()}
            </span>
          )}
        </div>
        <div className="alloy-community-preview-copy">
          <p className="alloy-eyebrow">Preview</p>
          <h2>{name.trim() || "Your community"}</h2>
          <p>{description || "Your community description will appear here."}</p>
          <p className="alloy-muted">
            {membershipLabels[visibility as Community["visibility"]]}
          </p>
          {!community && selectedTemplate && (
            <>
              <h3>Starting channels</h3>
              {selectedTemplate.rooms.length ? (
                <ul className="alloy-community-preview-channels">
                  {selectedTemplate.rooms.map((room) => (
                    <li key={room}>
                      <Hash size={16} aria-hidden="true" />
                      {room}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="alloy-muted">
                  No channels yet. Add them after creating your community.
                </p>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

export function CommunityScreen() {
  const { communityId = "" } = useParams(),
    [query] = useSearchParams(),
    navigate = useNavigate(),
    person = usePerson()!,
    global = useAlloy();
  const state = useResource(
    (signal) => alloyApi.community(communityId, signal),
    communityId,
    15000,
  );
  const action = useAction(async () => {
    await state.refresh();
    await global.refresh();
  });
  if (state.loading) return <Loading />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/communities">Back to communities</Link>
      </div>
    );
  const {
    community,
    rooms,
    permissions,
    joined,
    requested,
    artifacts = [],
  } = state.data;
  const view = query.get("view") || "overview";
  const isOverview = !["conversations", "work", "rooms"].includes(view);
  return (
    <div className="alloy-page">
      <ErrorNotice error={state.error || action.error} />
      {!joined && (
        <section className="alloy-stack">
          <p>{community.description}</p>
          <button
            className="alloy-primary"
            disabled={action.pending || !!requested}
            onClick={() =>
              void action.run(() =>
                alloyApi.communityAction(communityId, "join"),
              )
            }
          >
            {requested
              ? "Membership requested"
              : community.visibility === "restricted"
                ? "Request to join"
                : "Join community"}
          </button>
        </section>
      )}
      {isOverview && (
        <section className="alloy-section alloy-stack">
          <h2>Community overview</h2>
          {joined && community.description && <p>{community.description}</p>}
          <p className="alloy-muted">
            {membershipLabels[community.visibility]}
          </p>
          {joined && (
            <div className="alloy-actions">
              <Link to={`/alloy/communities/${communityId}/settings/members`}>
                <UsersThree size={18} /> Members
              </Link>
              {person.id !== community.ownerId && (
                <button
                  disabled={action.pending}
                  onClick={() =>
                    void action.run(async () => {
                      await alloyApi.communityAction(communityId, "leave");
                      navigate("/alloy/communities");
                    })
                  }
                >
                  Leave community
                </button>
              )}
            </div>
          )}
        </section>
      )}
      {(isOverview || view === "conversations" || view === "rooms") && (
        <section className="alloy-section">
          <div className="alloy-section-title">
            <h2>{view === "conversations" ? "Conversations" : "Rooms"}</h2>
            {permissions.manageRooms && (
              <Link to={`/alloy/communities/${communityId}/settings/rooms`}>
                <Plus size={17} /> Create room
              </Link>
            )}
          </div>
          {view === "rooms" && (
            <p className="alloy-muted">
              Rooms keep this community’s messages and shared work together.
            </p>
          )}
          {rooms.length ? (
            <div className="alloy-card-grid">
              {rooms.map((room) => (
                <ConversationCard conversation={room} key={room.id} />
              ))}
            </div>
          ) : (
            <Empty
              title={
                joined
                  ? permissions.manageRooms
                    ? "There’s room to begin"
                    : "No rooms are available to you"
                  : "Join to open this community’s rooms"
              }
            >
              {permissions.manageRooms && (
                <Link
                  className="alloy-secondary"
                  to={`/alloy/communities/${communityId}/settings/rooms`}
                >
                  Create a room
                </Link>
              )}
            </Empty>
          )}
        </section>
      )}
      {(isOverview || view === "work") && (
        <section className="alloy-section">
          <div className="alloy-section-title">
            <h2>Shared work</h2>
          </div>
          {artifacts.length ? (
            <div className="alloy-card-grid">
              {artifacts.map((artifact) => (
                <Link
                  className="alloy-panel"
                  key={artifact.id}
                  to={`/alloy/messages/${artifact.conversationId}?artifact=${artifact.id}`}
                >
                  <h3>{artifact.title}</h3>
                  <p>
                    {artifact.kind} · Version {artifact.latestVersion}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <Empty
              title={
                joined
                  ? "No shared work here yet"
                  : "Join to see this community’s shared work"
              }
            >
              <p>
                {joined
                  ? "Work shared in rooms you can access will appear here."
                  : "Shared work is available to members with room access."}
              </p>
            </Empty>
          )}
        </section>
      )}
    </div>
  );
}

export function CommunitySettings() {
  const { communityId = "", section = "appearance" } = useParams(),
    person = usePerson()!,
    global = useAlloy();
  const state = useResource(
    (signal) => alloyApi.community(communityId, signal),
    communityId,
    15000,
  );
  const done = async () => {
    await state.refresh();
    await global.refresh();
  };
  if (state.loading) return <Loading />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/communities">Back to communities</Link>
      </div>
    );
  const { community, members, profiles, permissions, invites, rooms, joined } =
    state.data;
  const sections = [
    { id: "appearance", label: "Appearance", allowed: permissions.owner },
    { id: "members", label: "Members", allowed: joined },
    { id: "roles", label: "Roles", allowed: permissions.owner },
    {
      id: "invitations",
      label: "Invitations",
      allowed: permissions.manageInvites,
    },
    { id: "rooms", label: "Rooms", allowed: permissions.manageRooms },
  ];
  const active = sections.find((item) => item.id === section);
  return (
    <div className="alloy-page">
      <Link className="alloy-back" to={`/alloy/communities/${communityId}`}>
        <ArrowLeft size={17} /> Back to community
      </Link>
      <PageTitle
        eyebrow="COMMUNITY SETTINGS"
        title={active?.label || "Page unavailable"}
      />
      <ErrorNotice error={state.error} />
      <div className="alloy-settings-layout">
        <nav
          className="alloy-settings-navigation"
          aria-label="Community settings"
        >
          {sections
            .filter((item) => item.allowed)
            .map((item) => (
              <Link
                key={item.id}
                className={item.id === section ? "active" : undefined}
                aria-current={item.id === section ? "page" : undefined}
                to={`/alloy/communities/${communityId}/settings${item.id === "appearance" ? "" : `/${item.id}`}`}
              >
                {item.label}
              </Link>
            ))}
        </nav>
        <div
          className="alloy-settings-content"
          key={`${person.id}:${communityId}:${section}`}
        >
          {!active ? (
            <Empty title="This settings page is unavailable" />
          ) : !active.allowed ? (
            <Empty title="You don’t have permission to open these settings">
              <p>Your community role controls which settings you can manage.</p>
            </Empty>
          ) : (
            <>
              {section === "appearance" && (
                <>
                  <CommunityForm community={community} done={done} />
                  <DeleteCommunity community={community} />
                </>
              )}
              {section === "members" && (
                <MembersPanel
                  community={community}
                  members={members}
                  profiles={profiles}
                  canManage={permissions.manageMembers}
                  done={done}
                />
              )}
              {section === "roles" && (
                <RolesPanel community={community} done={done} />
              )}
              {section === "invitations" && (
                <Invitations
                  community={community}
                  invites={invites}
                  done={done}
                />
              )}
              {section === "rooms" && (
                <>
                  <RoomEditor community={community} done={done} />
                  <section className="alloy-section">
                    <h2>Existing rooms</h2>
                    <div className="alloy-card-grid">
                      {rooms.map((room) => (
                        <ConversationCard key={room.id} conversation={room} />
                      ))}
                    </div>
                  </section>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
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
        Delete community
      </button>
      {open && (
        <Modal
          title="Delete community"
          close={() => {
            if (!action.pending) setOpen(false);
          }}
        >
          <form
            className="alloy-stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (confirmName !== community.name) return;
              void action.run(async () => {
                await alloyApi.communityAction(community.id, "delete");
                if (active.current)
                  navigate("/alloy/communities", { replace: true });
                await global.refresh();
              });
            }}
          >
            <p>
              This removes the community and access to its rooms. Type{" "}
              <strong>{community.name}</strong> to confirm.
            </p>
            <Field label="Community name">
              <input
                value={confirmName}
                disabled={action.pending}
                onChange={(event) => setConfirmName(event.target.value)}
              />
            </Field>
            <ErrorNotice error={action.error} />
            <button
              className="alloy-danger"
              disabled={confirmName !== community.name || action.pending}
            >
              Delete community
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
}: {
  community: Community;
  done: () => Promise<void>;
}) {
  const draft = useCommunityDraft(`${community.id}/settings/rooms`, {
    subject: "",
    read: [] as string[],
    send: [] as string[],
  });
  const action = useAction(),
    navigate = useNavigate();
  const active = useActivePage();
  const [nameError, setNameError] = useState("");
  return (
    <form
      className="alloy-stack"
      aria-label="Create room"
      onSubmit={(event) => {
        event.preventDefault();
        if (!draft.value.subject.trim()) {
          setNameError("Enter a room name.");
          return;
        }
        setNameError("");
        void action.run(async () => {
          const result = await alloyApi.createRoom(community.id, {
            subject: draft.value.subject.trim(),
            permissions: Object.fromEntries(
              (["read", "send"] as const)
                .map((permission) => [permission, draft.value[permission]])
                .filter(([, ids]) => ids.length),
            ),
          });
          draft.clear();
          if (active.current) {
            navigate(`/alloy/messages/${result.id}`);
            await done();
          }
        });
      }}
    >
      <h2>Create a room</h2>
      <ErrorNotice error={action.error || draft.error} />
      <fieldset className="alloy-stack" disabled={action.pending}>
        <Field label="Room name">
          <input
            required
            maxLength={100}
            value={draft.value.subject}
            aria-invalid={!!nameError}
            aria-describedby={nameError ? "room-name-error" : undefined}
            onChange={(event) =>
              draft.update((current) => ({
                ...current,
                subject: event.target.value,
              }))
            }
          />
        </Field>
        {nameError && (
          <p className="alloy-error-text" id="room-name-error" role="alert">
            {nameError}
          </p>
        )}
        <p className="alloy-muted">
          Members still need the matching community permission. Select roles
          below to further limit this room; leaving a list empty adds no
          room-specific restriction.
        </p>
        {(["read", "send"] as const).map((permission) => (
          <fieldset key={permission}>
            <legend>
              {permission === "read"
                ? "Who can read?"
                : "Who can send messages?"}
            </legend>
            {community.roles.map((role) => (
              <label className="alloy-check" key={role.id}>
                <input
                  type="checkbox"
                  checked={draft.value[permission].includes(role.id)}
                  onChange={(event) =>
                    draft.update((current) => ({
                      ...current,
                      [permission]: event.target.checked
                        ? [...current[permission], role.id]
                        : current[permission].filter((id) => id !== role.id),
                    }))
                  }
                />
                {role.name}
              </label>
            ))}
          </fieldset>
        ))}
        <button className="alloy-primary" disabled={action.pending}>
          {action.pending ? "Creating…" : "Create room"}
        </button>
      </fieldset>
    </form>
  );
}

function Invitations({
  community,
  invites,
  done,
}: {
  community: Community;
  invites: Awaited<ReturnType<typeof alloyApi.community>>["invites"];
  done: () => Promise<void>;
}) {
  const action = useAction(done);
  return (
    <div className="alloy-stack">
      <InviteCreator community={community} done={done} />
      <section className="alloy-section alloy-stack">
        <h2>Existing invitations</h2>
        <ErrorNotice error={action.error} />
        {invites.length ? (
          invites.map((invite) => (
            <div className="alloy-list-row" key={invite.id}>
              <div>
                <strong>Invitation</strong>
                <p>Expires {humanDate(invite.expiresAt)}</p>
              </div>
              <button
                className="alloy-secondary"
                disabled={action.pending || !!invite.revokedAt}
                onClick={() =>
                  void action.run(() =>
                    alloyApi.revokeInvite(community.id, invite.id),
                  )
                }
              >
                {invite.revokedAt ? "Revoked" : "Revoke"}
              </button>
            </div>
          ))
        ) : (
          <p className="alloy-muted">No invitations have been created.</p>
        )}
      </section>
    </div>
  );
}

function InviteCreator({
  community,
  done,
}: {
  community: Community;
  done: () => Promise<void>;
}) {
  const draft = useCommunityDraft(`${community.id}/settings/invitations`, {
    hours: 24,
    uses: 1,
    roles: community.roles.some((role) => role.id === "member")
      ? ["member"]
      : ([] as string[]),
  });
  const { hours, uses, roles } = draft.value;
  const [url, setUrl] = useState(""),
    [copied, setCopied] = useState(false);
  const action = useAction();
  const active = useActivePage();
  return (
    <form
      className="alloy-stack"
      aria-label="Create invitation"
      onSubmit={(event) => {
        event.preventDefault();
        if (url) return;
        void action.run(async () => {
          const result = await alloyApi.invite(community.id, {
            expiresInHours: hours,
            maxUses: uses,
            roleIds: roles,
          });
          if (active.current)
            setUrl(
              `${window.location.origin}/alloy/invites/${encodeURIComponent(result.token)}`,
            );
          draft.clear();
          if (active.current) await done();
        });
      }}
    >
      <h2>Create an invitation</h2>
      <ErrorNotice error={action.error || draft.error} />
      {url ? (
        <>
          <Field label="Invitation link">
            <input
              readOnly
              value={url}
              onFocus={(event) => event.target.select()}
            />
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
              {copied ? "Copied" : "Copy invitation"}
            </button>
            <button
              type="button"
              onClick={() => {
                setUrl("");
                setCopied(false);
              }}
            >
              Create another invitation
            </button>
          </div>
          <p className="alloy-muted">
            The link expires in {hours} hours and can be used {uses}{" "}
            {uses === 1 ? "time" : "times"}. Anyone you share it with can accept
            it.
          </p>
        </>
      ) : (
        <fieldset className="alloy-stack" disabled={action.pending}>
          <div className="alloy-form-row">
            <Field label="Expires after">
              <Select
                value={String(hours)}
                onChange={(event) =>
                  draft.update((current) => ({
                    ...current,
                    hours: Number(event.target.value),
                  }))
                }
              >
                <option value={1}>1 hour</option>
                <option value={24}>24 hours</option>
                <option value={168}>7 days</option>
              </Select>
            </Field>
            <Field label="Maximum uses">
              <input
                type="number"
                min={1}
                max={100}
                required
                value={uses}
                onChange={(event) =>
                  draft.update((current) => ({
                    ...current,
                    uses: Number(event.target.value),
                  }))
                }
              />
            </Field>
          </div>
          <fieldset>
            <legend>Roles on joining</legend>
            <p className="alloy-muted">
              People accepting this link receive the selected roles and their
              permissions.
            </p>
            {community.roles.map((role) => (
              <label key={role.id} className="alloy-check">
                <input
                  type="checkbox"
                  checked={roles.includes(role.id)}
                  onChange={(event) =>
                    draft.update((current) => ({
                      ...current,
                      roles: event.target.checked
                        ? [...current.roles, role.id]
                        : current.roles.filter((id) => id !== role.id),
                    }))
                  }
                />
                <span>
                  {role.name}
                  <small>
                    {role.permissions
                      .map(
                        (permission) =>
                          permissionLabels[permission] || permission,
                      )
                      .join(", ") || "No permissions"}
                  </small>
                </span>
              </label>
            ))}
          </fieldset>
          <button className="alloy-primary" disabled={action.pending}>
            {action.pending ? "Creating…" : "Create invitation"}
          </button>
        </fieldset>
      )}
    </form>
  );
}

function MembersPanel({
  community,
  members,
  profiles,
  canManage,
  done,
}: {
  community: Community;
  members: Member[];
  profiles: Person[];
  canManage: boolean;
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    action = useAction(done),
    [transfer, setTransfer] = useState("");
  return (
    <section aria-label="Community members">
      <ErrorNotice error={action.error} />
      <div className="alloy-stack">
        {members
          .filter((m) => m.state !== "removed")
          .map((member) => {
            const profile = profiles.find((p) => p.id === member.profileId);
            return (
              <div className="alloy-member" key={member.profileId}>
                <div className="alloy-list-row">
                  <div className="alloy-person">
                    <Avatar person={profile} />
                    <div>
                      <strong>{profile?.name || "Community member"}</strong>
                      <p>
                        {member.profileId === community.ownerId
                          ? "Owner"
                          : member.state === "requested"
                            ? "Requested membership"
                            : member.roleIds
                                .map(
                                  (id) =>
                                    community.roles.find((r) => r.id === id)
                                      ?.name,
                                )
                                .filter(Boolean)
                                .join(", ") || "Member"}
                      </p>
                    </div>
                  </div>
                  {canManage &&
                    member.profileId !== community.ownerId &&
                    member.profileId !== person.id && (
                      <button
                        aria-label={`Remove ${profile?.name || "member"}`}
                        className="alloy-icon"
                        disabled={action.pending}
                        onClick={() =>
                          void action.run(() =>
                            alloyApi.communityAction(
                              community.id,
                              "remove-member",
                              { profileId: member.profileId },
                            ),
                          )
                        }
                      >
                        <X size={19} />
                      </button>
                    )}
                </div>
                {canManage && member.state === "requested" && (
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.communityAction(
                          community.id,
                          "approve-member",
                          { profileId: member.profileId },
                        ),
                      )
                    }
                  >
                    Approve membership
                  </button>
                )}
                {person.id === community.ownerId &&
                  member.state === "active" &&
                  member.profileId !== community.ownerId && (
                    <div className="alloy-role-options">
                      {community.roles.map((role) => (
                        <label className="alloy-check" key={role.id}>
                          <input
                            type="checkbox"
                            disabled={action.pending}
                            checked={member.roleIds.includes(role.id)}
                            onChange={(e) =>
                              void action.run(() =>
                                alloyApi.communityAction(
                                  community.id,
                                  "set-roles",
                                  {
                                    profileId: member.profileId,
                                    roleIds: e.target.checked
                                      ? [...member.roleIds, role.id]
                                      : member.roleIds.filter(
                                          (id) => id !== role.id,
                                        ),
                                  },
                                ),
                              )
                            }
                          />
                          {role.name}
                        </label>
                      ))}
                    </div>
                  )}
                {person.id === community.ownerId &&
                  member.state === "active" &&
                  member.profileId !== person.id && (
                    <button
                      disabled={action.pending}
                      onClick={() => setTransfer(member.profileId)}
                    >
                      Transfer ownership to {profile?.name || "this member"}
                    </button>
                  )}
              </div>
            );
          })}
        {transfer && (
          <div className="alloy-confirm">
            <p>
              Transfer ownership to{" "}
              {profiles.find((p) => p.id === transfer)?.name || "this member"}?
              They will control the community, roles, and deletion.
            </p>
            <div className="alloy-actions">
              <button
                className="alloy-primary"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    await alloyApi.communityAction(community.id, "transfer", {
                      profileId: transfer,
                    });
                    setTransfer("");
                  })
                }
              >
                Transfer ownership
              </button>
              <button onClick={() => setTransfer("")}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
function RolesPanel({
  community,
  done,
}: {
  community: Community;
  done: () => Promise<void>;
}) {
  const draft = useCommunityDraft(`${community.id}/settings/roles`, {
    id: "",
    name: "",
    permissions: ["read", "send"],
  });
  const { value: editing, update: setEditing } = draft;
  const active = useActivePage();
  const action = useAction(async () => {
    if (active.current) await done();
  });
  return (
    <section aria-label="Community roles">
      <div className="alloy-stack">
        <div className="alloy-actions">
          {community.roles.map((role) => (
            <button
              className="alloy-secondary"
              key={role.id}
              disabled={action.pending}
              onClick={() => setEditing({ ...role })}
            >
              {role.name}
            </button>
          ))}
          <button
            disabled={action.pending}
            onClick={() =>
              setEditing({ id: "", name: "", permissions: ["read", "send"] })
            }
          >
            <Plus size={16} /> New role
          </button>
        </div>
        <form
          className="alloy-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(async () => {
              await alloyApi.saveRole(community.id, {
                ...editing,
                id: editing.id || undefined,
              });
              draft.clear();
              if (active.current) {
                setEditing({ id: "", name: "", permissions: ["read", "send"] });
                draft.clear();
              }
            });
          }}
        >
          <ErrorNotice error={action.error || draft.error} />
          <Field label="Role name">
            <input
              required
              disabled={action.pending}
              maxLength={60}
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          </Field>
          <fieldset>
            <legend>Permissions</legend>
            {[
              { id: "read", label: "Read rooms" },
              { id: "send", label: "Send messages" },
              { id: "manageRooms", label: "Manage rooms" },
              { id: "manageMembers", label: "Manage members" },
              { id: "manageInvites", label: "Manage invitations" },
              { id: "manageMessages", label: "Moderate messages" },
            ].map((p) => (
              <label className="alloy-check" key={p.id}>
                <input
                  type="checkbox"
                  disabled={action.pending}
                  checked={editing.permissions.includes(p.id)}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      permissions: e.target.checked
                        ? [...editing.permissions, p.id]
                        : editing.permissions.filter((id) => id !== p.id),
                    })
                  }
                />
                {p.label}
              </label>
            ))}
          </fieldset>
          <button className="alloy-primary" disabled={action.pending}>
            {editing.id ? "Update role" : "Create role"}
          </button>
        </form>
      </div>
    </section>
  );
}
export function InviteScreen() {
  const { inviteId = "" } = useParams(),
    navigate = useNavigate(),
    global = useAlloy();
  const state = useResource(() => alloyApi.inviteInfo(inviteId), inviteId),
    action = useAction();
  if (state.loading) return <Loading label="Opening invitation…" />;
  return (
    <div className="alloy-page alloy-narrow">
      <ErrorNotice
        error={state.error || action.error}
        retry={() => void state.refresh()}
      />
      {state.data && (
        <div className="alloy-panel alloy-stack">
          <span className="alloy-eyebrow">YOU’RE INVITED</span>
          <h1>{state.data.community.name}</h1>
          <p>{state.data.community.description}</p>
          <p className="alloy-muted">
            Expires {humanDate(state.data.invite.expiresAt)}
          </p>
          <button
            className="alloy-primary"
            disabled={
              action.pending ||
              Date.parse(state.data.invite.expiresAt) < Date.now()
            }
            onClick={() =>
              void action.run(async () => {
                const result = await alloyApi.acceptInvite(inviteId);
                await global.refresh();
                navigate(
                  `/alloy/communities/${result.communityId || state.data!.community.id}`,
                );
              })
            }
          >
            {Date.parse(state.data.invite.expiresAt) < Date.now()
              ? "Invitation expired"
              : action.pending
                ? "Joining…"
                : "Accept invitation"}
          </button>
          <Link to="/alloy">Back to your space</Link>
        </div>
      )}
    </div>
  );
}
