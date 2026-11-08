import { availableStep, prerequisiteIssues, projectWorkflowIssues } from "../domain/editor-workflow";
import {
  matchesWeekly,
  recruitmentPolicy,
  recruitmentAvailability,
  roleDisciplines,
  syncRecruitmentSummary,
  hasPublicRecruitment,
  isRecruitingRole,
  validateWeekly,
  weeklyOf,
  STAGE_OPTIONS,
  RECRUITMENT_OPTIONS,
  DISCIPLINE_OPTIONS,
} from "../domain/collaboration";
import {
  includesOpenness,
  validateCategories,
  validateOpportunities,
  validateProfessionalProfile,
} from "../domain/profile-validation";
import { emptyProfessionalProfile } from "./migrations";
import {
  ServiceError,
  type Application,
  type Conversation,
  type DomainData,
  type Id,
  type Offer,
  type Page,
  type Profile,
  type Project,
  type Role,
  type ViewData,
} from "../domain/models";
import {
  assertText,
  recruitmentChecklist,
  safeUrl,
  validateCompensation,
  validateTerms,
} from "../domain/validation";
import type { FoundryServices, PersistenceAdapter } from "./contracts";
import { makeSeed } from "./seed";
const now = () => new Date().toISOString();
const id = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
const find = <T extends { id: Id }>(
  items: T[],
  key: Id,
  label = "Record",
): T => {
  const value = items.find((x) => x.id === key);
  if (!value)
    throw new ServiceError(
      "NOT_FOUND",
      `${label} is unavailable. It may have been removed or you may not have access.`,
    );
  return value;
};
const page = <T>(items: T[], requested = 1, size = 6): Page<T> => {
  const pageSize = Math.max(1, Math.min(50, size));
  const p = Math.max(1, Number.isFinite(requested) ? requested : 1);
  return {
    items: items.slice((p - 1) * pageSize, p * pageSize),
    total: items.length,
    page: p,
    pageSize,
  };
};
export class MockFoundry implements FoundryServices {
  private queue: Promise<unknown> = Promise.resolve();
  private gates: Promise<unknown> = Promise.resolve();
  private ready: Promise<void>;
  constructor(private persistence: PersistenceAdapter) {
    this.ready = this.persistence.load().then(async (d) => {
      if (!d) await this.persistence.write(makeSeed());
    });
    void this.ready.catch(() => {});
  }
  private async state() {
    await this.ready;
    const d = await this.persistence.load();
    if (!d)
      throw new ServiceError(
        "STORAGE",
        "Demo data is unavailable. Reset from Preview to restore the seed.",
      );
    return d;
  }
  private async gate(operation: string) {
    const read = this.gates
      .catch(() => {})
      .then(async () => {
        const config = await this.persistence.config();
        const fail = config.failNext === operation || config.failNext === "any";
        if (fail)
          await this.persistence.setConfig({ ...config, failNext: null });
        return { ...config, fail };
      });
    this.gates = read;
    const c = await read;
    if (c.latency)
      await new Promise((r) => setTimeout(r, Math.min(2000, c.latency)));
    if (c.fail) {
      throw new ServiceError(
        "SIMULATED",
        "Simulated failure. Nothing was changed. Try again.",
      );
    }
  }
  private actor(d: DomainData, actorId: Id | null) {
    if (!actorId)
      throw new ServiceError("PERMISSION", "Enter a demo session to continue.");
    return find(d.profiles, actorId, "Account");
  }
  private owner(d: DomainData, projectId: Id, actorId: Id | null) {
    const actor = this.actor(d, actorId);
    const p = find(d.projects, projectId, "Project");
    if (p.ownerId !== actor.id)
      throw new ServiceError(
        "PERMISSION",
        "Only this project’s owner can make that change.",
      );
    return p;
  }
  private transact<T>(
    operation: string,
    fn: (d: DomainData, actorId: Id | null) => T | Promise<T>,
  ): Promise<T> {
    const result = this.queue
      .catch(() => {})
      .then(async () => {
        await this.gate(operation);
        const d = await this.state();
        const prior = d.revision;
        const projectEditState = (project: Project) => JSON.stringify({ project: { ...project, editingRevision: undefined }, roles: d.roles.filter(role => role.projectId === project.id) });
        const revisions = new Map(d.projects.map(project => [project.id, { revision: project.editingRevision || 0, value: projectEditState(project) }]));
        const session = await this.persistence.session();
        const value = await fn(d, session.profileId);
        for (const project of d.projects) {
          const previous = revisions.get(project.id);
          project.editingRevision = !previous ? 1 : previous.value !== projectEditState(project) ? previous.revision + 1 : previous.revision;
        }
        d.revision++;
        await this.persistence.write(d, prior);
        return structuredClone(value);
      });
    this.queue = result;
    return result;
  }
  private accessible(d: DomainData, p: Project, actorId: Id | null) {
    return (
      p.ownerId === actorId ||
      (!p.hidden &&
        d.memberships.some(
          (m) => m.projectId === p.id && m.profileId === actorId,
        )) ||
      (hasPublicRecruitment(p) &&
        d.roles.some(r => r.projectId === p.id && isRecruitingRole(p, r, d.memberships.filter(m => m.roleId === r.id).length)) &&
        !d.profiles
          .find((x) => x.id === actorId)
          ?.blockedIds.includes(p.ownerId))
    );
  }
  private roleAvailable(
    d: DomainData,
    roleId: Id,
    actorId: Id | null,
    action: "apply" | "invite" | "offer" = "offer",
    authorizedRecruitment = false,
  ) {
    const r = find(d.roles, roleId, "Role");
    const p = find(d.projects, r.projectId, "Project");
    if ((!authorizedRecruitment && !this.accessible(d, p, actorId)) || d.profiles.find(profile => profile.id === actorId)?.blockedIds.includes(p.ownerId))
      throw new ServiceError("NOT_FOUND", "This project is unavailable.");
    const policy = recruitmentPolicy(p, r, d.memberships.filter(m => m.roleId === r.id).length);
    const admission = recruitmentAvailability(p, r, { viewerId: actorId, members: d.memberships.filter(m => m.roleId === r.id).length, member: d.memberships.some(member => member.projectId === p.id && member.profileId === actorId) });
    if (action === "apply" ? admission.state !== "bid" : !policy[action])
      throw new ServiceError(
        "CONFLICT",
        (action === "apply" ? admission.reason : policy.reason) ||
          "This role is not open for this action.",
      );
    if (
      p.recruitmentType !== "ongoing" &&
      d.memberships.filter((m) => m.roleId === r.id).length >= r.seats
    )
      throw new ServiceError("CONFLICT", "This role is filled.");
    if (p.ownerId === actorId)
      throw new ServiceError(
        "CONFLICT",
        "Project owners cannot apply to their own roles.",
      );
    return { r, p };
  }
  private connected(d: DomainData, a: Id, b: Id) {
    return (
      !find(d.profiles, a).blockedIds.includes(b) &&
      !find(d.profiles, b).blockedIds.includes(a)
    );
  }
  private notify(
    d: DomainData,
    recipientId: Id,
    title: string,
    body: string,
    href: string,
    kind: "recruitment" | "messages" = "recruitment",
  ) {
    if (find(d.profiles, recipientId).notifications[kind])
      d.notifications.unshift({
        id: id("notification"),
        recipientId,
        title,
        body,
        href,
        read: false,
        createdAt: now(),
        kind,
      });
  }
  private conversation(
    d: DomainData,
    projectId: Id,
    a: Id,
    b: Id,
    roleId?: Id,
  ) {
    if (!this.connected(d, a, b))
      throw new ServiceError(
        "PERMISSION",
        "A block prevents this conversation.",
      );
    let c = d.conversations.find(
      (c) =>
        c.projectId === projectId &&
        c.participantIds.includes(a) &&
        c.participantIds.includes(b) &&
        c.roleId === roleId,
    );
    if (!c) {
      c = {
        id: id("conversation"),
        projectId,
        roleId,
        participantIds: [a, b],
        kind: "project",
        subject: `${find(d.projects, projectId).name}${roleId ? ` · ${find(d.roles, roleId).title}` : ""}`,
        readAt: {},
      };
      d.conversations.push(c);
    }
    return c;
  }
  async view(): Promise<ViewData> {
    await this.gate("view");
    const d = await this.state();
    const session = await this.persistence.session();
    const actor = session.profileId
      ? find(d.profiles, session.profileId)
      : undefined;
    const moderator = actor?.moderator;
    const projects = d.projects.filter(
      (p) => this.accessible(d, p, session.profileId) || moderator,
    );
    const projectIds = new Set(projects.map((p) => p.id));
    const profileIds = new Set(
      d.profiles
        .filter(
          (p) =>
            p.id === session.profileId ||
            ((p.visibility === "public" ||
              (session.profileId && p.visibility === "members")) &&
              !actor?.blockedIds.includes(p.id)),
        )
        .map((p) => p.id),
    );
    const { conversations: _conversations, messages: _messages, ...view } = d;
    return {
      ...view,
      session,
      blockedPeople: (actor?.blockedIds || []).map((id) => ({
        id,
        name: find(d.profiles, id).name,
      })),
      config: await this.persistence.config(),
      projects: projects.map((p) => ({
        ...p, completed: undefined, ...(p.ownerId !== session.profileId ? { interestNeeds: "" } : {}),
        evidence: p.evidence.filter(
          (e) => e.visibility === "public" || p.ownerId === session.profileId,
        ),
      })),
      profiles: d.profiles
        .filter((p) => profileIds.has(p.id))
        .map((p) =>
          p.id === session.profileId
            ? p
            : {
                ...p,
                blockedIds: [],
                notifications: {
                  recruitment: false,
                  messages: false,
                },
                timezone: p.showTimezone ? p.timezone : "Not shared",
                moderator: false,
              },
        ),
      roles: d.roles.filter((r) => projectIds.has(r.projectId)),
      savedSearches: d.savedSearches.filter(
        (s) => s.profileId === session.profileId,
      ),
      expressionsOfInterest: d.expressionsOfInterest.filter(
        (e) =>
          e.personId === session.profileId ||
          d.projects.some(
            (p) => p.id === e.projectId && p.ownerId === session.profileId,
          ),
      ),
      applications: d.applications.filter(
        (a) =>
          a.applicantId === session.profileId ||
          d.projects.some(
            (p) => p.id === a.projectId && p.ownerId === session.profileId,
          ),
      ),
      invitations: d.invitations.filter(
        (i) =>
          i.senderId === session.profileId ||
          i.recipientId === session.profileId,
      ),
      offers: d.offers
        .filter(
          (o) =>
            o.senderId === session.profileId ||
            o.recipientId === session.profileId,
        )
        .map((o) => ({
          ...o,
          status:
            ["pending", "changes requested"].includes(o.status) &&
            o.expiresAt < now()
              ? "expired"
              : o.status,
        })),
      memberships: d.memberships.filter((m) => projectIds.has(m.projectId)),
      updates: d.updates.filter(
        (u) =>
          projectIds.has(u.projectId) &&
          (u.status === "published" ||
            d.projects.find((p) => p.id === u.projectId)?.ownerId ===
              session.profileId),
      ),
      milestones: d.milestones.filter((m) => projectIds.has(m.projectId)),
      saved: d.saved.filter((s) => s.profileId === session.profileId),
      notifications: d.notifications.filter(
        (n) => n.recipientId === session.profileId,
      ),
      media: d.media.filter(
        (m) =>
          m.ownerId === session.profileId ||
          d.profiles.some(
            (p) =>
              profileIds.has(p.id) &&
              p.portfolio.some((x) => x.mediaId === m.id),
          ) ||
          projects.some((p) =>
            p.evidence.some(
              (e) => e.mediaId === m.id && e.visibility === "public",
            ),
          ),
      ),
      reports: d.reports.filter(
        (r) => moderator || r.reporterId === session.profileId,
      ),
    };
  }
  session: FoundryServices["session"] = {
    enter: async (profileId) => {
      await this.ready;
      find((await this.state()).profiles, profileId, "Persona");
      await this.persistence.setSession({ profileId });
    },
    leave: async () => {
      await this.persistence.setSession({ profileId: null });
    },
    register: async (input) => {
      const profile = await this.transact("session.register", (d) => {
        assertText(input.name, 2, "Display name", 80);
        if (!/^[a-z0-9_]{3,30}$/.test(input.handle))
          throw new ServiceError(
            "VALIDATION",
            "Use a handle of 3–30 lowercase letters, numbers or underscores.",
          );
        if (
          d.profiles.some(
            (p) =>
              p.handle.trim().toLowerCase() ===
                input.handle.trim().toLowerCase() ||
              p.name.trim().toLowerCase() === input.name.trim().toLowerCase(),
          )
        )
          throw new ServiceError(
            "CONFLICT",
            "That sample handle is already in use.",
          );
        const p: Profile = {
          ...emptyProfessionalProfile(),
          id: id("person"),
          name: input.name.trim(),
          handle: input.handle,
          headline: "New collaborator",
          bio: "",
          disciplines: [],
          skills: [],
          tools: [],
          interests: ["game", "software"],
          availability: "open",
          hours: 5,
          weeklyCommitment: { min: 0, max: 5, flexible: false },
          timezone: "UTC",
          workingHours: "To be agreed",
          overlapStart: 13,
          overlapEnd: 17,
          compensationPreferences: ["cash"],
          aiWorkflow: [],
          portfolio: [],
          visibility: "public",
          showTimezone: true,
          notifications: { recruitment: true, messages: true },
          blockedIds: [],
          onboardingComplete: false,
          intent: input.intent,
        };
        d.profiles.push(p);
        return p;
      });
      await this.persistence.setSession({ profileId: profile.id });
      return profile;
    },
  };
  catalog: FoundryServices["catalog"] = {
    projects: async (filters = {}) => {
      await this.gate("catalog.projects");
      const v = await this.view();
      const search = filters.search?.toLowerCase() || "";
      let items = v.projects.filter(
        (p) =>
          hasPublicRecruitment(p) && v.roles.some(role => role.projectId === p.id && isRecruitingRole(p, role, v.memberships.filter(member => member.roleId === role.id).length)),
      );
      items = items.filter((p) => {
        const roles = v.roles.filter(
          (r) => r.projectId === p.id && r.status === "open",
        );
        return (
          (!search ||
            `${p.name} ${p.tagline} ${p.overview} ${p.stack.join(" ")} ${roles.map((r) => `${r.title} ${roleDisciplines(r).join(" ")} ${r.skills.join(" ")}`).join(" ")}`
              .toLowerCase()
              .includes(search)) &&
          (!filters.category || p.category === filters.category) &&
          (!filters.categories?.length ||
            filters.categories.some((c) => p.categories.includes(c))) &&
          (!filters.stage || p.stage === filters.stage) &&
          (!filters.recruitment || p.recruitment === filters.recruitment) &&

          (!(
            filters.disciplines?.length ||
            filters.discipline ||
            filters.compensation ||
            filters.commitments?.length ||
            filters.hours
          ) ||
            roles.some(
              (r) =>
                (!(filters.disciplines?.length || filters.discipline) ||
                  (filters.disciplines?.length
                    ? filters.disciplines
                    : [filters.discipline!]
                  ).some((v) => roleDisciplines(r).includes(v))) &&
                (!filters.compensation ||
                  r.compensation.kinds.includes(
                    filters.compensation as never,
                  )) &&
                matchesWeekly(
                  weeklyOf(r.terms),
                  filters.commitments?.length
                    ? filters.commitments
                    : filters.hours,
                ),
            )) &&
          (!filters.stages?.length || filters.stages.includes(p.stage)) &&
          (!filters.recruitments?.length ||
            filters.recruitments.includes(p.recruitment)) &&
          (!filters.earlyAccess ||
            String(!!p.earlyAccess) === filters.earlyAccess) &&
          (!filters.applicationAccess ||
            p.applicationAccess === filters.applicationAccess && (filters.applicationAccess !== "open-applications" || p.recruitment === "active")) &&
          (!filters.recruitmentType ||
            p.recruitmentType === filters.recruitmentType)
        );
      });
      items.sort((a, b) =>
        filters.sort === "name"
          ? a.name.localeCompare(b.name)
          : filters.sort === "roles"
            ? v.roles.filter((r) => r.projectId === b.id && r.status === "open")
                .length -
              v.roles.filter((r) => r.projectId === a.id && r.status === "open")
                .length
            : b.updatedAt.localeCompare(a.updatedAt),
      );
      return page(items, filters.page, filters.pageSize);
    },
    people: async (filters = {}) => {
      await this.gate("catalog.people");
      const v = await this.view();
      let items = v.profiles
        .filter((p) => !p.moderator)
        .filter((p) => !filters.publicOnly || p.visibility === "public" && !v.blockedPeople.some(blocked => blocked.id === p.id))
        .filter((p) => !filters.excludeSelf || p.id !== v.session.profileId)
        .filter((p) => {
          const query =
            `${p.name} ${p.headline} ${p.bio} ${p.disciplines.join(" ")} ${p.skills.join(" ")} ${p.tools.join(" ")} ${p.technologyExperience.map((t) => t.name + " " + t.purpose).join(" ")} ${p.professionalExperience.map((x) => x.role + " " + x.accomplishments).join(" ")} ${p.shippedWork.map((x) => x.title + " " + x.tools.join(" ")).join(" ")}`.toLowerCase();
          return (
            (!filters.search || query.includes(filters.search.toLowerCase())) &&
            (!filters.availability ||
              p.availability === filters.availability) &&
            matchesWeekly(
              weeklyOf(p),
              filters.commitments?.length ? filters.commitments : filters.hours,
            ) &&
            (!filters.interest ||
              p.interests.includes(filters.interest as never)) &&
            (!filters.categories?.length ||
              filters.categories.some((c) => p.projectInterests.includes(c))) &&
            (!(filters.disciplines?.length || filters.discipline) ||
              (filters.disciplines?.length
                ? filters.disciplines
                : [filters.discipline!]
              ).some((v) => p.disciplines.includes(v))) &&
            ((!filters.technology && !filters.proficiency) ||
              p.technologyExperience.some(
                (t) =>
                  (!filters.technology ||
                    t.name
                      .toLowerCase()
                      .includes(filters.technology.toLowerCase())) &&
                  (!filters.proficiency ||
                    t.proficiency === filters.proficiency),
              )) &&
            includesOpenness(p, filters.openness) &&
            (!filters.skill ||
              `${p.skills} ${p.tools}`
                .toLowerCase()
                .includes(filters.skill.toLowerCase())) &&
            (!filters.compensation ||
              p.compensationPreferences.includes(
                filters.compensation as never,
              )) &&
            (!filters.overlap ||
              Math.max(
                0,
                Math.min(p.overlapEnd, 18) - Math.max(p.overlapStart, 14),
              ) >= Number(filters.overlap))
          );
        });
      items.sort((a, b) =>
        filters.sort === "hours"
          ? b.hours - a.hours
          : a.name.localeCompare(b.name),
      );
      return page(items, filters.page, filters.pageSize || 8);
    },
  };
  profiles: FoundryServices["profiles"] = {
    update: (input) =>
      this.transact("profiles.update", (d, actorId) => {
        const p = this.actor(d, actorId);
        const allowed = [
          "name",
          "handle",
          "headline",
          "bio",
          "disciplines",
          "skills",
          "tools",
          "interests",
          "availability",
          "hours",
          "weeklyCommitment",
          "timezone",
          "workingHours",
          "overlapStart",
          "overlapEnd",
          "compensationPreferences",
          "aiWorkflow",
          "portfolioUrl",
          "portfolio",
          "visibility",
          "showTimezone",
          "notifications",
          "onboardingComplete",
          "intent",
          "projectInterests",
          "technologyExperience",
          "professionalExperience",
          "shippedWork",
          "education",
          "openness",
        ] as const;
        const next = { ...p };
        for (const key of allowed)
          if (input[key] !== undefined)
            Object.assign(next, { [key]: input[key] });
        assertText(next.name, 2, "Display name", 80);
        if (!/^[a-z0-9_]{3,30}$/.test(next.handle))
          throw new ServiceError(
            "VALIDATION",
            "Use 3–30 lowercase letters, numbers or underscores for your handle.",
          );
        if (
          d.profiles.some(
            (x) =>
              x.id !== p.id &&
              (x.handle.trim().toLowerCase() ===
                next.handle.trim().toLowerCase() ||
                x.name.trim().toLowerCase() === next.name.trim().toLowerCase()),
          )
        )
          throw new ServiceError(
            "CONFLICT",
            "That display name or handle is already in use.",
          );
        if (input.hours !== undefined && input.weeklyCommitment === undefined)
          next.weeklyCommitment = { min: 0, max: input.hours, flexible: false };
        validateWeekly(weeklyOf(next), true);
        next.hours = next.weeklyCommitment?.max ?? 0;
        if (
          next.disciplines.some(
            (v) =>
              !DISCIPLINE_OPTIONS.some((o) => o.value === v) &&
              !p.disciplines.includes(v),
          )
        )
          throw new ServiceError(
            "VALIDATION",
            "Choose a listed discipline. Add products in Tools and Technology.",
          );
        if (
          next.overlapStart < 0 ||
          next.overlapEnd > 24 ||
          next.overlapStart >= next.overlapEnd
        )
          throw new ServiceError(
            "VALIDATION",
            "Your UTC working window needs a start before its end, between 0 and 24.",
          );
        validateProfessionalProfile(next);
        if (next.portfolio.some((x) => x.url && !safeUrl(x.url)))
          throw new ServiceError(
            "VALIDATION",
            "Portfolio links must use HTTP or HTTPS.",
          );
        Object.assign(p, next);
        return p;
      }),
    block: (personId, blocked) =>
      this.transact("profiles.block", (d, actorId) => {
        const p = this.actor(d, actorId);
        find(d.profiles, personId);
        if (p.id === personId)
          throw new ServiceError(
            "VALIDATION",
            "You cannot block your own profile.",
          );
        p.blockedIds = p.blockedIds.filter((x) => x !== personId);
        if (blocked) p.blockedIds.push(personId);
      }),
  };
  projects: FoundryServices["projects"] = {
    save: (input, roles, projectId, advanceTo, expectedRevision) =>
      this.transact("projects.save", (d, actorId) => {
        const actor = this.actor(d, actorId);
        const current = projectId
          ? this.owner(d, projectId, actorId)
          : undefined;
        if (current && expectedRevision !== (current.editingRevision || 0)) throw new ServiceError("CONFLICT", "This project changed after you opened it. Reload the saved project before editing again.");
        validateCategories(input.categories);
        if (
          ![
            ...STAGE_OPTIONS.map((o) => o[0]),
            "beta",
            "released / maintenance",
          ].includes(input.stage)
        )
          throw new ServiceError("VALIDATION", "Choose a development stage.");
        if (!RECRUITMENT_OPTIONS.some((o) => o[0] === input.recruitment))
          throw new ServiceError("VALIDATION", "Choose a recruitment status.");
        if (
          input.applicationAccess &&
          !["open-applications", "invite-only"].includes(
            input.applicationAccess,
          )
        )
          throw new ServiceError("VALIDATION", "Choose application access.");
        if (
          input.recruitmentType &&
          !["fixed", "ongoing"].includes(input.recruitmentType)
        )
          throw new ServiceError("VALIDATION", "Choose a recruitment type.");

        if (input.evidence.some((e) => e.url && !safeUrl(e.url)))
          throw new ServiceError(
            "VALIDATION",
            "Evidence links must use HTTP or HTTPS.",
          );
        for (const e of input.evidence)
          if (e.mediaId) {
            const m = find(d.media, e.mediaId, "Attachment");
            if (m.ownerId !== actor.id || m.state !== "stored")
              throw new ServiceError(
                "VALIDATION",
                "Evidence attachments must finish storing before the draft can be saved.",
              );
          }
        const p: Project = {
          ...structuredClone(input),
          ...(current?.completed !== undefined ? { completed: current.completed } : {}),
          id: current?.id || id("project"),
          ownerId: actor.id,
          status: current?.status || "draft",
          hidden: current?.hidden || false,
          applicationAccess: input.applicationAccess || "open-applications",
          recruitmentType: input.recruitmentType || "fixed",
          createdAt: current?.createdAt || now(),
          updatedAt: now(),
          termsHistory: current?.termsHistory || [],
        };
        const nextRoles: Role[] = roles.map((r, i) => ({
          ...structuredClone(r),
          id: r.id || id("role"),
          projectId: p.id,
        }));
        for (const r of nextRoles) {
          r.disciplines ??= r.discipline ? [r.discipline] : [];
          r.discipline = r.disciplines[0] || "";
          validateWeekly(weeklyOf(r.terms));
          if (
            r.disciplines.some(
              (v) =>
                !DISCIPLINE_OPTIONS.some((o) => o.value === v) &&
                !d.roles
                  .find((old) => old.id === r.id)
                  ?.disciplines?.includes(v),
            )
          )
            throw new ServiceError(
              "VALIDATION",
              "Choose listed role disciplines.",
            );
        }
        const workflow = projectWorkflowIssues(p, nextRoles);
        const fields = advanceTo === undefined ? {} : prerequisiteIssues(workflow, advanceTo);
        if (Object.keys(fields).length) throw new ServiceError("VALIDATION", "Complete the current project step before continuing.", fields);
        p.editingStep = Math.min(advanceTo ?? input.editingStep ?? 0, availableStep(workflow));
        if (current?.status === "published" && ["filled", "closed"].includes(current.recruitment) && ["filled", "closed"].includes(p.recruitment) &&
          nextRoles.some(role => role.status === "open" && d.roles.find(old => old.id === role.id)?.status !== "open")) p.recruitment = "active";
        syncRecruitmentSummary(p, nextRoles);
        if (
          current?.status === "published" &&
          ["active", "interest"].includes(p.recruitment)
        ) {
          const missing = recruitmentChecklist(p, nextRoles);
          if (missing.length)
            throw new ServiceError(
              "VALIDATION",
              `The recruiting project needs: ${missing.join("; ")}.`,
            );
        }
        if (current) Object.assign(current, p);
        else {
          d.projects.unshift(p);
          d.memberships.push({
            id: id("membership"),
            projectId: p.id,
            profileId: actor.id,
            permission: "owner",
            title: "Project owner",
            joinedAt: now(),
          });
        }
        const previous = d.roles.filter((r) => r.projectId === p.id);
        if (
          nextRoles.some(
            (r) =>
              r.id &&
              previous.some((x) => x.id === r.id) === false &&
              roles.find((x) => x.id === r.id),
          )
        )
          throw new ServiceError(
            "VALIDATION",
            "Role identifiers must belong to this project.",
          );
        if (
          nextRoles.some(
            (r) =>
              p.recruitmentType !== "ongoing" &&
              r.status === "open" &&
              d.memberships.filter((m) => m.roleId === r.id).length >= r.seats,
          )
        )
          throw new ServiceError(
            "CONFLICT",
            "A filled role needs additional seats before it can reopen.",
          );
        if (
          previous
            .filter((r) => !nextRoles.some((x) => x.id === r.id))
            .some(
              (r) =>
                d.applications.some((a) => a.roleId === r.id) ||
                d.memberships.some((m) => m.roleId === r.id) ||
                d.offers.some((o) => o.roleId === r.id) ||
                d.invitations.some((i) => i.roleId === r.id),
            )
        )
          throw new ServiceError(
            "CONFLICT",
            "Close a role with recruitment history instead of removing it.",
          );
        d.roles = d.roles.filter((r) => r.projectId !== p.id).concat(nextRoles);
        return current || p;
      }),
    publish: (projectId) =>
      this.transact("projects.publish", (d, actorId) => {
        const p = this.owner(d, projectId, actorId);
        if (p.status === "archived")
          throw new ServiceError(
            "CONFLICT",
            "Archived projects cannot be published.",
          );
        const missing = recruitmentChecklist(
          p,
          d.roles.filter((r) => r.projectId === p.id),
        );
        if (missing.length)
          throw new ServiceError(
            "VALIDATION",
            "Complete the recruitment checklist before publication.",
            Object.fromEntries(missing.map((m, i) => [`requirement-${i}`, m])),
          );
        if (p.visibility !== "public")
          throw new ServiceError(
            "VALIDATION",
            "Choose public visibility before publishing.",
          );
        p.status = "published";
        if (!p.recruitment) p.recruitment = "active";
        p.updatedAt = now();
        return p;
      }),
    setRecruitment: (projectId, state) =>
      this.transact("projects.setRecruitment", (d, actorId) => {
        const p = this.owner(d, projectId, actorId);
        if (p.status !== "published")
          throw new ServiceError(
            "CONFLICT",
            "Publish the completed project before changing recruitment.",
          );
        if (!RECRUITMENT_OPTIONS.some((o) => o[0] === state))
          throw new ServiceError("VALIDATION", "Choose a recruitment status.");
        if (state === "active" || state === "interest") {
          const missing = recruitmentChecklist(
            p,
            d.roles.filter((r) => r.projectId === p.id),
          );
          if (missing.length)
            throw new ServiceError("VALIDATION", missing.join("; "));
        }
        p.recruitment = state;
        p.updatedAt = now();
      }),
    archive: (projectId) =>
      this.transact("projects.archive", (d, actorId) => {
        const p = this.owner(d, projectId, actorId);
        p.status = "archived";
        p.recruitment = "paused";
        p.updatedAt = now();
        for (const o of d.offers.filter(
          (o) =>
            o.projectId === p.id &&
            ["pending", "changes requested"].includes(o.status),
        ))
          o.status = "withdrawn";
      }),
    setRoleStatus: (roleId, state) =>
      this.transact("projects.setRoleStatus", (d, actorId) => {
        const r = find(d.roles, roleId, "Role");
        const p = this.owner(d, r.projectId, actorId);
        if (
          p.recruitmentType !== "ongoing" &&
          state === "open" &&
          d.memberships.filter((m) => m.roleId === r.id).length >= r.seats
        )
          throw new ServiceError(
            "CONFLICT",
            "This role’s seats are filled. Increase its scope and seats before reopening.",
          );
        r.status = state;
        if (state === "open" && ["filled", "closed"].includes(p.recruitment)) p.recruitment = "active";
        p.updatedAt = now();
        syncRecruitmentSummary(
          p,
          d.roles.filter((x) => x.projectId === p.id),
        );
      }),
    updateTerms: (projectId, terms) =>
      this.transact("projects.updateTerms", (d, actorId) => {
        const p = this.owner(d, projectId, actorId);
        validateTerms(terms);
        if (!p.termsHistory.length)
          p.termsHistory.push({
            revision: 1,
            terms: structuredClone(p.terms),
            createdAt: p.createdAt,
          });
        p.termsHistory.push({
          revision: p.termsHistory.length + 1,
          terms: structuredClone(terms),
          createdAt: now(),
        });
        p.terms = structuredClone(terms);
        p.updatedAt = now();
      }),
  };
  recruitment: FoundryServices["recruitment"] = {
    expressInterest: (input) =>
      this.transact("recruitment.expressInterest", (d, actorId) => {
        const actor = this.actor(d, actorId),
          p = find(d.projects, input.projectId, "Project");
        if (!this.accessible(d, p, actorId) || !recruitmentPolicy(p).interest)
          throw new ServiceError(
            "CONFLICT",
            "This project is not accepting interest messages.",
          );
        if (
          p.ownerId === actor.id ||
          !this.connected(d, p.ownerId, actor.id) ||
          d.memberships.some(
            (m) => m.projectId === p.id && m.profileId === actor.id,
          )
        )
          throw new ServiceError(
            "PERMISSION",
            "You cannot send an interest message to this project.",
          );
        const old = d.expressionsOfInterest.find(
          (e) =>
            e.projectId === p.id &&
            e.personId === actor.id &&
            e.status !== "withdrawn",
        );
        if (old) return old;
        assertText(input.message, 30, "Interest Message", 3000);
        const e = {
          id: id("interest"),
          projectId: p.id,
          personId: actor.id,
          message: input.message.trim(),
          status: "submitted" as const,
          createdAt: now(),
        };
        d.expressionsOfInterest.unshift(e);
        this.notify(
          d,
          p.ownerId,
          `${actor.name} is interested in ${p.name}`,
          e.message,
          `/manage/${p.id}/recruitment`,
        );
        return e;
      }),
    reviewInterest: (interestId, action) =>
      this.transact("recruitment.reviewInterest", (d, actorId) => {
        const e = find(d.expressionsOfInterest, interestId, "Interest");
        if (action === "withdrawn") {
          if (e.personId !== this.actor(d, actorId).id)
            throw new ServiceError(
              "PERMISSION",
              "Only the sender can withdraw.",
            );
        } else this.owner(d, e.projectId, actorId);
        if (e.status === "withdrawn")
          throw new ServiceError(
            "CONFLICT",
            "This interest message was withdrawn.",
          );
        if (e.status === action) return;
        e.status = action;
        const p = find(d.projects, e.projectId);
        this.notify(
          d,
          action === "reviewed" ? e.personId : p.ownerId,
          action === "reviewed"
            ? `${p.name} reviewed your interest`
            : "An interest message was withdrawn",
          p.name,
          action === "reviewed"
            ? "/workspace/recruitment?tab=interest"
            : `/manage/${p.id}/recruitment`,
        );
      }),
    apply: (input) =>
      this.transact("recruitment.apply", (d, actorId) => {
        const actor = this.actor(d, actorId);
        const prior = d.applications.find(application => application.roleId === input.roleId && application.applicantId === actor.id && !["withdrawn", "declined"].includes(application.status));
        if (prior) return prior;
        const { r, p } = this.roleAvailable(d, input.roleId, actorId, "apply");
        if (!this.connected(d, p.ownerId, actor.id))
          throw new ServiceError(
            "PERMISSION",
            "A block prevents this application.",
          );
        if (
          d.memberships.some(
            (m) => m.projectId === p.id && m.profileId === actor.id,
          )
        )
          throw new ServiceError(
            "CONFLICT",
            "You already belong to this project.",
          );
        const existing = d.applications.find(
          (a) =>
            a.roleId === r.id &&
            a.applicantId === actor.id &&
            !["withdrawn", "declined"].includes(a.status),
        );
        if (existing) return existing;
        assertText(input.message, 40, "Application", 5000);
        assertText(input.availability, 8, "Availability", 500);
        if (
          !input.portfolioIds.length ||
          input.portfolioIds.some(
            (x) => !actor.portfolio.some((p) => p.id === x),
          )
        )
          throw new ServiceError(
            "VALIDATION",
            "Select at least one of your portfolio examples.",
          );
        const a: Application = {
          id: id("application"),
          projectId: p.id,
          roleId: r.id,
          applicantId: actor.id,
          message: input.message.trim(),
          portfolioIds: input.portfolioIds,
          availability: input.availability,
          status: "submitted",
          createdAt: now(),
        };
        d.applications.unshift(a);
        this.notify(
          d,
          p.ownerId,
          `${actor.name} applied to ${p.name}`,
          r.title,
          `/workspace/applications/${a.id}`,
        );
        return a;
      }),
    review: (applicationId, status, trial) =>
      this.transact("recruitment.review", (d, actorId) => {
        const a = find(d.applications, applicationId, "Application");
        this.owner(d, a.projectId, actorId);
        if (!["submitted", "shortlisted"].includes(a.status))
          throw new ServiceError(
            "CONFLICT",
            "Only active applications can be reviewed.",
          );
        if (trial && trial.trim().length < 20)
          throw new ServiceError(
            "VALIDATION",
            "Describe the trial scope, duration, compensation and review in at least 20 characters.",
          );
        a.status = status;
        if (trial) a.trial = trial;
        this.notify(
          d,
          a.applicantId,
          `Application ${status}`,
          find(d.projects, a.projectId).name,
          `/workspace/applications/${a.id}`,
        );
      }),
    withdraw: (applicationId) =>
      this.transact("recruitment.withdraw", (d, actorId) => {
        const a = find(d.applications, applicationId, "Application");
        if (a.applicantId !== this.actor(d, actorId).id)
          throw new ServiceError(
            "PERMISSION",
            "Only the applicant can withdraw.",
          );
        if (!["submitted", "shortlisted", "offered"].includes(a.status))
          throw new ServiceError(
            "CONFLICT",
            "This application cannot be withdrawn.",
          );
        a.status = "withdrawn";
        for (const o of d.offers.filter(
          (o) =>
            o.applicationId === a.id &&
            ["pending", "changes requested"].includes(o.status),
        ))
          o.status = "withdrawn";
        this.notify(
          d,
          find(d.projects, a.projectId).ownerId,
          "An application was withdrawn",
          find(d.profiles, a.applicantId).name,
          `/workspace/applications/${a.id}`,
        );
      }),
    invite: (input) =>
      this.transact("recruitment.invite", (d, actorId) => {
        const actor = this.actor(d, actorId);
        const r = find(d.roles, input.roleId, "Role");
        const p = this.owner(d, r.projectId, actorId);
        this.roleAvailable(d, r.id, input.recipientId, "invite", true);
        const recipient = find(d.profiles, input.recipientId, "Person");
        if (
          recipient.visibility === "private" ||
          recipient.availability === "unavailable" ||
          !this.connected(d, actor.id, recipient.id)
        )
          throw new ServiceError(
            "PERMISSION",
            "This person is unavailable for invitations.",
          );
        if (
          d.memberships.some(
            (m) => m.projectId === p.id && m.profileId === recipient.id,
          )
        )
          throw new ServiceError(
            "CONFLICT",
            "This person already belongs to the team.",
          );
        const prior = d.invitations.find(
          (i) =>
            i.roleId === r.id &&
            i.recipientId === recipient.id &&
            i.status === "pending",
        );
        if (prior) return prior;
        assertText(input.message, 30, "Invitation", 3000);
        const i = {
          id: id("invitation"),
          projectId: p.id,
          roleId: r.id,
          senderId: actor.id,
          recipientId: recipient.id,
          message: input.message.trim(),
          status: "pending" as const,
          createdAt: now(),
        };
        d.invitations.unshift(i);
        this.notify(
          d,
          recipient.id,
          `${actor.name} invited you to ${p.name}`,
          r.title,
          `/workspace/invitations/${i.id}`,
        );
        return i;
      }),
    respondInvitation: (invitationId, accept) =>
      this.transact("recruitment.respondInvitation", (d, actorId) => {
        const i = find(d.invitations, invitationId, "Invitation");
        if (i.recipientId !== this.actor(d, actorId).id)
          throw new ServiceError(
            "PERMISSION",
            "Only the recipient can respond.",
          );
        if (i.status === "conversation" && accept)
          return this.conversation(
            d,
            i.projectId,
            i.senderId,
            i.recipientId,
            i.roleId,
          );
        if (i.status !== "pending")
          throw new ServiceError(
            "CONFLICT",
            "This invitation already has a response.",
          );
        if (
          accept &&
          !this.accessible(d, find(d.projects, i.projectId), actorId)
        )
          throw new ServiceError("NOT_FOUND", "This project is unavailable.");
        i.status = accept ? "conversation" : "declined";
        this.notify(
          d,
          i.senderId,
          `${find(d.profiles, i.recipientId).name} ${accept ? "accepted a conversation" : "declined the invitation"}`,
          find(d.projects, i.projectId).name,
          `/workspace/invitations/${i.id}`,
        );
        return accept
          ? this.conversation(
              d,
              i.projectId,
              i.senderId,
              i.recipientId,
              i.roleId,
            )
          : undefined;
      }),
    offer: (input, reviseId) =>
      this.transact("recruitment.offer", (d, actorId) => {
        const actor = this.actor(d, actorId);
        const r = find(d.roles, input.roleId, "Role");
        const p = this.owner(d, r.projectId, actorId);
        this.roleAvailable(d, r.id, input.recipientId, "offer", true);
        find(d.profiles, input.recipientId, "Recipient");
        if (!this.connected(d, actor.id, input.recipientId))
          throw new ServiceError("PERMISSION", "A block prevents this offer.");
        validateCompensation(input.compensation);
        validateTerms(input.terms);
        validateOpportunities(
          input.opportunities ?? r.opportunities,
          input.compensation,
        );
        assertText(input.note, 10, "Offer note", 3000);
        if (input.applicationId) {
          const a = find(d.applications, input.applicationId, "Application");
          if (
            a.roleId !== r.id ||
            a.applicantId !== input.recipientId ||
            !["submitted", "shortlisted", "offered"].includes(a.status)
          )
            throw new ServiceError(
              "CONFLICT",
              "This application is no longer eligible for an offer.",
            );
        } else if (input.invitationId) {
          const i = find(d.invitations, input.invitationId, "Invitation");
          if (
            i.roleId !== r.id ||
            i.recipientId !== input.recipientId ||
            i.status !== "conversation"
          )
            throw new ServiceError(
              "CONFLICT",
              "The invitation must first become a conversation.",
            );
        } else
          throw new ServiceError(
            "VALIDATION",
            "An offer needs an active application or accepted conversation invitation.",
          );
        let offer: Offer;
        if (reviseId) {
          offer = find(d.offers, reviseId, "Offer");
          if (
            offer.senderId !== actor.id ||
            offer.roleId !== r.id ||
            offer.recipientId !== input.recipientId ||
            !["pending", "changes requested"].includes(offer.status) ||
            offer.expiresAt < now()
          )
            throw new ServiceError(
              "CONFLICT",
              "Only an open, matching offer can be revised.",
            );
          offer.revisions.push({
            revision: offer.revisions.length + 1,
            compensation: structuredClone(input.compensation),
            terms: structuredClone(input.terms),
            opportunities: structuredClone(
              input.opportunities ?? r.opportunities,
            ),
            note: input.note,
            createdAt: now(),
          });
          offer.status = "pending";
          offer.changeRequest = undefined;
        } else {
          const existing = d.offers.find(
            (o) =>
              o.roleId === r.id &&
              o.recipientId === input.recipientId &&
              ["pending", "changes requested", "accepted"].includes(o.status),
          );
          if (existing) return existing;
          offer = {
            id: id("offer"),
            applicationId: input.applicationId,
            invitationId: input.invitationId,
            projectId: p.id,
            roleId: r.id,
            senderId: actor.id,
            recipientId: input.recipientId,
            status: "pending",
            expiresAt: new Date(Date.now() + 14 * 86400000).toISOString(),
            revisions: [
              {
                revision: 1,
                compensation: structuredClone(input.compensation),
                terms: structuredClone(input.terms),
                opportunities: structuredClone(
                  input.opportunities ?? r.opportunities,
                ),
                note: input.note,
                createdAt: now(),
              },
            ],
          };
          d.offers.unshift(offer);
        }
        if (input.applicationId)
          find(d.applications, input.applicationId).status = "offered";
        this.notify(
          d,
          input.recipientId,
          `${p.name}: offer revision ${offer.revisions.length}`,
          r.title,
          `/workspace/offers/${offer.id}`,
        );
        return offer;
      }),
    respondOffer: (offerId, revision, action, note) =>
      this.transact("recruitment.respondOffer", (d, actorId) => {
        const actor = this.actor(d, actorId);
        const o = find(d.offers, offerId, "Offer");
        if (o.recipientId !== actor.id)
          throw new ServiceError(
            "PERMISSION",
            "Only the offer recipient can respond.",
          );
        if (
          o.status === "accepted" &&
          o.acceptedRevision === revision &&
          action === "accept"
        )
          return;
        if (o.status !== "pending" || o.expiresAt < now())
          throw new ServiceError(
            "CONFLICT",
            "This offer is no longer open for acceptance.",
          );
        if (revision !== o.revisions.length)
          throw new ServiceError(
            "CONFLICT",
            "The terms have changed. Review the latest revision before responding.",
          );
        if (action === "accept") {
          const { r, p } = this.roleAvailable(d, o.roleId, actorId, "offer", true);
          if (!this.connected(d, actor.id, p.ownerId)) throw new ServiceError("PERMISSION", "This offer is unavailable to your account.");
          if (
            d.memberships.some(
              (m) => m.projectId === p.id && m.profileId === actor.id,
            )
          )
            throw new ServiceError(
              "CONFLICT",
              "You already belong to this team.",
            );
          o.status = "accepted";
          o.acceptedRevision = revision;
          d.memberships.push({
            id: id("membership"),
            projectId: p.id,
            profileId: actor.id,
            roleId: r.id,
            title: r.title,
            permission: "member",
            joinedAt: now(),
            offerId: o.id,
            acceptedRevision: revision,
          });
          if (o.applicationId)
            find(d.applications, o.applicationId).status = "accepted";
          if (
            p.recruitmentType !== "ongoing" &&
            d.memberships.filter((m) => m.roleId === r.id).length >= r.seats
          ) {
            r.status = "closed";
            for (const other of d.offers.filter(
              (x) =>
                x.id !== o.id &&
                x.roleId === r.id &&
                ["pending", "changes requested"].includes(x.status),
            ))
              other.status = "withdrawn";
          }
          syncRecruitmentSummary(
            p,
            d.roles.filter((x) => x.projectId === p.id),
          );
          this.conversation(d, p.id, p.ownerId, actor.id, r.id);
          this.notify(
            d,
            actor.id,
            `You joined ${p.name}`,
            `Accepted revision ${revision}; find your team in the project workspace.`,
            `/manage/${p.id}/team`,
          );
        } else if (action === "changes") {
          assertText(note || "", 10, "Requested changes", 3000);
          o.status = "changes requested";
          o.changeRequest = note;
        } else o.status = "declined";
        this.notify(
          d,
          o.senderId,
          `${actor.name}: offer ${o.status}`,
          find(d.projects, o.projectId).name,
          `/workspace/offers/${o.id}`,
        );
      }),
    withdrawOffer: (offerId) =>
      this.transact("recruitment.withdrawOffer", (d, actorId) => {
        const o = find(d.offers, offerId, "Offer");
        if (o.senderId !== this.actor(d, actorId).id)
          throw new ServiceError(
            "PERMISSION",
            "Only the sender can withdraw an offer.",
          );
        if (!["pending", "changes requested"].includes(o.status))
          throw new ServiceError("CONFLICT", "This offer cannot be withdrawn.");
        o.status = "withdrawn";
        this.notify(
          d,
          o.recipientId,
          "An offer was withdrawn",
          find(d.projects, o.projectId).name,
          `/workspace/offers/${o.id}`,
        );
      }),
  };
  progress: FoundryServices["progress"] = {
    saveUpdate: (projectId, input, updateId) =>
      this.transact("progress.saveUpdate", (d, actorId) => {
        const p = this.owner(d, projectId, actorId);
        assertText(input.title, 5, "Update title", 150);
        assertText(input.body, 30, "Update body", 10000);
        const existing = updateId
          ? find(d.updates, updateId, "Update")
          : undefined;
        if (existing && existing.projectId !== p.id)
          throw new ServiceError(
            "PERMISSION",
            "This update belongs to another project.",
          );
        const u = {
          id: existing?.id || id("update"),
          projectId: p.id,
          authorId: p.ownerId,
          ...input,
          createdAt: existing?.createdAt || now(),
        };
        if (existing) Object.assign(existing, u);
        else d.updates.unshift(u);
        if (input.status === "published") {
          p.updatedAt = now();

        }
        return u;
      }),
    milestone: (projectId, input, milestoneId) =>
      this.transact("progress.milestone", (d, actorId) => {
        this.owner(d, projectId, actorId);
        assertText(input.title, 5, "Milestone title", 200);
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(input.dueAt) ||
          Number.isNaN(new Date(input.dueAt).valueOf())
        )
          throw new ServiceError(
            "VALIDATION",
            "Choose a valid milestone date.",
          );
        if (milestoneId) {
          const m = find(d.milestones, milestoneId, "Milestone");
          if (m.projectId !== projectId)
            throw new ServiceError(
              "PERMISSION",
              "This milestone belongs to another project.",
            );
          Object.assign(m, input);
        } else d.milestones.push({ id: id("milestone"), projectId, ...input });
      }),
  };
  messaging: FoundryServices["messaging"] = {
    start: (projectId, personId, roleId) =>
      this.transact("messaging.start", (d, actorId) => {
        const actor = this.actor(d, actorId);
        const p = find(d.projects, projectId, "Project");
        if (
          p.ownerId !== actor.id &&
          !d.memberships.some(
            (m) => m.projectId === p.id && m.profileId === actor.id,
          ) &&
          !d.applications.some(
            (a) => a.projectId === p.id && a.applicantId === actor.id,
          ) &&
          !d.invitations.some(
            (i) =>
              i.projectId === p.id &&
              i.recipientId === actor.id &&
              i.status === "conversation",
          )
        )
          throw new ServiceError(
            "PERMISSION",
            "An application, accepted invitation or team membership is needed to start a project conversation.",
          );
        if (actor.id !== p.ownerId && personId !== p.ownerId)
          throw new ServiceError(
            "PERMISSION",
            "Start this conversation with the project owner.",
          );
        if (roleId && find(d.roles, roleId).projectId !== p.id)
          throw new ServiceError("VALIDATION", "Role and project must match.");
        return this.conversation(d, p.id, actor.id, personId, roleId);
      }),
  };
  library: FoundryServices["library"] = {
    saveSearch: (input) =>
      this.transact("library.saveSearch", (d, actorId) => {
        const actor = this.actor(d, actorId);
        assertText(input.name, 2, "Search name", 80);
        if (
          !["projects", "people"].includes(input.kind) ||
          input.query.length > 3000
        )
          throw new ServiceError("VALIDATION", "Choose a valid search.");
        const params = new URLSearchParams(input.query);
        params.delete("page");
        const query = params.toString();
        const existing = d.savedSearches.find(
          (s) =>
            s.profileId === actor.id &&
            s.kind === input.kind &&
            s.query === query,
        );
        if (existing) {
          existing.name = input.name.trim();
          return existing;
        }
        const search = {
          ...input,
          name: input.name.trim(),
          query,
          id: id("search"),
          profileId: actor.id,
          createdAt: now(),
        };
        d.savedSearches.unshift(search);
        return search;
      }),
    removeSearch: (searchId) =>
      this.transact("library.removeSearch", (d, actorId) => {
        const search = find(d.savedSearches, searchId, "Saved Search");
        if (search.profileId !== this.actor(d, actorId).id)
          throw new ServiceError(
            "PERMISSION",
            "Only the owner can remove this saved search.",
          );
        d.savedSearches = d.savedSearches.filter((s) => s.id !== searchId);
      }),
    save: (kind, targetId, saved) =>
      this.transact("library.save", (d, actorId) => {
        const actor = this.actor(d, actorId);
        if (kind === "project") {
          const p = find(d.projects, targetId);
          if (!this.accessible(d, p, actor.id))
            throw new ServiceError("NOT_FOUND", "Project is unavailable.");
        } else find(d.profiles, targetId);
        d.saved = d.saved.filter(
          (s) =>
            !(
              s.profileId === actor.id &&
              s.kind === kind &&
              s.targetId === targetId
            ),
        );
        if (saved)
          d.saved.push({ id: id("save"), profileId: actor.id, targetId, kind });
      }),

  };
  notifications: FoundryServices["notifications"] = {
    read: (notificationId) =>
      this.transact("notifications.read", (d, actorId) => {
        const actor = this.actor(d, actorId);
        const notification = find(d.notifications, notificationId);
        if (notification.recipientId !== actor.id)
          throw new ServiceError("PERMISSION", "This notification belongs to another person.");
        notification.read = true;
      }),
    readAll: (notificationIds) =>
      this.transact("notifications.readAll", (d, actorId) => {
        const actor = this.actor(d, actorId);
        if (notificationIds.length > 500)
          throw new ServiceError("VALIDATION", "Mark notifications in batches of up to 500.");
        // The caller captures the full inbox at activation. Replaying that same
        // membership cannot mark a concurrently arriving notification as read.
        const boundary = new Set(notificationIds);
        for (const notification of d.notifications)
          if (notification.recipientId === actor.id && boundary.has(notification.id))
            notification.read = true;
      }),
  };
  media: FoundryServices["media"] = {
    status: async mediaId => {
      const view = await this.view(), media = view.media.find(item => item.id === mediaId && item.ownerId === view.session.profileId);
      if (!media) throw new ServiceError("NOT_FOUND", "This upload is unavailable.");
      return media;
    },
    retryValidation: mediaId => this.media.status(mediaId),
    upload: async (file) => {
      const types = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
        "application/pdf",
        "text/plain",
        "text/markdown",
      ];
      if (!types.includes(file.type) && !file.name.endsWith(".md"))
        throw new ServiceError(
          "VALIDATION",
          "Use a PNG, JPEG, WebP, GIF, PDF, text or Markdown file.",
        );
      if (file.size > 10 * 1024 * 1024)
        throw new ServiceError(
          "VALIDATION",
          "Attachments must be 10 MB or smaller.",
        );
      const mediaId = id("media");
      await this.persistence.putBlob(mediaId, file);
      try {
        return await this.transact("media.upload", (d, actorId) => {
          const actor = this.actor(d, actorId);
          const m = {
            id: mediaId,
            ownerId: actor.id,
            name: file.name,
            mime: file.type || "text/markdown",
            size: file.size,
            state: "stored" as const,
            createdAt: now(),
          };
          d.media.push(m);
          return m;
        });
      } catch (e) {
        await this.persistence.deleteBlob(mediaId);
        throw e;
      }
    },
    url: async (mediaId) => {
      const v = await this.view();
      if (!v.media.some((m) => m.id === mediaId))
        throw new ServiceError("PERMISSION", "This attachment is unavailable.");
      const b = await this.persistence.getBlob(mediaId);
      if (!b)
        throw new ServiceError(
          "NOT_FOUND",
          "The attachment could not be found in browser storage.",
        );
      return URL.createObjectURL(b);
    },
    remove: async (mediaId) => {
      await this.transact("media.remove", (d, actorId) => {
        const actor = this.actor(d, actorId);
        const m = find(d.media, mediaId);
        if (m.ownerId !== actor.id)
          throw new ServiceError(
            "PERMISSION",
            "You cannot remove this attachment.",
          );
        if (
          d.projects.some((p) =>
            p.evidence.some((e) => e.mediaId === mediaId),
          ) ||
          d.messages.some((m) => m.mediaIds.includes(mediaId)) ||
          d.profiles.some((p) => p.portfolio.some((x) => x.mediaId === mediaId))
        )
          throw new ServiceError(
            "CONFLICT",
            "Remove the attachment’s references before deleting it.",
          );
        d.media = d.media.filter((m) => m.id !== mediaId);
      });
      await this.persistence.deleteBlob(mediaId);
    },
  };
  moderation: FoundryServices["moderation"] = {
    report: (input) =>
      this.transact("moderation.report", (d, actorId) => {
        const actor = this.actor(d, actorId);
        if (input.kind === "project")
          find(d.projects, input.targetId, "Project");
        else find(d.profiles, input.targetId, "Person");
        assertText(input.reason, 3, "Reason", 100);
        assertText(input.details, 20, "Report details", 3000);
        const r = {
          id: id("report"),
          reporterId: actor.id,
          ...input,
          status: "open" as const,
          createdAt: now(),
        };
        d.reports.unshift(r);
        return r;
      }),
    resolve: (reportId, outcome, note) =>
      this.transact("moderation.resolve", (d, actorId) => {
        const actor = this.actor(d, actorId);
        if (!actor.moderator)
          throw new ServiceError(
            "PERMISSION",
            "The moderator preview persona is required.",
          );
        const r = find(d.reports, reportId, "Report");
        if (r.status !== "open")
          throw new ServiceError(
            "CONFLICT",
            "This report is already resolved.",
          );
        assertText(note, 10, "Moderation note", 2000);
        r.status = outcome;
        r.resolution = note;
        r.moderatorId = actor.id;
        if (outcome === "hidden") {
          if (r.kind === "project") find(d.projects, r.targetId).hidden = true;
          else find(d.profiles, r.targetId).visibility = "private";
        }
        this.notify(
          d,
          r.reporterId,
          "Your report was reviewed",
          note,
          "/workspace/notifications",
        );
      }),
  };
  preview: FoundryServices["preview"] = {
    configure: async (input) => {
      const prior = await this.persistence.config();
      await this.persistence.setConfig({
        ...prior,
        ...input,
        latency: Math.max(0, Math.min(2000, input.latency ?? prior.latency)),
      });
    },
    reset: async () => {
      await this.queue.catch(() => {});
      await this.persistence.reset(makeSeed());
      this.ready = Promise.resolve();
    },
  };
}
