import { request } from "./api";
import type { Membership } from "../domain/models";

type Page<T> = { items: T[]; page: number; pageSize: number; total: number };
export type OwnershipTransfer = {
  id: string;
  projectId: string;
  projectName: string;
  fromProfileId: string;
  targetProfileId: string;
  status: "pending" | "accepted" | "superseded" | "withdrawn";
  createdAt: string;
  acceptedAt?: string;
};
export type MembershipHistory = {
  id: string;
  projectId: string;
  projectName?: string;
  kind:
    | "leave"
    | "remove"
    | "ownership-proposed"
    | "ownership-transferred"
    | "ownership-withdrawn";
  actorId: string;
  profileId?: string;
  membership?: Membership;
  fromProfileId?: string;
  targetProfileId?: string;
  at: string;
};
type Result = {
  id: string;
  projectId: string;
  kind: MembershipHistory["kind"];
  status: "completed" | "pending" | "withdrawn";
  at: string;
};
export const projectMembership = {
  leave: (id: string, requestId: string) =>
    request<Result>(
      `/projects/${encodeURIComponent(id)}/memberships/leave`,
      "POST",
      { requestId },
    ),
  remove: (id: string, membershipId: string, requestId: string) =>
    request<Result>(
      `/projects/${encodeURIComponent(id)}/memberships/${encodeURIComponent(membershipId)}/remove`,
      "POST",
      { requestId },
    ),
  propose: (id: string, targetProfileId: string, requestId: string) =>
    request<Result>(
      `/projects/${encodeURIComponent(id)}/ownership-transfers`,
      "POST",
      { requestId, targetProfileId },
    ),
  accept: (id: string, requestId: string) =>
    request<Result>(
      `/project-ownership-transfers/${encodeURIComponent(id)}/accept`,
      "POST",
      { requestId },
    ),
  withdraw: (id: string, requestId: string) =>
    request<Result>(
      `/project-ownership-transfers/${encodeURIComponent(id)}/withdraw`,
      "POST",
      { requestId },
    ),
  transfers: (page = 1) =>
    request<Page<OwnershipTransfer>>(
      `/project-ownership-transfers?page=${page}`,
    ),
  history: (projectId?: string, page = 1) =>
    request<Page<MembershipHistory>>(
      projectId
        ? `/projects/${encodeURIComponent(projectId)}/memberships/history?page=${page}`
        : `/project-membership-history?page=${page}`,
    ),
};
