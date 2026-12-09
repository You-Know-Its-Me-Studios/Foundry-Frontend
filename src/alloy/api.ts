import type { Profile } from "../domain/models";
import { request } from "../services/api";
import type { ContributionReceipt } from "../services/receipts";

export type IterationReceiptStatus =
  | { available: false; reason: string }
  | {
      available: true;
      projectName: string;
      viewer: "owner" | "contributor" | "member";
      canAccept: boolean;
      /** Why the owner cannot accept this Iteration, when they cannot. */
      reason?: string;
      /** The Portfolio Use term the parties agreed to, as written. */
      portfolioUse: string;
      receipt?: ContributionReceipt;
    };

export type AlloyPreferences = {
  revision: number;
  appearance: {
    textSize: "small" | "standard" | "large";
    density: "comfortable" | "compact";
  };
  notifications: {
    messages: boolean;
    mentions: boolean;
    communities: Record<string, "all" | "mentions" | "off">;
  };
};
export type PreferencePatch = {
  appearance?: Partial<AlloyPreferences["appearance"]>;
  notifications?: Partial<Omit<AlloyPreferences["notifications"], "communities">> & {
    communities?: Record<string, "all" | "mentions" | "off" | null>;
  };
};

export type Person = {
  id: string;
  slug?: string;
  name: string;
  handle?: string;
  avatar?: string;
  avatarMediaId?: string;
  role?: string;
  status?: string;
  service?: "amity" | "github";
  kind?: "user" | "bot";
  demo?: boolean;
};
export type Member = {
  profileId: string;
  roleIds: string[];
  state: "active" | "requested" | "removed";
  joinedAt: string;
};
export type Role = { id: string; name: string; permissions: string[]; builtin?: "owner" };
export const assignableRole = (role: Role) => role.id !== "owner" && role.builtin !== "owner";
export type Permissions = Record<string, boolean>;
export const ROOM_PURPOSE_MAX_LENGTH = 240;
export type Conversation = {
  id: string;
  kind: "dm" | "group" | "room" | "project" | "support";
  subject: string;
  purpose?: string;
  participantIds: string[];
  readAt: Record<string, string>;
  communityId?: string;
  projectId?: string;
  supportTicketId?: string;
  peer?: Person;
  participantPreview?: Person[];
  service?: "amity";
  amityEnabled?: boolean;
  /** When the member last started a new conversation with Amity AI in this thread. */
  amityContextFrom?: string;
  unread: number;
  requestState?: string;
  permissions: Permissions;
  requestBy?: string;
  roomPermissions?: Partial<Record<"read" | "send" | "call", string[]>>;
  deniedRoleIds?: string[];
  muted?: boolean;
  updatedAt?: string;
  lastMessage?: string;
  lastMessageAt?: string;
  alert?: { id: string; body: string; createdAt: string };
  ownerId?: string;
};
export type AttachmentSummary = { name: string; mime: string; size: number };
export type AmityChange = {
  /** What the site calls the action, such as "Update Glint Game Metadata". */
  title: string;
  /** Amity AI's own sentence about the change. */
  summary: string;
  /** The exact data that will be sent. */
  details: string;
  /** It deletes, unpublishes, declines or closes something. */
  destructive: boolean;
  state: "pending" | "running" | "done" | "failed" | "cancelled";
  outcome?: string;
};
export type Message = {
  author?: Person;
  /** What each attached file is, so the page can show a player for a voice note or a clip. */
  attachments?: (AttachmentSummary & { id: string })[];
  source?: {
    conversationId: string;
    kind: Conversation["kind"];
    subject: string;
    communityId?: string;
    communityName?: string;
  };
  work?: WorkMarker;
  submissionId?: string;
  /** The Amity AI request this message asked for, or answers. */
  amityRequestId?: string;
  /** A change Amity AI proposed in this reply. It is made only when the member confirms it. */
  amityChange?: AmityChange;
  automated?: boolean;
  /** A Room message that shares a Session Capsule; its body is the capsule's plain-text summary. */
  capsule?: { id: string; taskId?: string };
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  mediaIds: string[];
  clientId?: string;
  replyToId?: string;
  threadId?: string;
  mentionIds?: string[];
  editedAt?: string;
  deletedAt?: string;
  reactions?: Record<string, string[]>;
  pinned?: boolean;
};
export type WorkMarker = {
  id: string;
  messageId: string;
  conversationId: string;
  kind: "task" | "blocker";
  state: "open" | "in-progress" | "resolved";
  createdBy: string;
  ownerId?: string;
  createdAt: string;
  updatedAt: string;
  revision: number;
};
export type BriefingEntry = {
  id: string;
  kind: string;
  title: string;
  excerpt?: string;
  href: string;
  room?: { id: string; name: string };
  at: string;
  status?: string;
  authorId?: string;
  ownerId?: string;
  iteration?: number;
};
export type Briefing = {
  visit?: { id: string; since?: string; through: string };
  next?: string;
  people: Person[];
  sections: Record<"problems" | "work" | "catchUp" | "discussions" | "decisions", BriefingEntry[]>;
};
export type JoiningPolicy = "invite-only" | "request" | "open";
export type ListingVisibility = "listed" | "unlisted";
export type Community = {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  projectId?: string;
  joined?: boolean;
  requested?: boolean;
  artworkMediaId?: string;
  coverMediaId?: string;
  accent?: string;
  template?: string;
  purpose?: string;
  joiningPolicy?: JoiningPolicy;
  listingVisibility?: ListingVisibility;
  permissions?: Permissions;
  memberCount?: number;
  unread?: number;
  memberProfiles?: Person[];
  visibility: "public" | "restricted" | "private";
  roles: Role[];
};
export type Invite = {
  id: string;
  communityId: string;
  communityName?: string;
  profileId?: string;
  expiresAt: string;
  status?: string;
  revokedAt?: string;
  token?: string;
  url?: string;
  maxUses?: number;
  uses?: number;
};
export type WorkRequest = {
  id: string;
  conversationId: string;
  title: string;
  body?: string;
  kind: "help" | "review";
  state: "open" | "resolved";
  authorId: string;
  volunteerIds: string[];
  artifactId?: string;
  versionId?: string;
  createdAt?: string;
};
export type ArtifactVersion = {
  id: string;
  artifactId: string;
  version: number;
  mediaId?: string;
  text?: string;
  createdAt: string;
  authorId: string;
  notes: string;
  metadata?: {
    downloadName?: string;
    entryPoint?: string;
    sprite?: SpriteSheet;
    /** Present once the server has checked a playable build's ZIP. */
    build?: { entry: string; fileCount: number; bytes: number };
  };
};
/** How an image divides into animation frames, read left to right, top to bottom. */
export type SpriteSheet = { columns: number; rows: number; fps: number; frames?: number };
export type Anchor =
  | { kind: "image"; x: number; y: number }
  | { kind: "build"; x: number; y: number }
  | {
      kind: "model";
      position: [number, number, number];
      target: [number, number, number];
      label: string;
    }
  | { kind: "audio" | "video"; seconds: number }
  | {
      kind: "text" | "code";
      startLine: number;
      endLine: number;
      section?: string;
    }
  | { kind: "file"; label: string };
