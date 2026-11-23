import { request } from "./api";

export type SprintPhase = "upcoming" | "running" | "ended";
export type Sprint = {
  id: string;
  slug: string;
  title: string;
  /** Present for the host, and for everyone once the Sprint starts. */
  theme?: string;
  summary: string;
  rules: string;
  startsAt: string;
  endsAt: string;
  teamSize: number;
  roles: string[];
  state: "draft" | "published";
  phase: SprintPhase;
  host: boolean;
  hostId: string;
};
export type SprintInput = {
  title: string;
  theme: string;
  summary: string;
  rules: string;
  startsAt: string;
  endsAt: string;
  teamSize: number;
  roles: string[];
};
export type SprintDetail = {
  sprint: Sprint;
  entrants: number;
  entry: {
    roles: string[];
    weekendHours: number;
    note: string;
    lookingForTeam: boolean;
    teamId?: string;
  } | null;
  teams: {
    id: string;
    name: string;
    members: { id: string; name: string }[];
    open: boolean;
    submission: { title: string; submittedAt: string } | null;
    observations: number;
  }[];
  myTeam: {
    id: string;
    communityId: string;
    captain: boolean;
    invitedIds: string[];
    hubAccessUntil: string;
  } | null;
  invitations: { teamId: string; name: string }[];
};
export type FinderEntry = {
  profile: { id: string; name: string; slug?: string; headline?: string };
  roles: string[];
  weekendHours: number;
  note: string;
};
export type Observation = {
  id: string;
  author: string;
  own: boolean;
  worked: string;
  improve: string;
  issue: string;
  updatedAt: string;
};

const base = (sprint: string) => `/sprints/${encodeURIComponent(sprint)}`;
export const sprintsApi = {
  list: () => request<{ items: Sprint[] }>("/sprints"),
  hosting: () => request<{ items: Sprint[] }>("/sprints/hosting"),
  create: (input: SprintInput) => request<Sprint>("/sprints", "POST", input),
  update: (id: string, input: SprintInput) => request<Sprint>(base(id), "PUT", input),
  publish: (id: string) => request<Sprint>(`${base(id)}/publish`, "POST"),
  detail: (sprint: string) => request<SprintDetail>(base(sprint)),
  join: (
    sprint: string,
    input: { roles: string[]; weekendHours: number; note: string; lookingForTeam: boolean }
  ) => request<SprintDetail>(`${base(sprint)}/entry`, "POST", input),
  leave: (sprint: string) => request<SprintDetail>(`${base(sprint)}/entry`, "DELETE"),
  finder: (sprint: string, query: { role?: string; minHours?: number }) => {
    const params = new URLSearchParams();
    if (query.role) params.set("role", query.role);
    if (query.minHours) params.set("minHours", String(query.minHours));
    return request<{ items: FinderEntry[] }>(`${base(sprint)}/finder?${params}`);
  },
  createTeam: (sprint: string, name: string) =>
    request<SprintDetail>(`${base(sprint)}/teams`, "POST", { name }),
  invite: (sprint: string, profileId: string) =>
    request<SprintDetail>(`${base(sprint)}/team/invitations`, "POST", { profileId }),
  accept: (sprint: string, teamId: string) =>
    request<SprintDetail>(`${base(sprint)}/teams/${encodeURIComponent(teamId)}/accept`, "POST"),
  decline: (sprint: string, teamId: string) =>
    request<SprintDetail>(`${base(sprint)}/teams/${encodeURIComponent(teamId)}/decline`, "POST"),
  leaveTeam: (sprint: string) => request<SprintDetail>(`${base(sprint)}/team`, "DELETE"),
  builds: (sprint: string) =>
    request<{ items: { artifactId: string; versionId: string; title: string; version: number }[] }>(
      `${base(sprint)}/team/builds`
    ),
  submit: (sprint: string, artifactId: string, versionId: string) =>
    request<SprintDetail>(`${base(sprint)}/team/submission`, "PUT", { artifactId, versionId }),
  play: (sprint: string, teamId: string) =>
    request<{ url: string }>(`${base(sprint)}/teams/${encodeURIComponent(teamId)}/play`, "POST"),
  observations: (sprint: string, teamId: string) =>
    request<{ items: Observation[] }>(
      `${base(sprint)}/teams/${encodeURIComponent(teamId)}/observations`
    ),
  observe: (
    sprint: string,
    teamId: string,
    input: { worked: string; improve: string; issue: string }
  ) =>
    request<{ items: Observation[] }>(
      `${base(sprint)}/teams/${encodeURIComponent(teamId)}/observations`,
      "PUT",
      input
    ),
  report: (sprint: string, reason: string) => request(`${base(sprint)}/report`, "POST", { reason })
};
export const sprintPath = (slug: string) => `/learning/sprints/${encodeURIComponent(slug)}`;
