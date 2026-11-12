import { useApp } from "../app/state";
import { useRouteData } from "../app/data";
import { isLocalMockMode } from "../services/api";
import { recruitmentAvailability, recruitmentPolicy } from "../domain/collaboration";
import type { Project, Role } from "../domain/models";

export function useRecruitment(project: Project, role?: Role) {
  const { data, account } = useApp(),
    { counts } = useRouteData();
  const viewerId = data.session.profileId;
  const members = (value: Role) =>
    counts?.[`role:${value.id}`] ??
    data.memberships.filter(member => member.roleId === value.id).length;
  const roles = data.roles.filter(value => value.projectId === project.id);
  const application = data.applications.find(
    value =>
      value.projectId === project.id &&
      (!role || value.roleId === role.id) &&
      value.applicantId === viewerId &&
      !["withdrawn", "declined"].includes(value.status)
  );
  const selected =
    role ||
    (project.recruitment === "interest"
      ? undefined
      : roles.find(value => value.id === application?.roleId) ||
        roles.find(value => recruitmentPolicy(project, value, members(value)).apply) ||
        roles.find(
          value =>
            value.status === "open" &&
            (project.recruitmentType === "ongoing" || members(value) < value.seats)
        ) ||
        roles[0]);
  const result = recruitmentAvailability(project, selected, {
    viewerId,
    members: selected ? members(selected) : 0,
    member: data.memberships.some(
      value => value.projectId === project.id && value.profileId === viewerId
    ),
    blocked:
      counts?.[`recruitment-blocked:${project.id}`] === 1 ||
      data.profiles.find(value => value.id === viewerId)?.blockedIds.includes(project.ownerId) ||
      data.blockedPeople.some(value => value.id === project.ownerId),
    verified: isLocalMockMode || account?.emailVerified !== false,
    application,
    interest: data.expressionsOfInterest.find(
      value =>
        value.projectId === project.id &&
        value.personId === viewerId &&
        value.status !== "withdrawn"
    ),
    invitation: data.invitations.find(
      value =>
        value.projectId === project.id &&
        (!role || value.roleId === role.id) &&
        value.recipientId === viewerId &&
        ["pending", "conversation"].includes(value.status)
    ),
    offer: data.offers.find(
      value =>
        value.projectId === project.id &&
        (!role || value.roleId === role.id) &&
        value.recipientId === viewerId &&
        ["pending", "changes requested", "accepted"].includes(value.status)
    )
  });
  const openRoles = roles.filter(value => recruitmentPolicy(project, value, members(value)).apply);
  const roleCount =
    project.openRoleCount ??
    roles.filter(
      value =>
        value.status === "open" &&
        (project.recruitmentType === "ongoing" || members(value) < value.seats)
    ).length;
  if (!selected && ["bid", "sign-in"].includes(result.state) && !role)
    return {
      ...result,
      state: roleCount ? "roles" : "unavailable",
      action: roleCount ? "View Recruiting Roles" : "No Roles Accepting Bids",
      href: roleCount ? `/projects/${project.id}?tab=roles` : undefined,
      reason: roleCount ? result.reason : "No role currently has an available place for a new bid.",
      openRoles,
      roleCount
    };
  return { ...result, openRoles, roleCount };
}