export type Annotation = {
  author?: Person;
  id: string;
  artifactId: string;
  versionId: string;
  authorId: string;
  body: string;
  anchor: Anchor;
  /** A voice note, screen clip or screenshot attached to the observation. */
  mediaId?: string;
  /** What that attached file is, when it is still available. */
  media?: AttachmentSummary;
  createdAt: string;
  resolved?: boolean;
};
export type Artifact = {
  id: string;
  conversationId: string;
  title: string;
  description?: string;
  kind: "image" | "audio" | "video" | "code" | "text" | "model" | "file" | "build";
  intent?: "just-sharing" | "feedback" | "ready-review";
  ownerId: string;
  latestVersion: number;
  createdAt: string;
  updatedAt?: string;
  previewMediaId?: string;
  observationCount?: number;
  iterationNumber?: number;
  purpose?: "just-sharing" | "feedback" | "ready-review";
  accepted?: boolean;
  owner?: Person;
  roomName?: string;
};
export type Home = {
  profileId: string;
  preferences: AlloyPreferences;
  messageNotificationsEnabled: boolean;
  conversations: Conversation[];
  communities: Community[];
  artifacts?: Artifact[];
  requests: WorkRequest[];
  invites?: Invite[];
  cursor?: number;
  directUnread?: number;
  departedOverrideIds?: string[];
  pages?: Record<string, string | undefined>;
  conversationRequests?: {
    id: string;
    subject: string;
    kind: Conversation["kind"];
    communityId?: string;
    projectId?: string;
    supportTicketId?: string;
    ownerId: string;
    createdAt: string;
  }[];
  templates?: {
    id: string;
    name: string;
    description?: string;
    rooms: string[];
    purposes: { id: string; label: string }[];
    joiningPolicies: JoiningPolicy[];
  }[];
  iceServers?: RTCIceServer[];
  capabilities?: { calls: boolean; advancedPreviews: boolean };
};
export type Pin = {
  messagePin?: boolean;
  reference?: { kind: "project" | "person" | "resource"; id: string };
  id: string;
  conversationId: string;
  authorId: string;
  kind: "message" | "decision" | "reference" | "handoff";
  title: string;
  body: string;
  messageId?: string;
  /** A Workbench contribution in the same conversation. */
  artifactId?: string;
  createdAt: string;
};
export type Detail = {
  conversation: Conversation;
  memberCount?: number;
  messages: Message[];
  artifacts: Artifact[];
  requests: WorkRequest[];
  pins: Pin[];
  members: Person[];
  presence?: { profileId: string; status: string }[];
  call?: unknown;
  nextBefore?: string;
};
export type ConversationSection = {
  members?: Person[];
  pins?: Pin[];
  artifacts?: Artifact[];
  requests?: WorkRequest[];
  next?: string;
};
export type Bootstrap = Pick<
  Home,
  | "profileId"
  | "preferences"
  | "messageNotificationsEnabled"
  | "templates"
  | "cursor"
  | "capabilities"
  | "iceServers"
  | "departedOverrideIds"
