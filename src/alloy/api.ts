import type { Profile } from "../domain/models";
import { request } from "../services/api";

export type AlloyPreferences = {
  revision: number;
  appearance: {
    textSize: "small" | "standard" | "large";
    density: "comfortable" | "compact";
    reducedMotion: boolean;
  };
  notifications: {
    messages: boolean;
    mentions: boolean;
    communities: Record<string, "all" | "mentions" | "off">;
  };
};
export type PreferencePatch = {
  appearance?: Partial<AlloyPreferences["appearance"]>;
  notifications?: Partial<
    Omit<AlloyPreferences["notifications"], "communities">
  > & { communities?: Record<string, "all" | "mentions" | "off" | null> };
};

export type Person = {
  id: string;
  name: string;
  handle?: string;
  avatar?: string;
  avatarMediaId?: string;
  role?: string;
  status?: string;
  service?: "flux";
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
export type Conversation = {
  id: string;
  kind: "dm" | "group" | "room" | "project" | "support";
  subject: string;
  participantIds: string[];
  readAt: Record<string, string>;
  communityId?: string;
  projectId?: string;
  supportTicketId?: string;
  peer?: Person;
  service?: "flux";
  fluxEnabled?: boolean;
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
export type Message = {
  work?: WorkMarker;
  submissionId?: string;
  automated?: boolean;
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
export type WorkMarker = { id: string; messageId: string; conversationId: string; kind: "task" | "blocker"; state: "open" | "in-progress" | "resolved"; createdBy: string; ownerId?: string; createdAt: string; updatedAt: string; revision: number };
export type BriefingEntry = { id: string; kind: string; title: string; excerpt: string; href: string; room: { id: string; name: string }; at: string; status?: string; authorId?: string; ownerId?: string; iteration?: number };
export type Briefing = { visit: { id: string; since?: string; through: string }; next?: string; people: Person[]; sections: Record<"problems" | "work" | "catchUp" | "discussions" | "decisions", BriefingEntry[]> };
export type JoiningPolicy = "invite-only" | "request" | "open";
export type ListingVisibility = "listed" | "unlisted";
export type Community = {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  projectId?: string;
  joined?: boolean;
  artworkMediaId?: string;
  accent?: string;
  template?: string;
  purpose?: string;
  joiningPolicy?: JoiningPolicy;
  listingVisibility?: ListingVisibility;
  permissions?: Permissions;
  memberCount?: number;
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
  metadata?: { downloadName?: string };
};
export type Anchor =
  | { kind: "image"; x: number; y: number }
  | { kind: "audio" | "video"; seconds: number }
  | {
      kind: "text" | "code";
      startLine: number;
      endLine: number;
      section?: string;
    }
  | { kind: "file"; label: string };
export type Annotation = {
  id: string;
  artifactId: string;
  versionId: string;
  authorId: string;
  body: string;
  anchor: Anchor;
  createdAt: string;
  resolved?: boolean;
};
export type Artifact = {
  id: string;
  conversationId: string;
  title: string;
  description?: string;
  kind:
    "image" | "audio" | "video" | "code" | "text" | "model" | "file" | "build";
  intent?: "just-sharing" | "feedback" | "ready-review";
  ownerId: string;
  latestVersion: number;
  createdAt: string;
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
  profiles?: Person[];
  cursor?: number;
  conversationRequests?: {
    id: string;
    subject: string;
    kind: string;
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
  id: string;
  conversationId: string;
  authorId: string;
  kind: "message" | "decision" | "reference" | "handoff";
  title: string;
  body: string;
  messageId?: string;
  createdAt: string;
};
export type Detail = {
  conversation: Conversation;
  messages: Message[];
  artifacts: Artifact[];
  requests: WorkRequest[];
  pins: Pin[];
  members: Person[];
  presence?: { profileId: string; status: string }[];
  call?: unknown;
  nextBefore?: string;
};
export type SearchResult = {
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
export type EmailChange = { id: string; email: string; expiresAt: string };
export const alloyApi = {
  updateProfile: (patch: { name?: string; handle?: string; visibility?: "public" | "members" | "private" }) =>
    request<Profile>("/alloy/profile", "PATCH", patch),
  emailChange: () => request<{ pending: EmailChange | null }>("/auth/alloy/email"),
  startEmailChange: (email: string) => request<EmailChange>("/auth/alloy/email", "POST", { email }),
  cancelEmailChange: () => request("/auth/alloy/email", "DELETE"),
  confirmEmailChange: (id: string, code: string, factorCode?: string) =>
    request<{ email: string }>("/auth/alloy/email/confirm", "POST", { id, emailCode: code, factorCode }),
  preferences: () => request<AlloyPreferences>("/alloy/preferences"),
  savePreferences: (patch: PreferencePatch) =>
    request<AlloyPreferences>("/alloy/preferences", "PATCH", patch),
  home: (signal?: AbortSignal) =>
    request<Home>("/alloy/home", "GET", undefined, { signal }),
  conversation: (id: string, signal?: AbortSignal) =>
    request<Detail>(`/alloy/conversations/${path(id)}`, "GET", undefined, {
      signal,
    }),
  messages: (
    id: string,
    before?: string,
    q?: string,
    threadId?: string,
    around?: string,
  ) =>
    request<{ messages: Message[]; nextBefore?: string }>(
      `/alloy/conversations/${path(id)}/messages?${new URLSearchParams({ ...(before ? { before } : {}), ...(q ? { q } : {}), ...(threadId ? { threadId } : {}), ...(around ? { around } : {}), limit: "50" })}`,
    ),
  fluxConversation: () => request<Conversation>("/alloy/flux/conversation", "POST", {}),
  startDirectMessage: (input: { recipientId: string; body: string; clientId: string }) =>
    request<Conversation>("/alloy/direct-messages", "POST", input),
  createConversation: (input: {
    kind: "dm" | "group";
    subject: string;
    participantIds: string[];
    clientId: string;
  }) => request<Conversation>("/alloy/conversations", "POST", input),
  conversationAction: (
    id: string,
    action: string,
    data: Record<string, unknown> = {},
  ) =>
    request(`/alloy/conversations/${path(id)}/actions`, "POST", {
      action,
      ...data,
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
    },
  ) =>
    request<Message>(
      `/alloy/conversations/${path(id)}/messages`,
      "POST",
      input,
    ),
  editMessage: (id: string, body: string) =>
    request<Message>(`/alloy/messages/${path(id)}`, "PATCH", { body }),
  deleteMessage: (id: string) =>
    request(`/alloy/messages/${path(id)}`, "DELETE"),
  messageAction: (
    id: string,
    action: string,
    data: Record<string, unknown> = {},
  ) =>
    request(`/alloy/messages/${path(id)}/actions`, "POST", { action, ...data }),
  search: (q: string, scope: "all" | "messages" = "all") =>
    request<SearchResult>(`/alloy/search?${new URLSearchParams({ q, scope })}`),
  startBriefingVisit: (id: string, visitId: string) => request(`/alloy/communities/${path(id)}/briefing/visits`, "POST", { visitId }),
  briefing: (id: string, visitId: string, after?: string, signal?: AbortSignal) => request<Briefing>(`/alloy/communities/${path(id)}/briefing?${new URLSearchParams({ visitId, ...(after ? { after } : {}) })}`, "GET", undefined, { signal }),
  markMessageWork: (id: string, input: Pick<WorkMarker, "kind" | "state"> & { expectedRevision: number; assignToMe?: boolean }) => request<WorkMarker>(`/alloy/messages/${path(id)}/work`, "POST", input),
  workRequest: (id: string) => request<WorkRequest>(`/alloy/requests/${path(id)}`),
  community: (id: string, signal?: AbortSignal, summaryOnly = false) =>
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
    }>(`/alloy/communities/${path(id)}${summaryOnly ? "?view=briefing" : ""}`, "GET", undefined, { signal }),
  saveCommunity: (data: Record<string, unknown>, id?: string) =>
    request<Community>(
      `/alloy/communities${id ? `/${path(id)}/actions` : ""}`,
      "POST",
      id ? { action: "update", ...data } : data,
    ),
  communityAction: (
    id: string,
    action: string,
    data: Record<string, unknown> = {},
  ) =>
    request(`/alloy/communities/${path(id)}/actions`, "POST", {
      action,
      ...data,
    }),
  createRoom: (id: string, data: Record<string, unknown>) =>
    request<Conversation>(`/alloy/communities/${path(id)}/rooms`, "POST", data),
  invite: (id: string, input: Record<string, unknown>) =>
    request<{ token: string; invite: Invite }>(
      `/alloy/communities/${path(id)}/invites`,
      "POST",
      input,
    ),
  inviteInfo: (token: string) =>
    request<{ community: Community; invite: Invite }>(
      `/alloy/invites/${path(token)}`,
    ),
  acceptInvite: (token: string) =>
    request<{ communityId: string }>(
      `/alloy/invites/${path(token)}/accept`,
      "POST",
    ),
  revokeInvite: (communityId: string, id: string) =>
    request(
      `/alloy/communities/${path(communityId)}/invites/${path(id)}/revoke`,
      "POST",
    ),
  saveRole: (
    id: string,
    input: { id?: string; name: string; permissions: string[] },
  ) => request<Role>(`/alloy/communities/${path(id)}/roles`, "POST", input),
  createArtifact: (id: string, input: Record<string, unknown>) =>
    request<Artifact>(
      `/alloy/conversations/${path(id)}/artifacts`,
      "POST",
      input,
    ),
  artifact: (id: string, signal?: AbortSignal) =>
    request<{
      artifact: Artifact;
      versions: ArtifactVersion[];
      annotations: Annotation[];
    }>(`/alloy/artifacts/${path(id)}`, "GET", undefined, { signal }),
  version: (id: string, input: Record<string, unknown>) =>
    request<ArtifactVersion>(
      `/alloy/artifacts/${path(id)}/versions`,
      "POST",
      input,
    ),
  annotate: (
    id: string,
    input: { versionId: string; body: string; anchor: Anchor },
  ) =>
    request<Annotation>(
      `/alloy/artifacts/${path(id)}/annotations`,
      "POST",
      input,
    ),
  requestWork: (id: string, input: Record<string, unknown>) =>
    request<WorkRequest>(
      `/alloy/conversations/${path(id)}/requests`,
      "POST",
      input,
    ),
  requestAction: (id: string, action: string) =>
    request(`/alloy/requests/${path(id)}/actions`, "POST", { action }),
  pin: (id: string, input: Record<string, unknown>) =>
    request<Pin>(`/alloy/conversations/${path(id)}/pins`, "POST", input),
  deletePin: (id: string) => request(`/alloy/pins/${path(id)}`, "DELETE"),
};
