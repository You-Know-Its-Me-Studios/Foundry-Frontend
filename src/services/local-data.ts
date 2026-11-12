import { hasPublicRecruitment, isRecruitingRole } from "../domain/collaboration";
import type { DataQuery, DataScope, ScopedView } from "./data";

/** The explicitly selected browser fixture adapter uses its existing local store. */
export async function localData(
  scope: DataScope,
  query: DataQuery = {},
  signal?: AbortSignal
): Promise<ScopedView> {
  const { services } = await import("./index");
  const source = await services.view(signal),
    actor = source.session.profileId;
  const keys = [
    "profiles",
    "projects",
    "roles",
    "applications",
    "expressionsOfInterest",
    "savedSearches",
    "invitations",
    "offers",
    "memberships",
    "updates",
    "milestones",
    "saved",
    "notifications",
    "media",
    "reports",
    "blockedPeople"
  ] as const;
  const view = {
    ...source,
    ...Object.fromEntries(keys.map(key => [key, []])),
    pages: {}
  } as ScopedView;
  const add = <K extends (typeof keys)[number]>(key: K, rows: ScopedView[K][number][]) => {
    const found = new Map([...view[key], ...rows].map(row => [row.id, row]));
    view[key] = [...found.values()] as ScopedView[K];
  };
  const paginate = <T>(key: string, rows: T[]) => {
    const page =
      !query.collection ||
      query.collection === key ||
      ["workspace-projects", "library", "recruitment", "options"].includes(scope)
        ? Math.max(1, Number(query.page) || 1)
        : 1;
    const pageSize = Math.max(1, Math.min(50, Number(query.pageSize) || 20));
    view.pages[key] = { page, pageSize, total: rows.length };
    return rows.slice((page - 1) * pageSize, page * pageSize);
  };
  const self = source.profiles.find(person => person.id === actor);
  if (self) add("profiles", [self]);
  const collection = String(query.collection || "");
  const projects = (ids: string[]) => {
    const rows = source.projects.filter(project => ids.includes(project.id));
    add("projects", rows);
    const roles = source.roles.filter(role => ids.includes(role.projectId));
    add("roles", roles);
    view.counts = {
      ...view.counts,
      ...Object.fromEntries(
        roles.map(role => [
          `role:${role.id}`,
          source.memberships.filter(member => member.roleId === role.id).length
        ])
      )
    };
    for (const project of rows)
      project.openRoleCount = roles.filter(
        role =>
          role.projectId === project.id &&
          isRecruitingRole(project, role, view.counts?.[`role:${role.id}`] || 0)
      ).length;
    add(
      "profiles",
      source.profiles.filter(person => rows.some(project => project.ownerId === person.id))
    );
  };
  if (scope === "home") {
    const rows = source.projects.filter(
      project =>
        project.ownerId !== actor &&
        !self?.blockedIds.includes(project.ownerId) &&
        hasPublicRecruitment(project) &&
        source.roles.some(
          role =>
            role.projectId === project.id &&
            isRecruitingRole(
              project,
              role,
              source.memberships.filter(member => member.roleId === role.id).length
            )
        )
    );
    projects(paginate("projects", rows).map(project => project.id));
  } else if (scope === "project") {
    const id = String(query.targetId || "");
    projects([id]);
    for (const key of [
      "updates",
      "milestones",
      "memberships",
      "applications",
      "invitations",
      "offers",
      "expressionsOfInterest"
    ] as const)
      add(
        key,
        paginate(
          key,
          source[key].filter(row => row.projectId === id)
        )
      );
    add(
      "memberships",
      source.memberships.filter(member => member.projectId === id && member.profileId === actor)
    );
    add(
      "applications",
      source.applications.filter(
        application =>
          application.projectId === id &&
          application.applicantId === actor &&
          !["withdrawn", "declined"].includes(application.status)
      )
    );
    add(
      "expressionsOfInterest",
      source.expressionsOfInterest.filter(
        interest =>
          interest.projectId === id &&
          interest.personId === actor &&
          interest.status !== "withdrawn"
      )
    );
    add(
      "profiles",
      source.profiles.filter(
        person =>
          view.memberships.some(member => member.profileId === person.id) ||
          view.applications.some(application => application.applicantId === person.id)
      )
    );
  } else if (scope === "person") {
    const id = String(query.targetId || "");
    add(
      "profiles",
      source.profiles.filter(person => person.id === id)
    );
    const rows = source.projects.filter(
      project =>
        project.ownerId === id ||
        source.memberships.some(
          member => member.profileId === id && member.projectId === project.id
        )
    );
    projects(paginate("projects", rows).map(project => project.id));
    add(
      "memberships",
      source.memberships.filter(
        member =>
          member.profileId === id && view.projects.some(project => project.id === member.projectId)
      )
    );
  } else if (scope === "workspace-projects") {
    const rows = source.projects.filter(project =>
      collection === "drafts"
        ? project.ownerId === actor && project.status === "draft"
        : collection === "owned"
          ? project.ownerId === actor && project.status !== "draft"
          : collection === "joined"
            ? project.ownerId !== actor &&
              source.memberships.some(
                member => member.profileId === actor && member.projectId === project.id
              )
            : project.ownerId === actor ||
              source.memberships.some(
                member => member.profileId === actor && member.projectId === project.id
              )
    );
    projects(paginate("projects", rows).map(project => project.id));
    add(
      "memberships",
      source.memberships.filter(
        member =>
          member.profileId === actor &&
          view.projects.some(project => project.id === member.projectId)
      )
    );
  } else if (scope === "recruitment") {
    const key = (
      ["applications", "invitations", "offers", "expressionsOfInterest"].includes(collection)
        ? collection
        : "applications"
    ) as "applications" | "invitations" | "offers" | "expressionsOfInterest";
    const participants = (row: (typeof source)[typeof key][number]) => ({
      actorId:
        "applicantId" in row
          ? row.applicantId
          : "personId" in row
            ? row.personId
            : "senderId" in row
              ? row.senderId
              : undefined,
      recipientId: "recipientId" in row ? row.recipientId : undefined
    });
    const rows = source[key].filter(
      row =>
        (!query.targetId || row.id === query.targetId) &&
        (!query.projectId || row.projectId === query.projectId) &&
        (!query.direction ||
          query.direction === "all" ||
          (query.direction === "outgoing"
            ? participants(row).actorId === actor
            : participants(row).actorId !== actor))
    );
    add(key, paginate(key, rows));
    projects(rows.map(row => row.projectId));
    add(
      "profiles",
      source.profiles.filter(person =>
        rows.some(row => Object.values(participants(row)).includes(person.id))
      )
    );
    if (query.targetId)
      add(
        "offers",
        source.offers.filter(
          offer => offer.applicationId === query.targetId || offer.invitationId === query.targetId
        )
      );
  } else if (scope === "library") {
    if (
      ![
        undefined,
        "",
        "projects",
        "people",
        "compare",
        "analytics",
        "searches",
        "activity"
      ].includes(collection)
    )
      throw new Error("Choose a library list.");
    if (collection === "searches")
      add(
        "savedSearches",
        paginate(
          "searches",
          source.savedSearches.filter(
            search => !query.searchKind || search.kind === query.searchKind
          )
        )
      );
    else if (collection === "activity")
      add(
        "notifications",
        paginate(
          "activity",
          source.notifications.filter(
            notice => notice.kind === "updates" && notice.id.startsWith("market:")
          )
        )
      );
    else if (collection === "people") {
      const saved = source.saved.filter(item => item.kind === "person");
      const rows = paginate(
        "people",
        source.profiles.filter(person => saved.some(item => item.targetId === person.id))
      );
      add("profiles", rows);
      add(
        "saved",
        saved.filter(item => rows.some(person => person.id === item.targetId))
      );
    } else {
      const rows = source.projects.filter(project =>
        source.saved.some(item => item.kind === "project" && item.targetId === project.id)
      );
      projects(paginate(collection || "projects", rows).map(project => project.id));
    }
  } else if (scope === "profile-edit") {
    if (collection !== "profile" && collection !== "blockedPeople")
      add(
        "media",
        paginate(
          "media",
          source.media.filter(file => file.ownerId === actor)
        )
      );
    if (collection !== "profile" && collection !== "media")
      add("blockedPeople", paginate("blockedPeople", source.blockedPeople));
  } else if (scope === "moderation") {
    add("reports", paginate("reports", source.reports));
    projects(
      view.reports.filter(report => report.kind === "project").map(report => report.targetId)
    );
    add(
      "profiles",
      source.profiles.filter(person =>
        view.reports.some(
          report => report.reporterId === person.id || report.targetId === person.id
        )
      )
    );
  } else if (scope === "notifications")
    add("notifications", paginate("notifications", source.notifications));
  else if (scope === "options") {
    const ids = (key: string) =>
      String(query[key] || "")
        .split(",")
        .filter(Boolean);
    if (collection === "related") {
      projects(ids("projectIds"));
      add(
        "profiles",
        source.profiles.filter(person => ids("profileIds").includes(person.id))
      );
      add(
        "media",
        source.media.filter(file => ids("mediaIds").includes(file.id))
      );
    } else if (["profiles", "staff", "personas"].includes(collection))
      add(
        "profiles",
        paginate(
          "profiles",
          source.profiles.filter(
            person =>
              (!query.targetId || person.id === query.targetId) &&
              (!query.q ||
                `${person.name} ${person.handle}`
                  .toLowerCase()
                  .includes(String(query.q).toLowerCase()))
          )
        )
      );
    else if (collection === "media")
      add(
        "media",
        paginate(
          "media",
          source.media.filter(file => file.ownerId === actor)
        )
      );
    else {
      const rows = source.projects.filter(
        project =>
          (project.ownerId === actor ||
            (collection !== "invite" &&
              source.memberships.some(
                member => member.projectId === project.id && member.profileId === actor
              ))) &&
          (!query.targetId || project.id === query.targetId)
      );
      projects(paginate("projects", rows).map(project => project.id));
      add(
        "memberships",
        source.memberships.filter(member =>
          view.projects.some(project => project.id === member.projectId)
        )
      );
    }
    if (query.projectId) {
      projects([String(query.projectId)]);
      add(
        "memberships",
        source.memberships.filter(member => member.projectId === query.projectId)
      );
      add(
        "milestones",
        paginate(
          "milestones",
          source.milestones.filter(item => item.projectId === query.projectId)
        )
      );
      add(
        "offers",
        paginate(
          "offers",
          source.offers.filter(item => item.projectId === query.projectId)
        )
      );
    }
  }
  const projectIds = view.projects.map(project => project.id),
    profileIds = view.profiles.map(person => person.id);
  add(
    "saved",
    source.saved.filter(item =>
      item.kind === "project"
        ? projectIds.includes(item.targetId)
        : profileIds.includes(item.targetId)
    )
  );
  const mediaIds = [
    ...view.profiles.flatMap(person => person.portfolio.map(item => item.mediaId)),
    ...view.projects.flatMap(project => project.evidence.map(item => item.mediaId))
  ];
  add(
    "media",
    source.media.filter(file => mediaIds.includes(file.id))
  );
  return view;
}

export async function localNotifications(page = 1, pageSize = 20, unreadOnly = false) {
  const { services } = await import("./index"),
    view = await services.view();
  const unread = view.notifications.filter(notice => !notice.read);
  const rows = [...view.notifications]
    .filter(notice => !unreadOnly || !notice.read)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    profileId: view.session.profileId,
    items: rows.slice((page - 1) * pageSize, page * pageSize),
    total: rows.length,
    page,
    pageSize,
    unread: unread.length,
    cutoff: JSON.stringify([view.session.profileId, unread.map(notice => notice.id)])
  };
}
export async function localReadAll(cutoff: string) {
  const { services } = await import("./index"),
    view = await services.view(),
    [profileId, ids] = JSON.parse(cutoff) as [string | null, string[]];
  if (profileId !== view.session.profileId)
    throw new Error("Your account changed. Retry from the current account.");
  await services.notifications.readAll(ids);
}