>;
export type AlloySummary = {
  profileId: string;
  unread: number;
  directUnread: number;
  alerts: Conversation[];
  cursor: number;
  messageNotificationsEnabled: boolean;
};
export type NavigationPage = {
  conversations: Conversation[];
  communities: Community[];
  conversationRequests?: Home["conversationRequests"];
  next?: string;
};
export type Reconciliation = {
  conversations: Conversation[];
  communities: Community[];
  messages: Message[];
  revokedConversationIds: string[];
  revokedCommunityIds: string[];
  missingMessageIds: string[];
};
export type Activity = Pick<Home, "requests" | "artifacts" | "invites" | "conversationRequests"> & {
  conversations: Conversation[];
  next?: string;
};
export type SearchResult = {
  next?: string;
  conversations: Conversation[];
  communities?: Pick<
    Community,
    "id" | "name" | "description" | "visibility" | "listingVisibility" | "joiningPolicy"
  >[];
  messages: Message[];
  artifacts: Artifact[];
  people: Person[];
};
const path = (id: string) => encodeURIComponent(id);
export const alloyApi = {
  /** Display name and photo only. Every other profile and account field is edited in Foundry. */
  updateProfile: (patch: { name?: string; avatarMediaId?: string }) =>
    request<Profile>("/alloy/profile", "PATCH", patch),
  preferences: (signal?: AbortSignal) =>
    request<AlloyPreferences>("/alloy/preferences", "GET", undefined, { signal }),
  savePreferences: (patch: PreferencePatch) =>
    request<AlloyPreferences>("/alloy/preferences", "PATCH", patch),
  bootstrap: (signal?: AbortSignal) =>
    request<Bootstrap>("/alloy/bootstrap", "GET", undefined, { signal }),
  reconcile: (
    input: { conversationIds: string[]; communityIds: string[]; messageIds: string[] },
    signal?: AbortSignal
  ) => request<Reconciliation>("/alloy/reconcile", "POST", input, { signal, safeRead: true }),
  summary: (signal?: AbortSignal) =>
    request<AlloySummary>("/alloy/summary", "GET", undefined, { signal }),
  navigation: (
    scope: "direct" | "hubs" | "rooms" | "discover" | "invitations",
    options: {
      after?: string;
      communityId?: string;
      conversationId?: string;
      q?: string;
      template?: string;
      visibility?: Community["visibility"];
    } = {},
    signal?: AbortSignal
  ) =>
    request<NavigationPage>(
      `/alloy/navigation?${new URLSearchParams({ scope, ...Object.fromEntries(Object.entries(options).filter((entry): entry is [string, string] => !!entry[1])) })}`,
      "GET",
      undefined,
      { signal }
    ),
  activity: (after?: string, signal?: AbortSignal, target?: string) =>
    request<Activity>(
      `/alloy/activity?${new URLSearchParams({ ...(after ? { after } : {}), ...(target ? { target } : {}) })}`,
      "GET",
      undefined,
      { signal }
    ),
  people: (q: string, after?: string) =>
    request<{ people: Person[]; next?: string }>(
      `/alloy/people?${new URLSearchParams({ q, ...(after ? { after } : {}) })}`
    ),
  directory: (q: string, after?: string, signal?: AbortSignal) =>
    request<{ people: Person[]; bots: Person[]; next?: string }>(
      `/alloy/people?${new URLSearchParams({ directory: "1", q, ...(after ? { after } : {}) })}`,
      "GET",
      undefined,
      { signal }
    ),
  person: (id: string, signal?: AbortSignal) =>
    request<Person>(`/alloy/people/${path(id)}`, "GET", undefined, { signal }),
  conversationSection: (
    id: string,
    section: "members" | "pins" | "work",
    after?: string,
    signal?: AbortSignal,
    target?: string
  ) =>
    request<ConversationSection>(
      `/alloy/conversations/${path(id)}/sections/${section}?${new URLSearchParams({ ...(after ? { after } : {}), ...(target ? { target } : {}) })}`,
      "GET",
      undefined,
      { signal }
    ),
  conversationSummary: (id: string, signal?: AbortSignal) =>
    request<Conversation>(`/alloy/conversations/${path(id)}/summary`, "GET", undefined, { signal }),
  conversation: (id: string, signal?: AbortSignal) =>
    request<Detail>(`/alloy/conversations/${path(id)}`, "GET", undefined, {
      signal
    }),
  messages: (
    id: string,
    before?: string,
    q?: string,
    threadId?: string,
    around?: string,
    signal?: AbortSignal
  ) =>
    request<{ messages: Message[]; nextBefore?: string }>(
      `/alloy/conversations/${path(id)}/messages?${new URLSearchParams({ ...(before ? { before } : {}), ...(q ? { q } : {}), ...(threadId ? { threadId } : {}), ...(around ? { around } : {}), limit: "50" })}`,
      "GET",
      undefined,
      { signal }
    ),
  amityConversation: () => request<Conversation>("/alloy/amity/conversation", "POST", {}),
  startDirectMessage: (input: { recipientId: string; body: string; clientId: string }) =>
    request<Conversation>("/alloy/direct-messages", "POST", input),
  createConversation: (input: {
    kind: "dm" | "group";
    subject: string;
    participantIds: string[];
    clientId: string;
  }) => request<Conversation>("/alloy/conversations", "POST", input),
  conversationAction: (id: string, action: string, data: Record<string, unknown> = {}) =>
    request(`/alloy/conversations/${path(id)}/actions`, "POST", {
      action,
      ...data
    }),
  send: (
    id: string,
    input: {
      clientId: string;
      body: string;
      mediaIds: string[];
      replyToId?: string;
      threadId?: string;
      mentionIds?: string[];
    }
  ) => request<Message>(`/alloy/conversations/${path(id)}/messages`, "POST", input),
  editMessage: (id: string, body: string) =>
    request<Message>(`/alloy/messages/${path(id)}`, "PATCH", { body }),
  deleteMessage: (id: string) => request(`/alloy/messages/${path(id)}`, "DELETE"),
  messageAction: (id: string, action: string, data: Record<string, unknown> = {}) =>
    request(`/alloy/messages/${path(id)}/actions`, "POST", { action, ...data }),
  search: (q: string, scope: "all" | "messages" = "all", after?: string, signal?: AbortSignal) =>
    request<SearchResult>(
      `/alloy/search?${new URLSearchParams({ q, scope, ...(after ? { after } : {}) })}`,
      "GET",
      undefined,
      { signal }
    ),
  startBriefingVisit: (id: string, visitId: string, signal?: AbortSignal) =>
    request(
      `/alloy/communities/${path(id)}/briefing/visits`,
      "POST",
      { visitId },
      { signal, safeRead: true }
    ),
  briefing: (
    id: string,
    visitId?: string,
    after?: string,
    signal?: AbortSignal,
    part: "content" | "catchup" | "all" = "all"
  ) =>
    request<Briefing>(
      `/alloy/communities/${path(id)}/briefing?${new URLSearchParams({ ...(visitId ? { visitId } : {}), ...(after ? { after } : {}), part })}`,
      "GET",
      undefined,
      { signal }
    ),
  markMessageWork: (
    id: string,
    input: Pick<WorkMarker, "kind" | "state"> & { expectedRevision: number; assignToMe?: boolean }
  ) => request<WorkMarker>(`/alloy/messages/${path(id)}/work`, "POST", input),
  linkRequestTarget: (id: string, artifactId: string) =>
    request<WorkRequest>(`/alloy/requests/${path(id)}/target`, "POST", { artifactId }),
  workRequest: (id: string) => request<WorkRequest>(`/alloy/requests/${path(id)}`),
  community: (
    id: string,
    signal?: AbortSignal,
    summaryOnly = false,
    section = "members",
    after?: string,
    options: { q?: string; roomId?: string; kind?: Artifact["kind"] } = {}
  ) =>
    request<{
      community: Community;
      members: Member[];
      profiles: Person[];
      rooms: Conversation[];
      artifacts: Artifact[];
      invites: Invite[];
      permissions: Permissions;
      joined: boolean;
      requested?: boolean;
      next?: string;
    }>(
      `/alloy/communities/${path(id)}?${new URLSearchParams({ ...(summaryOnly ? { view: "briefing" } : {}), section, ...(after ? { after } : {}), ...(options.q ? { q: options.q } : {}), ...(options.roomId ? { roomId: options.roomId } : {}), ...(options.kind ? { kind: options.kind } : {}) })}`,
      "GET",
      undefined,
      { signal }
    ),
  saveCommunity: (data: Record<string, unknown>, id?: string) =>
    request<Community>(
      `/alloy/communities${id ? `/${path(id)}/actions` : ""}`,
      "POST",
      id ? { action: "update", ...data } : data
    ),
  communityAction: (id: string, action: string, data: Record<string, unknown> = {}) =>
    request(`/alloy/communities/${path(id)}/actions`, "POST", {
      action,
      ...data
    }),
  createRoom: (id: string, data: Record<string, unknown>) =>
    request<Conversation>(`/alloy/communities/${path(id)}/rooms`, "POST", data),
  moveRoom: (id: string, roomId: string, direction: "up" | "down") =>
    request<{ roomIds: string[] }>(
      `/alloy/communities/${path(id)}/rooms/${path(roomId)}/move`,
      "POST",
      { direction }
    ),
  invite: (id: string, input: Record<string, unknown>) =>
    request<{ token: string; invite: Invite }>(
      `/alloy/communities/${path(id)}/invites`,
      "POST",
      input
    ),
  inviteInfo: (token: string, signal?: AbortSignal) =>
    request<{ community: Community; invite: Invite; joiningRoles: Role[] }>(
      `/alloy/invites/${path(token)}`,
      "GET",
      undefined,
      { signal }
    ),
  acceptInvite: (token: string) =>
    request<{ communityId: string }>(`/alloy/invites/${path(token)}/accept`, "POST"),
  revokeInvite: (communityId: string, id: string) =>
    request(`/alloy/communities/${path(communityId)}/invites/${path(id)}/revoke`, "POST"),
  saveRole: (id: string, input: { id?: string; name: string; permissions: string[] }) =>
    request<Role>(`/alloy/communities/${path(id)}/roles`, "POST", input),
  createArtifact: (id: string, input: Record<string, unknown>) =>
    request<Artifact>(`/alloy/conversations/${path(id)}/artifacts`, "POST", input),
  artifact: (
    id: string,
    signal?: AbortSignal,
    options: {
      versionId?: string;
      before?: number;
      history?: boolean;
      afterAnnotation?: string;
    } = {}
  ) =>
    request<{
      artifact: Artifact;
      versions: ArtifactVersion[];
      annotations: Annotation[];
      nextVersion?: number;
      nextAnnotation?: string;
    }>(
      `/alloy/artifacts/${path(id)}?${new URLSearchParams(
        Object.fromEntries(
          Object.entries(options)
            .filter(([, value]) => value !== undefined && value !== false)
            .map(([key, value]) => [key, String(value)])
        )
      )}`,
      "GET",
      undefined,
      { signal }
    ),
  version: (id: string, input: Record<string, unknown>) =>
    request<ArtifactVersion>(`/alloy/artifacts/${path(id)}/versions`, "POST", input),
  annotate: (
    id: string,
    input: { versionId: string; body: string; anchor: Anchor; mediaId?: string }
  ) => request<Annotation>(`/alloy/artifacts/${path(id)}/annotations`, "POST", input),
  /** Whether this Iteration is accepted, and what the viewer may do about it. */
  receiptStatus: (id: string, versionId: string, signal?: AbortSignal) =>
    request<IterationReceiptStatus>(
      `/alloy/artifacts/${path(id)}/receipt?${new URLSearchParams({ versionId })}`,
      "GET",
      undefined,
      { signal }
    ),
  acceptIteration: (id: string, input: { versionId: string; publicSharing: boolean }) =>
    request<ContributionReceipt>(`/alloy/artifacts/${path(id)}/receipt`, "POST", input),
  /** A short-lived link that plays one iteration of a build. `isolated` is false in local development. */
  glintBuild: (id: string, versionId: string) =>
    request<{ url: string; expiresAt: string; isolated: boolean }>(
      `/alloy/artifacts/${path(id)}/play`,
      "POST",
      { versionId }
    ),
  requestWork: (id: string, input: Record<string, unknown>) =>
    request<WorkRequest>(`/alloy/conversations/${path(id)}/requests`, "POST", input),
  requestAction: (id: string, action: string) =>
    request(`/alloy/requests/${path(id)}/actions`, "POST", { action }),
  pin: (id: string, input: Record<string, unknown>) =>
    request<Pin>(`/alloy/conversations/${path(id)}/pins`, "POST", input),
  deletePin: (id: string) => request(`/alloy/pins/${path(id)}`, "DELETE")
};
